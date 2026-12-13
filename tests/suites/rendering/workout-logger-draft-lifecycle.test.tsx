import "./dom";
import assert from "node:assert/strict";
import test from "node:test";
import { act, StrictMode } from "react";
import { useWorkoutLoggerDraft } from "@/app/workouts/new/_hooks/use-workout-logger-draft";
import type { WeightUnit } from "@/lib/weight-unit";
import {
  WORKOUT_DRAFT_STORAGE_KEY,
  type WorkoutLoggerInitialData,
} from "@/app/workouts/new/workout-logger.utils";
import {
  formatDatabaseDateValue,
  getCurrentPacificDate,
} from "@/lib/workout-utils";
import { render, type Mounted } from "./render";

const TODAY = formatDatabaseDateValue(getCurrentPacificDate());
// Long enough for the 350ms autosave debounce to fire, or to prove it never does.
const PAST_AUTOSAVE_MS = 500;

function DraftProbe({ initialData, weightUnit = "LB", isEditMode = false, editKey, account }: { initialData?: WorkoutLoggerInitialData; weightUnit?: WeightUnit; isEditMode?: boolean; editKey?: string; account?: string }) {
  const draft = useWorkoutLoggerDraft({
    initialData,
    isEditMode,
    editKey,
    account,
    weightUnit,
  });

  return (
    <div>
      <p id="date">{draft.performedAt}</p>
      <p id="exercises">{draft.exercises.map((exercise) => exercise.name).join(",")}</p>
      <p id="protected">{String(draft.editProtected)}</p>
      <p id="dirty">{String(draft.hasUnsavedEdits)}</p>
      <output id="sets">{JSON.stringify(draft.exercises[0]?.sets)}</output>
      <button type="button" onClick={() => draft.addSet(draft.exercises[0]!.id)}>
        add set
      </button>
      <button type="button" onClick={() => draft.setExerciseName(draft.exercises[0]!.id, draft.exercises[0]!.name)}>
        unchanged
      </button>
      <button type="button" onClick={() => draft.setExerciseName(draft.exercises[0]!.id, "Plank")}>
        edit
      </button>
      <button type="button" onClick={() => draft.markSaved()}>
        saved
      </button>
      <button type="button" onClick={() => draft.discardDraft()}>
        discard
      </button>
      <button type="button" onClick={() => draft.setPerformedAt(TODAY)}>
        move
      </button>
    </div>
  );
}

async function wait(ms: number) {
  const { promise, resolve } = Promise.withResolvers<void>();
  setTimeout(resolve, ms);
  await act(async () => {
    await promise;
  });
}

function storedDraft() {
  const raw = window.localStorage.getItem(WORKOUT_DRAFT_STORAGE_KEY);
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
}

function seedStaleDraft() {
  window.localStorage.setItem(
    WORKOUT_DRAFT_STORAGE_KEY,
    JSON.stringify({
      title: "Gym session",
      workoutType: "",
      performedAt: "2026-01-02",
      weightUnit: "LB",
      exercises: [
        {
          name: "Triceps Extension On Machine",
          sets: [{ reps: "10", weightLb: "70", usesBodyweight: false, durationSeconds: "" }],
        },
      ],
    }),
  );
}

function button(mounted: Mounted, label: string) {
  const target = mounted.findByText("button", label);
  assert.ok(target, `expected a "${label}" button`);
  return target;
}

test("a blocked edit write leaves the navigation fallback armed", async context => {
  context.mock.method(Object.getPrototypeOf(window.sessionStorage), "setItem", () => { throw new Error("Storage unavailable"); });
  const mounted = await render(<DraftProbe account="owner" editKey="workout:v1" isEditMode />);
  try {
    await mounted.click(button(mounted, "edit"));
    assert.equal(mounted.container.querySelector("#dirty")?.textContent, "true");
    assert.equal(mounted.container.querySelector("#protected")?.textContent, "false");
    assert.equal(mounted.container.querySelector("#exercises")?.textContent, "Plank");
  } finally { mounted.unmount(); }
});

test("unfinished edits follow one account and saved revision, and never replace a new workout", async () => {
  seedStaleDraft();
  const pending = storedDraft();
  const initialData = { title: "Legs", workoutType: "Lower", performedAt: TODAY, exercises: [
    { name: "Squat", sets: [{ reps: "8", weightLb: "100", durationSeconds: "" }] },
  ] };
  const props = { initialData, account: "owner", editKey: "workout:v1", isEditMode: true };
  let mounted = await render(<DraftProbe {...props} />);
  try {
    await mounted.click(button(mounted, "edit"));
    assert.equal(mounted.container.querySelector("#protected")?.textContent, "true");
    mounted.unmount();
    for (const other of [{ account: "other" }, { editKey: "workout:v2" }, { editKey: "other:v1" }]) {
      mounted = await render(<DraftProbe {...props} {...other} />);
      assert.equal(mounted.container.querySelector("#exercises")?.textContent, "Squat");
      mounted.unmount();
    }
    mounted = await render(<DraftProbe {...props} weightUnit="KG" />);
    assert.equal(mounted.container.querySelector("#exercises")?.textContent, "Plank");
    assert.match(mounted.container.querySelector("#sets")?.textContent ?? "", /45\.4/);
    await mounted.click(button(mounted, "discard"));
    mounted.unmount();
    mounted = await render(<DraftProbe {...props} />);
    assert.equal(mounted.container.querySelector("#exercises")?.textContent, "Squat");
    await mounted.click(button(mounted, "edit"));
    await mounted.click(button(mounted, "saved"));
    mounted.unmount();
    mounted = await render(<DraftProbe {...props} />);
    assert.equal(mounted.container.querySelector("#dirty")?.textContent, "false");
    assert.deepEqual(storedDraft(), pending);
  } finally { mounted.unmount(); window.localStorage.clear(); window.sessionStorage.clear(); }
});

test("opening the logger stores nothing until the user edits something", async () => {
  window.localStorage.clear();
  const mounted = await render(<DraftProbe />);

  try {
    await wait(PAST_AUTOSAVE_MS);
    assert.equal(storedDraft(), null);

    await mounted.click(button(mounted, "edit"));
    await wait(PAST_AUTOSAVE_MS);
    assert.equal(storedDraft()?.performedAt, TODAY);
  } finally {
    mounted.unmount();
    window.localStorage.clear();
  }
});

test("blurring an unchanged exercise does not create unsaved work", async () => {
  window.localStorage.clear();
  const mounted = await render(<DraftProbe />);
  try {
    await mounted.click(button(mounted, "unchanged"));
    await wait(PAST_AUTOSAVE_MS);
    assert.equal(mounted.container.querySelector("#dirty")?.textContent, "false");
    assert.equal(storedDraft(), null);
  } finally {
    mounted.unmount();
    window.localStorage.clear();
  }
});

test("saving an edited workout preserves a separate unfinished create draft", async () => {
  seedStaleDraft();
  const before = window.localStorage.getItem(WORKOUT_DRAFT_STORAGE_KEY);
  const mounted = await render(<DraftProbe isEditMode />);
  try {
    await mounted.click(button(mounted, "edit"));
    assert.equal(mounted.container.querySelector("#dirty")?.textContent, "true");
    await mounted.click(button(mounted, "saved"));
    assert.equal(mounted.container.querySelector("#dirty")?.textContent, "false");
    await act(async () => { window.dispatchEvent(new window.Event("pagehide")); });
    assert.equal(window.localStorage.getItem(WORKOUT_DRAFT_STORAGE_KEY), before);
  } finally {
    mounted.unmount();
    window.localStorage.clear();
  }
});

test("a saved workout's draft does not come back when the page hides", async () => {
  window.localStorage.clear();
  const mounted = await render(<DraftProbe />);

  try {
    await mounted.click(button(mounted, "edit"));
    await wait(PAST_AUTOSAVE_MS);
    assert.ok(storedDraft());

    await mounted.click(button(mounted, "saved"));
    assert.equal(storedDraft(), null);

    await act(async () => {
      window.dispatchEvent(new window.Event("pagehide"));
    });
    await wait(PAST_AUTOSAVE_MS);
    assert.equal(storedDraft(), null);
  } finally {
    mounted.unmount();
    window.localStorage.clear();
  }
});

test("a draft from an earlier day keeps its date and can be discarded", async () => {
  window.localStorage.clear();
  seedStaleDraft();
  const mounted = await render(<DraftProbe />);

  try {
    assert.equal(mounted.container.querySelector("#date")?.textContent, "2026-01-02");
    assert.equal(
      mounted.container.querySelector("#exercises")?.textContent,
      "Triceps Extension On Machine",
    );

    await mounted.click(button(mounted, "discard"));
    assert.equal(storedDraft(), null);
    assert.equal(mounted.container.querySelector("#date")?.textContent, TODAY);
    assert.equal(mounted.container.querySelector("#exercises")?.textContent, "");

    await wait(PAST_AUTOSAVE_MS);
    assert.equal(storedDraft(), null);
  } finally {
    mounted.unmount();
    window.localStorage.clear();
  }
});

test("moving a recovered draft to today keeps its exercises and is persisted", async () => {
  window.localStorage.clear();
  seedStaleDraft();
  const mounted = await render(<DraftProbe />);

  try {
    await mounted.click(button(mounted, "move"));
    assert.equal(mounted.container.querySelector("#date")?.textContent, TODAY);
    assert.equal(
      mounted.container.querySelector("#exercises")?.textContent,
      "Triceps Extension On Machine",
    );

    await wait(PAST_AUTOSAVE_MS);
    const stored = storedDraft();
    assert.equal(stored?.performedAt, TODAY);
    assert.deepEqual(
      (stored?.exercises as Array<{ name: string }>).map((exercise) => exercise.name),
      ["Triceps Extension On Machine"],
    );
  } finally {
    mounted.unmount();
    window.localStorage.clear();
  }
});

test("leaving before the autosave debounce preserves the latest edit", async () => {
  window.localStorage.clear();
  const mounted = await render(<DraftProbe />);
  await mounted.click(button(mounted, "edit"));
  mounted.unmount();
  try {
    assert.ok(window.localStorage.getItem(WORKOUT_DRAFT_STORAGE_KEY)?.includes("Plank"));
  } finally {
    window.localStorage.clear();
  }
});

test("a server refresh cannot replace an unsaved workout", async () => {
  window.localStorage.clear();
  const mounted = await render(<DraftProbe />);
  try {
    await mounted.click(button(mounted, "edit"));
    await mounted.rerender(<DraftProbe initialData={{ title: "Fresh server seed", workoutType: "", performedAt: TODAY, exercises: [] }} />);
    assert.equal(mounted.container.querySelector("#exercises")?.textContent, "Plank");
  } finally {
    mounted.unmount();
    window.localStorage.clear();
  }
});

test("changing units during a recovered session preserves the entered load", async () => {
  window.localStorage.clear();
  seedStaleDraft();
  const mounted = await render(<DraftProbe />);
  try {
    await mounted.rerender(<DraftProbe weightUnit="KG" />);
    await wait(PAST_AUTOSAVE_MS);
    const stored = storedDraft();
    assert.equal(stored?.weightUnit, "KG");
    const exercises = stored?.exercises as Array<{ sets: Array<{ weightLb: string }> }>;
    const pounds = Number(exercises[0]?.sets[0]?.weightLb) * 2.20462262185;
    assert.ok(Math.abs(pounds - 70) < 0.15, "conversion must preserve load, not reinterpret 70 lb as 70 kg");
    assert.equal(mounted.container.querySelector("#date")?.textContent, "2026-01-02");
  } finally {
    mounted.unmount();
    window.localStorage.clear();
  }
});

test("StrictMode effect replay cannot replace a recovered draft", async () => {
  window.localStorage.clear();
  seedStaleDraft();
  const mounted = await render(<StrictMode><DraftProbe /></StrictMode>);
  try {
    assert.equal(mounted.container.querySelector("#date")?.textContent, "2026-01-02");
    assert.equal(mounted.container.querySelector("#exercises")?.textContent, "Triceps Extension On Machine");
    await mounted.click(button(mounted, "edit"));
    await wait(PAST_AUTOSAVE_MS);
    assert.equal(storedDraft()?.performedAt, "2026-01-02");
  } finally {
    mounted.unmount();
    window.localStorage.clear();
  }
});

test("adding sets leaves entered results unchanged and starts distinct blank rows", async () => {
  for (const usesBodyweight of [false, true]) {
    window.localStorage.clear();
    const entered = { reps: "8", weightLb: usesBodyweight ? "" : "135", durationSeconds: "30", usesBodyweight };
    const mounted = await render(<DraftProbe initialData={{
      title: "Gym session", workoutType: "", performedAt: TODAY,
      exercises: [{ name: "Bench press", sets: [entered] }],
    }} />);
    try {
      await mounted.click(button(mounted, "add set"));
      await mounted.click(button(mounted, "add set"));
      await act(async () => { window.dispatchEvent(new window.Event("pagehide")); });
      assert.deepEqual(storedDraft()?.exercises, [{
        name: "Bench press",
        sets: [
          entered,
          { reps: "", weightLb: "", durationSeconds: "", usesBodyweight: false },
          { reps: "", weightLb: "", durationSeconds: "", usesBodyweight: false },
        ],
      }]);
      const sets = JSON.parse(mounted.container.querySelector("#sets")!.textContent!) as Array<{ id: string }>;
      assert.equal(new Set(sets.map(set => set.id)).size, 3);
    } finally {
      mounted.unmount();
      window.localStorage.clear();
    }
  }
});

test("saving recovered work releases the old date before a new seed or unit arrives", async () => {
  seedStaleDraft();
  const mounted = await render(<DraftProbe />);
  try {
    await mounted.click(button(mounted, "saved"));
    await mounted.rerender(<DraftProbe weightUnit="KG" initialData={{ title: "Lower", workoutType: "Lower", performedAt: TODAY, exercises: [{ name: "Hack Squat", sets: [{ reps: "", weightLb: "", durationSeconds: "" }] }] }} />);
    assert.equal(mounted.container.querySelector("#date")?.textContent, TODAY);
    assert.equal(mounted.container.querySelector("#exercises")?.textContent, "Hack Squat");
    assert.equal(mounted.container.querySelector("#dirty")?.textContent, "false");
    await act(async () => { window.dispatchEvent(new window.Event("pagehide")); });
    assert.equal(storedDraft(), null);
  } finally { mounted.unmount(); window.localStorage.clear(); }
});

test("a dirty old logger cannot resurrect a copy removed by a later save", async () => {
  window.localStorage.clear();
  const mounted = await render(<DraftProbe />);
  try {
    await mounted.click(button(mounted, "edit"));
    assert.ok(storedDraft());
    window.localStorage.removeItem(WORKOUT_DRAFT_STORAGE_KEY);
    await act(async () => { window.dispatchEvent(new window.Event("pagehide")); });
    assert.equal(storedDraft(), null);
  } finally { mounted.unmount(); window.localStorage.clear(); }
});

test("saving one logger cannot delete another window's different unsaved workout", async () => {
  window.localStorage.clear();
  const mounted = await render(<DraftProbe />);
  try {
    await mounted.click(button(mounted, "edit"));
    seedStaleDraft();
    const other = window.localStorage.getItem(WORKOUT_DRAFT_STORAGE_KEY);
    await mounted.click(button(mounted, "saved"));
    await act(async () => { window.dispatchEvent(new window.Event("pagehide")); });
    assert.equal(window.localStorage.getItem(WORKOUT_DRAFT_STORAGE_KEY), other);
  } finally { mounted.unmount(); window.localStorage.clear(); }
});
