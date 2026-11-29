"use client";

import { Check, Square } from "lucide-react";
import { formatWeightInputValueFromPounds, type WeightUnit } from "@/lib/weight-unit";
import { formatLoggedSetSnapshot } from "../workout-logger.formatters";
import type { ExerciseInsight } from "../workout-logger.types";
import { useRef, useState } from "react";
import { useReorderMotion } from "@/app/hooks/use-reorder-motion";
import { retainMotionExit } from "@/app/components/retain-motion-exit";
import { Popover, PopoverContent, PopoverTrigger } from "@/app/components/ui/popover";
import { WorkoutLoggerSwipeableSet } from "./workout-logger-swipeable-set";
import { styles } from "../workout-logger.styles";
import {
  sanitizeDurationInput,
  sanitizeRepsInput,
  sanitizeWeightInput,
  type ExerciseDraft,
  type ExerciseSetDraft,
} from "../workout-logger.utils";
import { WorkoutLoggerConfirmDialog } from "./workout-logger-confirm-dialog";

export type WorkoutLoggerSetsEditorProps = {
  exercise: ExerciseDraft;
  insight?: ExerciseInsight;
  weightUnit: WeightUnit;
  allowPrefill?: boolean;
  weightUnitLabel: string;
  bodyWeightDisplay: number | null;
  showOptionalSetControls: boolean;
  onRemoveSet: (setId: string) => void;
  onUpdateSet: <K extends keyof ExerciseSetDraft>(
    setId: string,
    field: K,
    value: ExerciseSetDraft[K],
  ) => void;
};

export function WorkoutLoggerSetsEditor({
  exercise,
  insight, weightUnit, allowPrefill,
  weightUnitLabel,
  bodyWeightDisplay,
  showOptionalSetControls,
  onRemoveSet,
  onUpdateSet,
}: WorkoutLoggerSetsEditorProps) {
  const bodyWeightLabel =
    bodyWeightDisplay === null ? null : `${Number(bodyWeightDisplay.toFixed(1))}`;
  const grid = styles.loggingSetGrid;
  const prediction = insight?.prediction;
  const [pendingRemoval, setPendingRemoval] = useState<{
    id: string;
    index: number;
    open: boolean;
  } | null>(null);
  const [revealedSetId, setRevealedSetId] = useState<string | null>(null);
  const [initialSetIds] = useState(() => new Set(exercise.sets.map(set => set.id)));
  const listRef = useRef<HTMLDivElement>(null);
  const captureMotion = useReorderMotion(listRef, exercise.sets.map(set => set.id).join("\0"));

  function handleConfirmRemoveSet() {
    if (!pendingRemoval) {
      return;
    }

    const row = listRef.current?.children[pendingRemoval.index + 1];
    if (row instanceof HTMLElement && row.dataset.motionId === pendingRemoval.id) retainMotionExit(row, "row");
    captureMotion();
    onRemoveSet(pendingRemoval.id);
    setPendingRemoval({ ...pendingRemoval, open: false });
  }


  return (
    <div ref={listRef} className={styles.setsStack}>
      <div className={`${grid} text-xs text-[var(--muted)]`} aria-hidden="true">
        <span>Set / Last</span>
        <span>Weight ({weightUnitLabel})</span>
        <span>Reps</span>
        <span className="text-center">Done</span>
      </div>
      {exercise.sets.map((setItem, setIndex) => {
        const isBodyweight = setItem.usesBodyweight;
        const last = insight?.lastSession?.sets[setIndex];
        const target = allowPrefill && !setItem.edited && !setItem.reps && !setItem.weightLb &&
          !setItem.durationSeconds && !isBodyweight && prediction?.confidence !== "low" ? prediction?.predictedSets[setIndex] : undefined;
        const weight = target?.weightLb != null ? formatWeightInputValueFromPounds(target.weightLb, weightUnit) : setItem.weightLb;
        const reps = target?.reps != null ? String(target.reps) : setItem.reps;
        const done = Boolean(setItem.done);
        function update<K extends keyof ExerciseSetDraft>(field: K, value: ExerciseSetDraft[K]) {
          if (target) {
            onUpdateSet(setItem.id, "weightLb", weight);
            onUpdateSet(setItem.id, "reps", reps);
          }
          onUpdateSet(setItem.id, "edited", true);
          onUpdateSet(setItem.id, "done", false);
          onUpdateSet(setItem.id, field, value);
        }
        const bodyweightPlaceholder = bodyWeightLabel
          ? `BW (${bodyWeightLabel})`
          : "BW";

        return (
          <div key={setItem.id} data-motion-id={setItem.id} className={`${styles.setRowGroup}${initialSetIds.has(setItem.id) ? "" : " motion-insert"}`}>
          <WorkoutLoggerSwipeableSet
            setNumber={setIndex + 1}
            canDelete={exercise.sets.length > 1}
            revealed={revealedSetId === setItem.id}
            onReveal={revealed => setRevealedSetId(current => revealed ? setItem.id : current === setItem.id ? null : current)}
            onDelete={() => setPendingRemoval({ id: setItem.id, index: setIndex, open: true })}
          >
            <div
              className={`${grid} rounded-xl py-1 data-[done=true]:bg-[color-mix(in_srgb,#70bc90_18%,transparent)]`}
              data-done={done}
            >
              <Popover>
                <PopoverTrigger data-set-menu className="flex min-h-11 min-w-0 flex-col justify-center text-left text-sm font-medium" aria-label={`Set ${setIndex + 1} actions`} disabled={exercise.sets.length === 1}>
                  {setIndex + 1}
                  {last ? <span className="text-xs font-normal text-[var(--muted)]">{formatLoggedSetSnapshot(last, weightUnit).replace(` ${weightUnitLabel}`, "").replace(" x ", " × ")}</span> : null}
                </PopoverTrigger>
                <PopoverContent className={styles.exerciseMenu} align="start" preserveInputFocus>
                  <button type="button" className={styles.exerciseMenuDangerItem}
                    onClick={() => setPendingRemoval({ id: setItem.id, index: setIndex, open: true })}>
                    Delete set {setIndex + 1}
                  </button>
                </PopoverContent>
              </Popover>
              <label
                className={styles.setField}
                htmlFor={`${exercise.id}-${setItem.id}-weight`}
              >
                <span className={styles.setFieldLabel}>
                  Weight ({weightUnitLabel})
                </span>
                <span className={styles.setWeightControl}>
                  <input
                    id={`${exercise.id}-${setItem.id}-weight`}
                    aria-label={`Set ${setIndex + 1} weight in ${weightUnitLabel}`}
                    data-compact={showOptionalSetControls}
                    type="text"
                    inputMode="decimal"
                    pattern="[0-9]*[.]?[0-9]*"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="next"
                    className={`${styles.setInput} ${
                      showOptionalSetControls
                        ? styles.setWeightInputWithBodyweight
                        : ""
                    }`}
                    placeholder={
                      isBodyweight ? bodyweightPlaceholder : undefined
                    }
                    value={weight}
                    disabled={showOptionalSetControls && isBodyweight}
                    onChange={(event) => {
                      onUpdateSet(setItem.id, "usesBodyweight", false);
                      update("weightLb", sanitizeWeightInput(event.target.value));
                    }}
                  />
                  {showOptionalSetControls ? (
                    <button
                      type="button"
                      className={styles.bodyweightButton}
                      aria-label={`Set ${setIndex + 1} bodyweight`}
                      aria-pressed={isBodyweight}
                      data-active={isBodyweight}
                      onClick={() => {
                        if (isBodyweight) {
                          onUpdateSet(setItem.id, "usesBodyweight", false);
                          return;
                        }

                        update("weightLb", "");
                        onUpdateSet(setItem.id, "usesBodyweight", true);
                      }}
                    >
                      BW
                    </button>
                  ) : null}
                </span>
              </label>
              <label className={styles.setField}>
                <span className={styles.setFieldLabel}>Reps</span>
                <input
                  id={`${exercise.id}-${setItem.id}-reps`}
                  aria-label={`Set ${setIndex + 1} reps`}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="done"
                  className={styles.setInput}
                  value={reps}
                  onChange={(event) => update("reps", sanitizeRepsInput(event.target.value))}
                />
              </label>
              <button type="button" aria-label={`Set ${setIndex + 1} done`} aria-pressed={done}
                className="flex size-[3.25rem] items-center justify-center rounded-[14px] bg-[color-mix(in_srgb,var(--text)_7%,transparent)] text-[var(--muted)] [touch-action:manipulation] aria-pressed:bg-[#a6dfb8] aria-pressed:text-[#172e22]"
                disabled={!done && (!(Number(reps) > 0 || Number(setItem.durationSeconds) > 0) || (weight !== "" && !Number.isFinite(Number(weight))))}
                onClick={() => {
                  if (!done && target) {
                    onUpdateSet(setItem.id, "weightLb", weight);
                    onUpdateSet(setItem.id, "reps", reps);
                  }
                  onUpdateSet(setItem.id, "done", !done);
                }}
              >{done ? <Check aria-hidden="true" size={20} /> : <Square aria-hidden="true" size={21} strokeWidth={1.75} />}</button>
              {showOptionalSetControls ? (
                <label className={`${styles.setField} col-start-2 col-span-2`}>
                  <span className={styles.setFieldLabel}>Time (sec)</span>
                  <input
                    id={`${exercise.id}-${setItem.id}-duration`}
                    aria-label={`Set ${setIndex + 1} time in seconds`}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="done"
                    className={styles.setInput}
                    placeholder="Sec"
                    value={setItem.durationSeconds}
                    onChange={(event) => update("durationSeconds", sanitizeDurationInput(event.target.value))}
                  />
                </label>
              ) : null}
            </div>
          </WorkoutLoggerSwipeableSet>

          </div>
        );
      })}

      {pendingRemoval ? (
        <WorkoutLoggerConfirmDialog
          open={pendingRemoval.open}
          title={`Delete set ${pendingRemoval.index + 1}?`}
          description="This removes the reps, weight, and time entered for this set."
          cancelLabel="Keep set"
          confirmLabel="Delete set"
          onCancel={() => setPendingRemoval({ ...pendingRemoval, open: false })}
          onConfirm={handleConfirmRemoveSet}
        />
      ) : null}
    </div>
  );
}
