"use client";

import { useSyncExternalStore } from "react";
import posthog from "posthog-js";
import { invalidateWorkoutDetails } from "@/app/dashboard/workout-detail-cache";
import { userMessage } from "@/lib/user-message";

export type FailedWorkoutDelete = {
  workoutId: string;
  workoutLabel: string;
  message: string;
};

let pendingIds = new Set<string>();
let failedDeletes: FailedWorkoutDelete[] = [];
const EMPTY_IDS = new Set<string>();
const EMPTY_FAILURES: FailedWorkoutDelete[] = [];
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePendingDeletedWorkoutIds() {
  return useSyncExternalStore(subscribe, () => pendingIds, () => EMPTY_IDS);
}

export function useFailedWorkoutDeletes() {
  return useSyncExternalStore(subscribe, () => failedDeletes, () => EMPTY_FAILURES);
}

export function dismissFailedWorkoutDelete(workoutId: string) {
  failedDeletes = failedDeletes.filter((item) => item.workoutId !== workoutId);
  notify();
}

export function clearWorkoutDeleteState() {
  pendingIds = new Set();
  failedDeletes = [];
  notify();
}

async function runDelete(workoutId: string, workoutLabel: string, refresh: () => void) {
  try {
    const response = await fetch(`/api/workouts/${encodeURIComponent(workoutId)}`, {
      method: "DELETE",
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const errorMessage =
        payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "Unable to delete workout.";
      throw new Error(errorMessage);
    }
    invalidateWorkoutDetails(workoutId);
    posthog.capture("workout_deleted");
    // Refresh first so the server data drops the deleted workout before we remove the optimistic tombstone.
    refresh();
    window.setTimeout(() => {
      if (pendingIds.has(workoutId)) {
        const next = new Set(pendingIds);
        next.delete(workoutId);
        pendingIds = next;
        notify();
      }
    }, 1500);
  } catch (error) {
    const next = new Set(pendingIds);
    next.delete(workoutId);
    pendingIds = next;
    failedDeletes = [
      ...failedDeletes.filter((item) => item.workoutId !== workoutId),
      {
        workoutId,
        workoutLabel,
        message: userMessage(error, `Couldn’t delete ${workoutLabel}.`),
      },
    ];
    notify();
  }
}

export function startWorkoutDelete(workoutId: string, workoutLabel: string, refresh: () => void) {
  if (pendingIds.has(workoutId)) return;
  const next = new Set(pendingIds);
  next.add(workoutId);
  pendingIds = next;
  failedDeletes = failedDeletes.filter((item) => item.workoutId !== workoutId);
  notify();
  void runDelete(workoutId, workoutLabel, refresh);
}

export function retryWorkoutDelete(workoutId: string, refresh: () => void) {
  const failed = failedDeletes.find((item) => item.workoutId === workoutId);
  if (!failed) return;
  startWorkoutDelete(failed.workoutId, failed.workoutLabel, refresh);
}
