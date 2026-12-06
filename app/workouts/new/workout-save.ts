"use client";

import { useSyncExternalStore } from "react";
import posthog from "posthog-js";
import { invalidateWorkoutDetails } from "@/app/dashboard/workout-detail-cache";
import { displayWeightToPounds, formatWeightInputValueFromPounds, isWeightUnit, type WeightUnit } from "@/lib/weight-unit";
import { clearStoredWorkoutDraft, hydrateExercisesFromSnapshot, parseStoredWorkoutDraft } from "./workout-logger.draft";
import { buildWorkoutLoggerPayload, submitWorkoutLoggerPayload } from "./workout-logger.submit";
import type { WorkoutDraftSnapshot } from "./workout-logger.types";

type SaveRequest = {
  workoutId: string | null;
  editorHref: string;
  draft: WorkoutDraftSnapshot;
  weightUnit: WeightUnit;
  allowRestDayOverride: boolean;
  ownedDraft: string | null;
};

type SaveState = { request: SaveRequest } & (
  { status: "saving" } | { status: "failed"; message: string }
);

type Payload = Parameters<typeof submitWorkoutLoggerPayload>[0]["payload"];

const saves = new Map<string, SaveState | null>();
const listeners = new Set<() => void>();
const storageKey = (account: string) => `logit-workout-save-v1:${account}`;
const noSave = () => null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function editorPath(workoutId: string | null) {
  return workoutId === null ? "/workouts/new" : `/workouts/${encodeURIComponent(workoutId)}/edit`;
}

function restore(account: string): SaveState | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey(account));
    if (!raw) return null;
    const item: unknown = JSON.parse(raw);
    if (!item || typeof item !== "object" || !("weightUnit" in item) || !isWeightUnit(item.weightUnit) ||
      !("workoutId" in item) || !(item.workoutId === null || typeof item.workoutId === "string") ||
      !("editorHref" in item) || typeof item.editorHref !== "string" ||
      item.editorHref.split("?", 1)[0] !== editorPath(item.workoutId) ||
      !("draft" in item) || !item.draft || typeof item.draft !== "object") return null;
    const draft = parseStoredWorkoutDraft(JSON.stringify({ ...item.draft, weightUnit: item.weightUnit }), item.weightUnit);
    if (!draft) return null;
    return {
      status: "failed",
      message: "Workout save was interrupted. Try again or review it.",
      request: {
        draft, weightUnit: item.weightUnit, workoutId: item.workoutId, editorHref: item.editorHref,
        ownedDraft: "ownedDraft" in item && typeof item.ownedDraft === "string" ? item.ownedDraft : null,
        allowRestDayOverride: "allowRestDayOverride" in item && item.allowRestDayOverride === true,
      },
    };
  } catch { return null; }
}

function readSave(account: string) {
  if (!saves.has(account)) saves.set(account, restore(account));
  return saves.get(account) ?? null;
}

function setSave(account: string, state: SaveState | null) {
  saves.set(account, state);
  try {
    if (state) window.sessionStorage.setItem(storageKey(account), JSON.stringify(state.request));
    else window.sessionStorage.removeItem(storageKey(account));
  } catch { /* Keep the request in memory if browser storage is unavailable. */ }
  for (const listener of listeners) listener();
}

export function useWorkoutSave(account?: string) {
  return useSyncExternalStore(subscribe, () => account ? readSave(account) : null, noSave);
}

export function isWorkoutSaveEditor(save: SaveState, pathname: string) {
  return pathname === editorPath(save.request.workoutId);
}

export function discardFailedWorkoutSave(account: string, workoutId: string | null) {
  const save = readSave(account);
  if (save?.status === "failed" && save.request.workoutId === workoutId) setSave(account, null);
}

export function workoutSaveReviewData(save: SaveState, unit: WeightUnit): WorkoutDraftSnapshot {
  const { draft, weightUnit } = save.request;
  if (unit === weightUnit) return draft;
  return { ...draft, exercises: draft.exercises.map(exercise => ({ ...exercise, sets: exercise.sets.map(set => ({
    ...set, weightLb: set.weightLb.trim() && Number.isFinite(Number(set.weightLb))
      ? formatWeightInputValueFromPounds(displayWeightToPounds(Number(set.weightLb), weightUnit), unit) : set.weightLb,
  })) })) };
}

async function findSavedCopy(account: string, request: SaveRequest) {
  try {
    const response = await fetch("/api/workouts/draft-status", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Logit-Account": account },
      body: JSON.stringify({ draft: request.draft, weightUnit: request.weightUnit }),
      cache: "no-store",
    });
    const data: unknown = await response.json();
    if (response.ok && data && typeof data === "object" && "status" in data && data.status === "saved" &&
      "workoutId" in data && typeof data.workoutId === "string") return data.workoutId;
  } catch { /* A missing acknowledgement is not proof of a save. */ }
  return null;
}

function finish(account: string, request: SaveRequest, refresh: () => void) {
  if (request.workoutId === null && request.ownedDraft !== null) clearStoredWorkoutDraft(request.ownedDraft);
  setSave(account, null);
  refresh();
}

async function send(account: string, request: SaveRequest, payload: Payload, refresh: () => void) {
  const isEditMode = request.workoutId !== null;
  let message = isEditMode ? "Unable to update workout. Try again." : "Unable to save workout. Try again.";
  const result = await submitWorkoutLoggerPayload({
    isEditMode, workoutId: request.workoutId ?? undefined, allowRestDayOverride: request.allowRestDayOverride,
    payload, account,
  }).catch(() => null);
  if (result?.response.ok) {
    finish(account, request, refresh);
    posthog.capture(isEditMode ? "workout_updated" : "workout_created", {
      exercise_count: request.draft.exercises.length,
      set_count: request.draft.exercises.reduce((total, exercise) => total + exercise.sets.length, 0),
      personal_record_count: result.data.personalRecords?.length ?? 0,
      used_rest_day_override: request.allowRestDayOverride,
    });
    return;
  }
  const reconcile = !isEditMode && (!result || result.response.status === 409 || result.response.status >= 500);
  message = result?.data.error ?? message;
  if (reconcile) {
    const workoutId = await findSavedCopy(account, request);
    if (workoutId) {
      invalidateWorkoutDetails(workoutId);
      finish(account, request, refresh);
      return;
    }
  }
  setSave(account, { status: "failed", request, message });
}

export function startWorkoutSave(account: string, request: SaveRequest, payload: Payload, refresh: () => void) {
  const current = readSave(account);
  if (current?.status === "saving" || (current && current.request.workoutId !== request.workoutId)) return false;
  setSave(account, { status: "saving", request });
  void send(account, request, payload, refresh);
  return true;
}

export function retryWorkoutSave(account: string, refresh: () => void) {
  const save = readSave(account);
  if (save?.status !== "failed") return;
  const { request } = save;
  const payload = buildWorkoutLoggerPayload({
    ...request.draft, weightUnit: request.weightUnit,
    exercises: hydrateExercisesFromSnapshot(request.draft.exercises).exercises,
  });
  if ("error" in payload) {
    setSave(account, { ...save, message: payload.error });
    return;
  }
  startWorkoutSave(account, request, payload.value, refresh);
}
