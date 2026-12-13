"use client";

import Link from "next/link";
import { useState } from "react";
import { BackButton } from "@/app/components/back-button";
import { WorkoutLoggerConfirmDialog } from "./workout-logger-confirm-dialog";
import { styles } from "../workout-logger.styles";

type Recovery =
  | { kind: "error"; onRetry: () => void; onContinue: () => void }
  | { kind: "older"; onContinue: () => void }
  | { kind: "conflict"; workoutId: string };

export function WorkoutRecovery({ recovery, workoutName, dateLabel, todayWorkoutName, todayWorkoutId, backHref, onStartToday }: {
  recovery: Recovery;
  workoutName: string;
  dateLabel: string;
  todayWorkoutName: string;
  todayWorkoutId: string | null;
  backHref: string;
  onStartToday: () => void;
}) {
  const [confirmStart, setConfirmStart] = useState(false);
  return <main className={styles.loggerShell}>
    <section className={styles.loggerStage}>
      <div className={styles.topRow}><BackButton fallbackHref={backHref} label="Back" className={styles.backLink} iconClassName={styles.backButtonIcon} /></div>
      <section className={styles.card} aria-label="Workout recovery">
        <h1 className={styles.title}>{workoutName} · {dateLabel}</h1>
        <p className={styles.compareHint}>{recovery.kind === "error" ? "Couldn’t confirm whether these sets were saved. They’re still on this device."
          : recovery.kind === "conflict" ? "The sets on this device differ from the saved workout."
          : "You have unfinished sets from this day."}</p>
        <div className="flex flex-col gap-3">
          {recovery.kind === "older" || recovery.kind === "error" ? <button type="button" className={styles.saveButton} onClick={recovery.onContinue}>Continue this workout</button> : null}
          {recovery.kind === "conflict" ? <Link className={styles.saveButton} href={`/workouts/${recovery.workoutId}`}>Open saved workout</Link> : null}
          {recovery.kind === "error" ? <button type="button" className={styles.confirmSecondaryButton} onClick={recovery.onRetry}>Try again</button> : null}
          {todayWorkoutId && (recovery.kind !== "conflict" || recovery.workoutId !== todayWorkoutId) ? <Link className={styles.confirmSecondaryButton} href={`/workouts/${todayWorkoutId}`}>Open today&apos;s saved workout</Link> : null}
          <button type="button" className={styles.confirmSecondaryButton} onClick={() => setConfirmStart(true)}>{todayWorkoutId ? "Discard unsaved changes" : `Start ${todayWorkoutName || "a workout"} for today`}</button>
        </div>
      </section>
      <WorkoutLoggerConfirmDialog open={confirmStart} title={`Discard unsaved ${workoutName} sets?`}
        description={`This removes the unfinished sets from ${dateLabel} on this device. Saved workouts won’t change.`}
        cancelLabel="Keep unsaved sets" confirmLabel={todayWorkoutId ? "Discard unsaved changes" : "Discard and start today"}
        onCancel={() => setConfirmStart(false)} onConfirm={() => { setConfirmStart(false); onStartToday(); }} />
    </section>
  </main>;
}
