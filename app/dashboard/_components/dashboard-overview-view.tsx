"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePacificDay } from "@/app/hooks/use-pacific-day";
import { ArrowRight, ChevronRight, Pencil } from "lucide-react";
import { formatWeightWithUnit, type WeightUnit } from "@/lib/weight-unit";
import { toDatabaseDateFromInput } from "@/lib/workout-utils";
// import { MonthlyActivityCalendar } from "@/app/components/activity-calendar";
import { useStoredWorkoutDraft } from "@/app/workouts/new/_hooks/use-stored-workout-draft";
import { clearSavedWorkoutNotice, useWorkoutSave } from "@/app/workouts/new/workout-save";
import { usePendingDeletedWorkoutIds } from "@/app/workouts/workout-delete";
import type { DashboardClientData, DashboardView } from "../dashboard-types";
import styles from "../home.module.css";

function planSentence(
  exercise: DashboardClientData["overview"]["todaySession"][number],
  weightUnit: WeightUnit,
  completed: boolean,
) {
  const result = (weight: number | null, reps: number) =>
    `${weight === null ? "bodyweight" : formatWeightWithUnit(weight, weightUnit, { maximumFractionDigits: 1 }).replace(` ${weightUnit === "KG" ? "kg" : "lb"}`, "")} x ${reps}`;
  const hasPrevious = exercise.lastReps !== null || exercise.lastPerformedLabel;
  const target = exercise.suggestedTopSet;
  const suggest = !completed && target && (target.confidence === "medium" || target.confidence === "high");
  if (!hasPrevious && !suggest) return "Not logged yet";
  return <>
    {hasPrevious ? <>Last logged{exercise.lastPerformedLabel ? ` ${exercise.lastPerformedLabel}` : ""}{exercise.lastReps !== null ? `; ${result(exercise.lastWeight, exercise.lastReps)}` : ""}</> : null}
    {suggest ? <>{hasPrevious ? "; " : ""}aim for {result(target.weight, target.reps)}</> : null}
  </>;
}

export type DashboardOverviewViewProps = {
  overview: DashboardClientData["overview"];
  todayPlan: DashboardClientData["overview"]["todayPlan"];
  greetingName: string;
  weightUnit: WeightUnit;
  userId?: string;
  onNavigateToView: (view: DashboardView) => void;
};

const weekdayFormat = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" });

export function DashboardOverviewView({ overview, todayPlan, greetingName, weightUnit, onNavigateToView, userId }: DashboardOverviewViewProps) {
  const currentDay = usePacificDay();
  const router = useRouter();
  useEffect(() => {
    if (userId && overview.asOfDate !== currentDay) router.refresh();
  }, [currentDay, overview.asOfDate, router, userId]);
  const save = useWorkoutSave(userId);
  const pendingDeletedIds = usePendingDeletedWorkoutIds();
  const serverLoggedWorkoutId = overview.loggedWorkoutId && !pendingDeletedIds.has(overview.loggedWorkoutId)
    ? overview.loggedWorkoutId
    : null;
  const optimisticTodaySave = save &&
    save.request.workoutId === null &&
    (save.status === "saving" || save.status === "saved") &&
    (save.request.draft.performedAt === overview.asOfDate || save.request.draft.performedAt === currentDay)
      ? save
      : null;
  useEffect(() => {
    if (userId && save?.status === "saved" && serverLoggedWorkoutId === save.workoutId) {
      clearSavedWorkoutNotice(userId, save.workoutId);
    }
  }, [save, serverLoggedWorkoutId, userId]);
  const hasSubmittedWorkout = save?.request.workoutId === null;
  const { draft } = useStoredWorkoutDraft(weightUnit, userId, hasSubmittedWorkout);
  const todayDraft = draft?.performedAt === currentDay && !optimisticTodaySave ? draft : null;
  const draftName = todayDraft?.workoutType.trim() || todayDraft?.title.trim() || "workout";
  const date = toDatabaseDateFromInput(overview.asOfDate);
  const hasPlan = todayPlan.workoutTypeSlug !== null && !todayPlan.isRestDay;
  const completed = serverLoggedWorkoutId ?? (optimisticTodaySave?.status === "saved" ? optimisticTodaySave.workoutId : null);
  const isCompleted = Boolean(completed || optimisticTodaySave);
  const primary = todayDraft
    ? { label: `Continue ${draftName}`, href: "/workouts/new?from=dashboard" }
    : completed
      ? { label: "Edit workout", href: `/workouts/${completed}/edit?from=dashboard` }
      : { label: todayPlan.isRestDay ? "Log an unscheduled workout" : "Start workout", href: "/workouts/new?from=dashboard" };

  return (
    <div className={styles.home}>
      <div className={styles.dateRow}>
        <h1 className={styles.day}>{weekdayFormat.format(date)}</h1>
      </div>

      <div className={styles.mainColumn}>
        <section className={styles.today} aria-label="Today's workout">
          <p className={styles.lead}>
            Hi, <strong>{greetingName}</strong>.{isCompleted || todayPlan.isRestDay || hasPlan ? <br /> : null}
            {isCompleted ? <>Your workout is <strong>logged.</strong></>
                : todayPlan.isRestDay ? <>Today is a <strong>rest day.</strong></>
                  : hasPlan ? <>You have <strong>{todayPlan.workoutType}</strong> today.</>
                    : null}
          </p>
          {optimisticTodaySave && !completed ? (
            <button type="button" className={styles.primary} data-completed="true" disabled aria-disabled="true">
              <span>Edit workout</span>
              <Pencil aria-hidden="true" size={18} strokeWidth={1.8} />
            </button>
          ) : (
            <Link href={primary.href} prefetch={true} className={styles.primary} data-completed={Boolean(completed) && !todayDraft}>
              <span>{primary.label}</span>
              {completed && !todayDraft ? <Pencil aria-hidden="true" size={18} strokeWidth={1.8} /> : <ChevronRight aria-hidden="true" size={19} strokeWidth={1.8} />}
            </Link>
          )}
          {!hasPlan && !todayPlan.isRestDay && !isCompleted && !todayDraft ? (
            <button type="button" className={styles.quiet} onClick={() => onNavigateToView("split")}>Set up a split <ArrowRight size={16} /></button>
          ) : null}
        </section>

        {/*
        <section className={styles.activity} aria-label="Recorded activity">
          <div className={styles.sectionHead}>
            <h2>Recent activity</h2>
          </div>
          <MonthlyActivityCalendar days={overview.activityDays} endDate={overview.asOfDate} />
        </section>
        */}

      </div>

      {hasPlan && overview.todaySession.length > 0 ? (
        <section className={styles.plan} aria-label="Today's exercises">
          <div className={styles.sectionHead}>
            <h2>Today&apos;s exercises</h2>
          </div>
          <div className={styles.planList}>
            {overview.todaySession.map((exercise) => {
              const sentence = planSentence(exercise, weightUnit, isCompleted);
              return (
                <div key={exercise.id} className={styles.exercise}>
                  <h3 className={styles.exerciseName}>{exercise.name}</h3>
                  {sentence ? <p className={styles.exerciseSentence}>{sentence}</p> : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
