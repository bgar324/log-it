import { convertStoredWeightToDisplay, type WeightUnit } from "@/lib/weight-unit";
import { todayPlanFromSeed } from "@/lib/workout-splits/today-plan";
import { getWorkoutSplitSeedForDate } from "@/lib/workout-splits/service";
import { findLoggedWorkoutForDateAndType } from "@/lib/workouts/service";
import type { DashboardClientData } from "./dashboard-types";
import { monthDateLabel, monthLabel, timelineDateLabel } from "./data.formatters";
import { loadRecentLogs, loadWorkoutCalendarSummary, mapWorkoutSummaries } from "./data.queries";
import { formatDatabaseDateValue } from "@/lib/workout-utils";

import { loadTodaySession } from "./data.today-session";

export async function loadDashboardOverviewSection(
  userId: string,
  weightUnit: WeightUnit,
  now: Date,
) {
  const asOfDate = formatDatabaseDateValue(now);
  const activityStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1));
  const seed = getWorkoutSplitSeedForDate(userId, now);
  const plan = seed.then(todayPlanFromSeed);
  const [recentLogs, todayPlan, todaySession, calendar, loggedWorkout] = await Promise.all([
    loadRecentLogs(userId, 5),
    plan,
    seed.then(value => loadTodaySession(userId, weightUnit, now, value)),
    loadWorkoutCalendarSummary(userId, activityStart, now),
    // Rest days and accounts without a split can open an unscheduled workout.
    plan.then(day => findLoggedWorkoutForDateAndType(userId, now, day.isRestDay ? null : day.workoutTypeSlug)),
  ]);

  const workouts = mapWorkoutSummaries(recentLogs, weightUnit, {
    monthLabel,
    monthDateLabel,
    timelineDateLabel,
    convertStoredWeightToDisplay,
  }).map((log) => ({
    id: log.id,
    title: log.title,
    workoutType: log.workoutType,
    performedAtDate: log.performedAtDate,
    performedAtLabel: log.timelineLabel,
    exerciseCount: log.exerciseCount,
    setCount: log.setCount,
    volume: log.volume,
  }));
  const loggedWorkoutId = loggedWorkout?.id ?? null;
  // Legacy rendering only calls a planned, non-rest day logged, so it keeps
  // those conditions instead of reading the identity match alone.
  const isLoggedToday =
    !todayPlan.isRestDay &&
    todayPlan.workoutTypeSlug !== null &&
    loggedWorkoutId !== null;

  return {
    overview: {
      asOfDate,
      activityDays: calendar.map((day) => ({ date: day.dateKey, count: day.count })),
      loggedWorkoutId,
      todayPlan: {
        ...todayPlan,
        isLoggedToday,
      },
      todaySession,
    } satisfies DashboardClientData["overview"],
    workouts,
  };
}
