"use client";

import type { WorkoutLoggerExerciseEntry } from "../workout-logger.types";
import { formatCompareDayLabel, formatLoggedSetSnapshot } from "../workout-logger.formatters";
import { styles } from "../workout-logger.styles";
import { WorkoutLoggerGuidanceSkeleton } from "./workout-logger-guidance-skeleton";

type GuidanceProps = Pick<WorkoutLoggerExerciseEntry, "exercise" | "insightState" | "weightUnit"> & {
  onRetry: () => void;
};

export function WorkoutLoggerGuidance({ exercise, insightState, weightUnit, onRetry }: GuidanceProps) {
  if (!exercise.name.trim() || !insightState || insightState.status === "idle") return null;
  if (insightState.status === "ready" && insightState.data && !insightState.data.lastSession) {
    const prediction = insightState.data.prediction;
    if (!prediction || prediction.confidence === "low" || prediction.predictedSets.length === 0) return null;
  }
  return (
    <div aria-busy={insightState.status === "loading"}>
      {insightState.status === "loading" ? <span role="status" className="sr-only">Loading exercise guidance…</span> : null}
      <GuidanceContent exercise={exercise} insightState={insightState} weightUnit={weightUnit} onRetry={onRetry} />
    </div>
  );
}

function GuidanceContent({ exercise, insightState, weightUnit, onRetry }: GuidanceProps) {
  if (!insightState) return null;
  if (insightState.status === "loading") {
    return <WorkoutLoggerGuidanceSkeleton rows={Math.max(exercise.sets.length, insightState.data?.lastSession?.sets.length ?? 0)} />;
  }
  if (insightState.status === "error" || !insightState.data) {
    return <section aria-label="Exercise guidance" className={styles.guidance}>
      <p className={styles.guidanceNote}>Couldn’t load previous sets.</p>
      <button type="button" className={styles.guidanceRetry} onClick={onRetry}>Retry</button>
    </section>;
  }

  const { lastSession, prediction } = insightState.data;
  const reliable = prediction?.confidence === "medium" || prediction?.confidence === "high";
  const suggested = reliable ? prediction.predictedSets : [];
  const hasSuggestions = suggested.slice(0, exercise.sets.length).some(set => set.reps != null);
  const hasHistory = Boolean(lastSession?.sets.length);
  if (!hasHistory && !hasSuggestions) return null;
  const rows = Math.max(hasSuggestions ? Math.min(exercise.sets.length, suggested.length) : 0, lastSession?.sets.length ?? 0);
  const showSet = (set: { weightLb: number | null; reps: number; durationSeconds?: number | null }) =>
    formatLoggedSetSnapshot(set, weightUnit).replace(" x ", " × ");

  return (
    <section aria-label="Exercise guidance" className={styles.guidance}>
      <table className={styles.guidanceTable}>
        <caption className="sr-only">{exercise.name}</caption>
        <colgroup><col className={styles.guidanceSetColumn} />{hasHistory && <col />}{hasSuggestions && <col />}</colgroup>
        <thead>
          <tr>
            <th scope="col" className={styles.guidanceSetNumber}><span className="sr-only">Set</span></th>
            {hasHistory && lastSession && <th scope="col" className={styles.guidanceHeading}>Last · {formatCompareDayLabel(lastSession.performedAt)}</th>}
            {hasSuggestions && <th scope="col" className={styles.guidanceHeading}>Suggested</th>}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, index) => {
            const last = lastSession?.sets[index];
            const target = index < exercise.sets.length ? suggested[index] : undefined;
            return <tr key={index}>
              <th scope="row" className={styles.guidanceSetNumber}>{index + 1}</th>
              {hasHistory && <td className={styles.guidanceValue}>{last ? showSet(last) : <span className={styles.guidanceMissing}>—</span>}</td>}
              {hasSuggestions && <td className={styles.guidanceValue}>{target?.reps != null ? showSet({ weightLb: target.weightLb, reps: target.reps }) : <span className={styles.guidanceMissing}>—</span>}</td>}
            </tr>;
          })}
        </tbody>
      </table>
    </section>
  );
}
