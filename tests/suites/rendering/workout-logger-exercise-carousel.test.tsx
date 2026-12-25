import "./dom";
import assert from "node:assert/strict";
import test from "node:test";
import { act } from "react";
import { WorkoutLoggerExerciseCarousel } from "@/app/workouts/new/_components/workout-logger-exercise-carousel";
import type { WorkoutLoggerExerciseEntry } from "@/app/workouts/new/workout-logger.types";
import { render } from "./render";

function workout(): WorkoutLoggerExerciseEntry[] {
  return [
    "Squat", "Bench press", "Barbell row", "Romanian deadlift", "Overhead press", "Lat pulldown",
    "Leg press", "Incline press", "Seated row", "Leg curl", "Biceps curl", "Triceps extension",
  ].map((name, exerciseIndex) => ({
    exercise: {
      id: `exercise-${exerciseIndex}`,
      name,
      sets: Array.from({ length: 4 }, (_, i) => ({
        id: `set-${i}`, weightLb: String(155 - exerciseIndex * 10), reps: String(10 - i),
        durationSeconds: "", usesBodyweight: false, done: i === 0,
      })),
    },
    exerciseIndex, canRemoveExercise: true, searchResults: [],
    weightUnit: "LB", weightUnitLabel: "lb", bodyWeightDisplay: 180, showOptionalSetControls: true,
    onAddSet() {}, onApplySearchResult() {}, onExerciseNameBlur() {}, onExerciseNameChange() {},
    onExerciseNameFocus() {}, onRemoveExercise() {}, onRemoveSet() {}, onUpdateSet() {},
  }));
}

test("the exercise carousel bounds set Swipers without losing edits, focus or slides during jumps", async () => {
  let entries = workout();
  const carousel = (index: number) => (
    <WorkoutLoggerExerciseCarousel entries={entries} focusedId={entries[index].exercise.id} />
  );
  const mounted = await render(carousel(0));
  try {
    const wrapper = mounted.container.querySelector<HTMLElement>("[data-exercise-carousel] > .swiper-wrapper");
    assert.ok(wrapper);
    const finishSlide = () => act(async () => { wrapper.dispatchEvent(new Event("transitionend")); });
    const setCount = () => mounted.all("[data-swipe-set]").length;
    const active = '[data-exercise-active="true"]';
    const reps = () => mounted.container.querySelector<HTMLInputElement>(`${active} input[aria-label="Set 1 reps"]`);
    assert.equal(mounted.all("article").length, 1);
    assert.equal(wrapper.children.length, entries.length);
    assert.equal(setCount(), 4);
    const input = reps();
    assert.ok(input);
    input.focus();
    const [{ exercise }] = entries;
    const sets = exercise.sets.map((set, i) => i === 0 ? { ...set, reps: "12", done: false } : set);
    entries = entries.map((entry, i) => i === 0 ? { ...entry, exercise: { ...exercise, sets } } : { ...entry });
    await mounted.rerender(carousel(0));
    assert.equal(document.activeElement, input);
    assert.equal(input.value, "12");

    await mounted.rerender(carousel(11));
    assert.ok(wrapper.children[0].querySelector("fieldset:disabled article"));
    assert.equal(wrapper.children[0].getAttribute("aria-hidden"), "true");
    assert.ok(wrapper.children[11].querySelector("fieldset:enabled article"));
    assert.equal(mounted.all("article").length, entries.length, "a long jump crosses populated slides");
    assert.ok(setCount() <= 8, "pass-through slides do not initialize swipe gestures");

    // Interrupt before the first frame; jsdom has no transform interpolation or DOMMatrix.
    wrapper.style.transform = "none";
    await mounted.rerender(carousel(1));
    assert.ok(wrapper.children[11].querySelector("article"), "an interruption retains the in-flight path");
    await finishSlide();
    assert.equal(mounted.all("article").length, 1);
    assert.equal(setCount(), 4);
    assert.equal(input.isConnected, false);

    await mounted.rerender(carousel(0));
    assert.equal(reps()?.value, "12");
    await finishSlide();
    assert.equal(mounted.all("article").length, 1);
    assert.equal(setCount(), 4);
  } finally {
    mounted.unmount();
  }
});

test("reduced motion and reorder settle immediately on the focused exercise", async t => {
  const matchMedia = window.matchMedia;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  Object.defineProperty(window, "matchMedia", {
    value: (query: string) => query === motion.media ? motion : matchMedia(query),
  });
  t.after(() => { Object.defineProperty(window, "matchMedia", { value: matchMedia }); });

  const entries = workout();
  const focusedId = entries[1].exercise.id;
  const mounted = await render(<WorkoutLoggerExerciseCarousel entries={entries} focusedId={entries[0].exercise.id} />);
  try {
    await mounted.rerender(<WorkoutLoggerExerciseCarousel entries={entries} focusedId={focusedId} />);
    assert.equal(mounted.all("article").length, 2);
    await act(async () => {
      Object.assign(motion, { matches: true });
      motion.dispatchEvent(new Event("change"));
    });
    assert.equal(mounted.all("article").length, 1);
    assert.ok(mounted.findByText("article", "Bench press"));
    await mounted.rerender(<WorkoutLoggerExerciseCarousel entries={entries.toReversed()} focusedId={focusedId} />);
    assert.equal(mounted.all("[data-swipe-set]").length, 4);
    assert.ok(mounted.findByText(".swiper-slide-active article", "Bench press"));
  } finally {
    mounted.unmount();
  }
});
