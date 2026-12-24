"use client";

import { userMessage } from "@/lib/user-message";
import { useSyncExternalStore } from "react";
import posthog from "posthog-js";
import { invalidateWorkoutDetails } from "@/app/dashboard/workout-detail-cache";
import { displayWeightToPounds, formatWeightInputValueFromPounds, isWeightUnit, type WeightUnit } from "@/lib/weight-unit";
import { clearStoredWorkoutDraft, hydrateExercisesFromSnapshot, parseStoredWorkoutDraft, readStoredWorkoutDraft } from "./workout-logger.draft";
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
  { status: "saving" } | { status: "saved"; workoutId: string } | { status: "failed"; message: string }
);

type Payload = Parameters<typeof submitWorkoutLoggerPayload>[0]["payload"];

const saves = new Map<string, SaveState | null>();
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
const SAVE_RETRY_DELAYS_MS = [1000, 3000, 8000, 20000] as const;
const listeners = new Set<() => void>();
const storageKey = (account: string) => `logit-workout-save-v1:${account}`;
const noSave = () => null;

function clearRetryTimer(slot: string) {
  const timer = retryTimers.get(slot);
  if (timer !== undefined) {
    clearTimeout(timer);
    retryTimers.delete(slot);
  }
}

function isRetryableStatus(status: number | undefined) {
  return status === undefined || status === 408 || status === 409 || status === 429 || status >= 500;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function editorPath(workoutId: string | null) {
  return workoutId === null ? "/workouts/new" : `/workouts/${encodeURIComponent(workoutId)}/edit`;
}

function restore(account: string): SaveState | null {
  try {
    const raw = (account.endsWith(":rollover") ? window.localStorage : window.sessionStorage).getItem(storageKey(account));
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
    const storage = account.endsWith(":rollover") ? window.localStorage : window.sessionStorage;
    if (state && state.status !== "saved") storage.setItem(storageKey(account), JSON.stringify(state.request));
    else storage.removeItem(storageKey(account));
  } catch { /* Keep the request in memory if browser storage is unavailable. */ }
  for (const listener of listeners) listener();
}

export function useWorkoutSave(account?: string, rollover = false) {
  return useSyncExternalStore(subscribe, () => account ? readSave(rollover ? `${account}:rollover` : account) : null, noSave);
}

export function isWorkoutSaveEditor(save: SaveState, pathname: string) {
  return pathname === editorPath(save.request.workoutId);
}

export function discardFailedWorkoutSave(account: string, workoutId: string | null) {
  clearRetryTimer(account);
  const save = readSave(account);
  if (save?.status === "failed" && save.request.workoutId === workoutId) setSave(account, null);
}

export function clearSavedWorkoutNotice(account: string, workoutId: string) {
  const save = readSave(account);
  if (save?.status === "saved" && save.workoutId === workoutId) setSave(account, null);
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

function finish(account: string, request: SaveRequest, refresh: () => void, workoutId: string | null = null) {
  clearRetryTimer(account);
  if (request.workoutId === null && request.ownedDraft !== null) clearStoredWorkoutDraft(request.ownedDraft);
  if (request.workoutId === null && workoutId && !account.endsWith(":rollover")) {
    setSave(account, { status: "saved", request, workoutId });
  } else {
    setSave(account, null);
  }
  refresh();
}

async function send(account: string, request: SaveRequest, payload: Payload, refresh: () => void, slot = account, attempt = 0) {
  const isEditMode = request.workoutId !== null;
  const result = await submitWorkoutLoggerPayload({
    isEditMode, workoutId: request.workoutId ?? undefined, allowRestDayOverride: request.allowRestDayOverride,
    payload, account,
  }).catch(() => null);
  if (result?.response.ok) {
    finish(slot, request, refresh, typeof result.data.id === "string" ? result.data.id : null);
    posthog.capture(isEditMode ? "workout_updated" : "workout_created", {
      exercise_count: request.draft.exercises.length,
      set_count: request.draft.exercises.reduce((total, exercise) => total + exercise.sets.length, 0),
      personal_record_count: result.data.personalRecords?.length ?? 0,
      used_rest_day_override: request.allowRestDayOverride,
    });
    return;
  }
  const status = result?.response.status;
  const reconcile = !isEditMode && isRetryableStatus(status);
  const message = userMessage(result?.data.error, isEditMode ? "Couldn’t save your changes." : "Couldn’t save this workout.");
  if (reconcile) {
    const workoutId = await findSavedCopy(account, request);
    if (workoutId) {
      invalidateWorkoutDetails(workoutId);
      finish(slot, request, refresh, workoutId);
      return;
    }
  }
  const delay = isRetryableStatus(status) ? SAVE_RETRY_DELAYS_MS[attempt] : undefined;
  if (delay !== undefined && typeof setTimeout === "function") {
    clearRetryTimer(slot);
    const timer = setTimeout(() => {
      retryTimers.delete(slot);
      void send(account, request, payload, refresh, slot, attempt + 1);
    }, delay);
    retryTimers.set(slot, timer);
    return;
  }
  clearRetryTimer(slot);
  setSave(slot, { status: "failed", request, message });
}

export function startWorkoutSave(account: string, request: SaveRequest, payload: Payload, refresh: () => void, rollover = false) {
  const slot = rollover ? `${account}:rollover` : account;
  const current = readSave(slot);
  if (current?.status === "saving" || (current?.status === "failed" && current.request.workoutId !== request.workoutId)) return false;
  clearRetryTimer(slot);
  setSave(slot, { status: "saving", request });
  void send(account, request, payload, refresh, slot);
  return true;
}

export function retryWorkoutSave(account: string, refresh: () => void, rollover = false) {
  const slot = rollover ? `${account}:rollover` : account;
  const save = readSave(slot);
  if (save?.status !== "failed") return;
  const { request } = save;
  const payload = buildWorkoutLoggerPayload({
    ...request.draft, weightUnit: request.weightUnit,
    exercises: hydrateExercisesFromSnapshot(request.draft.exercises).exercises,
  });
  if ("error" in payload) {
    setSave(slot, { ...save, message: payload.error });
    return;
  }
  startWorkoutSave(account, request, payload.value, refresh, rollover);
}

export function rollOverWorkout(account: string, today: string, refresh: () => void) {
  const raw = readStoredWorkoutDraft();
  const current = readSave(account);
  if (!raw || (current?.status !== "saved" && current?.request.ownedDraft === raw)) return;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return; }
  if (!value || typeof value !== "object" || !("account" in value) || value.account !== account ||
      !("weightUnit" in value) || !isWeightUnit(value.weightUnit)) return;
  const weightUnit = value.weightUnit;
  const draft = parseStoredWorkoutDraft(raw, weightUnit);
  if (!draft || draft.performedAt >= today) return;
  draft.exercises = draft.exercises.flatMap(exercise => {
    const sets = exercise.sets.filter(set => set.done && (Number(set.reps) > 0 || Number(set.durationSeconds) > 0));
    return exercise.name.trim() && sets.length ? [{ ...exercise, sets }] : [];
  });
  if (!draft.exercises.length) {
    clearStoredWorkoutDraft(raw);
    return;
  }
  const slot = `${account}:rollover`;
  if (readSave(slot)) return;
  const payload = buildWorkoutLoggerPayload({ ...draft, weightUnit, exercises: hydrateExercisesFromSnapshot(draft.exercises).exercises });
  if ("error" in payload) return;
  const request: SaveRequest = { workoutId: null, editorHref: "/workouts/new", draft, weightUnit, allowRestDayOverride: true, ownedDraft: raw };
  if (startWorkoutSave(account, request, payload.value, refresh, true)) {
    try {
      if (window.localStorage.getItem(storageKey(slot))) clearStoredWorkoutDraft(raw);
    } catch { /* Leave the original draft intact if the rollover couldn't be persisted. */ }
  }
}
