"use client";

import { useRef, useState } from "react";
import { Check, PanelBottomOpen, Plus, Search, X } from "lucide-react";
import { LegacyDialog } from "@/app/components/ui/legacy-dialog";
import { useTrainingAccountId } from "@/app/components/workspace-design-context";
import { useExerciseSuggestions } from "@/app/hooks/use-exercise-suggestions";
import { normalizeExerciseLookupKey } from "@/lib/exercise-autofill";
import type { WorkoutLoggerExerciseEntry } from "../workout-logger.types";
import { styles } from "../workout-logger.styles";
import { WorkoutLoggerSetsEditor } from "./workout-logger-sets-editor";

const SEARCH_KEY = "exercise-picker";

export type WorkoutLoggerExerciseCardProps = WorkoutLoggerExerciseEntry & {
  active: boolean;
  preview: boolean;
};

export function WorkoutLoggerExerciseCard({
  active, preview, exercise, weightUnitLabel, bodyWeightDisplay,
  showOptionalSetControls, onApplySearchResult, insightState, weightUnit, allowPrefill,
  onRemoveSet, onUpdateSet,
}: WorkoutLoggerExerciseCardProps) {
  const insight = insightState?.status === "ready" ? insightState.data : undefined;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const account = useTrainingAccountId();
  const { resultsByKey, queueLookup, clearAll } = useExerciseSuggestions({ includeRecent: true, account });
  const name = query.trim();
  const suggestions = resultsByKey[SEARCH_KEY] ?? [];
  const nameKey = normalizeExerciseLookupKey(name);
  const currentKey = normalizeExerciseLookupKey(exercise.name);
  const canUseCustom = nameKey && !suggestions.some(item => normalizeExerciseLookupKey(item) === nameKey);
  const exerciseSheet = styles.exerciseSheet;

  function search(value: string) {
    setQuery(value);
    clearAll();
    queueLookup(SEARCH_KEY, value);
  }

  function close() {
    setOpen(false);
    clearAll();
    trigger.current?.focus();
  }

  function select(value: string) {
    if (normalizeExerciseLookupKey(value) !== currentKey) onApplySearchResult(value);
    close();
  }
  return (
    <article className={styles.exerciseCard}>
      <button
        ref={trigger}
        type="button"
        aria-label={exercise.name ? `Change exercise: ${exercise.name}` : "Choose exercise"}
        aria-haspopup="dialog"
        className={`${styles.nameInput} flex items-center justify-between gap-3 text-left [touch-action:manipulation]`}
        onClick={() => {
          search("");
          setOpen(true);
        }}
      >
        <span className={`min-w-0 truncate ${exercise.name ? "" : "text-[var(--muted)]"}`}>{exercise.name || "Choose exercise"}</span>
        <PanelBottomOpen aria-hidden="true" size={20} className="shrink-0 text-[var(--muted)]" />
      </button>
      <LegacyDialog
        open={open && active}
        onOpenChange={next => { if (!next) close(); }}
        title="Choose exercise"
        overlayClassName={exerciseSheet.overlay}
        contentClassName={`${exerciseSheet.panel} flex h-[55dvh] flex-col`}
      >
        <header className={exerciseSheet.header}>
          <h2 className={exerciseSheet.title}>Choose exercise</h2>
        </header>
        <div className={exerciseSheet.search}>
          <label className="flex min-w-0 flex-1 items-center gap-3">
            <Search aria-hidden="true" size={18} className="shrink-0 text-[var(--muted)]" />
            <input
              ref={searchInput}
              aria-label="Search exercises"
              type="text"
              inputMode="search"
              autoComplete="off"
              enterKeyHint="search"
              className="min-h-11 min-w-0 flex-1 bg-transparent text-base outline-none"
              placeholder="Search exercises"
              value={query}
              onChange={event => search(event.target.value)}
            />
          </label>
          {query ? (
            <button type="button" aria-label="Clear search" className={exerciseSheet.iconAction} onClick={() => { search(""); searchInput.current?.focus(); }}>
              <X aria-hidden="true" size={20} />
            </button>
          ) : null}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {!name && suggestions.length > 0 ? <h3 className="mb-2 px-1 text-sm font-medium text-[var(--muted)]">Recent exercises</h3> : null}
          <ul className={exerciseSheet.rows}>
            {suggestions.map(suggestion => {
              const isCurrent = normalizeExerciseLookupKey(suggestion) === currentKey;
              return (
                <li key={suggestion}>
                  <button type="button" className={exerciseSheet.row} aria-current={isCurrent || undefined} onClick={() => select(suggestion)}>
                    <span className="min-w-0 flex-1 wrap-anywhere">{suggestion}</span>
                    {isCurrent ? <Check aria-hidden="true" size={16} className="shrink-0" /> : null}
                  </button>
                </li>
              );
            })}
            {canUseCustom ? (
              <li>
                <button type="button" className={exerciseSheet.row} onClick={() => select(name)}>
                  <Plus aria-hidden="true" size={18} className="shrink-0" />
                  <span className="min-w-0 wrap-anywhere">Use “{name}”</span>
                </button>
              </li>
            ) : null}
          </ul>
        </div>
      </LegacyDialog>
      <WorkoutLoggerSetsEditor
        preview={preview}
        exercise={exercise}
        insight={insight}
        weightUnit={weightUnit}
        allowPrefill={allowPrefill}
        weightUnitLabel={weightUnitLabel}
        bodyWeightDisplay={bodyWeightDisplay}
        showOptionalSetControls={showOptionalSetControls}
        onRemoveSet={onRemoveSet}
        onUpdateSet={onUpdateSet}
      />
    </article>
  );
}
