"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { LegacyDialog } from "@/app/components/ui/legacy-dialog";
import type {
  DashboardClientData,
  DashboardWorkoutFilters,
} from "../dashboard-types";
import type { WorkoutTableRow } from "../dashboard-client.shared";
import { usePendingDeletedWorkoutIds } from "@/app/workouts/workout-delete";
import { DashboardDaySessions } from "./dashboard-day-sessions";
import { DashboardDayStrip, type RecordedDay } from "./dashboard-day-strip";
import {
  DATE_KEY_PATTERN,
  MONTH_KEY_PATTERN,
  monthKeyLabel,
  monthKeyOf,
} from "./dashboard-history.dates";
import { historyStyles } from "./dashboard-history.styles";
import { HistorySkeleton } from "./dashboard-view-skeleton";

export type WorkoutFiltersControlProps = {
  filters: DashboardWorkoutFilters;
  workoutTypes: string[];
  filteredCount: number;
  hasFilters: boolean;
  onChange: (filters: DashboardWorkoutFilters) => void;
  onClear: () => void;
};

export type DashboardWorkoutsViewProps = {
  workoutMonths: DashboardClientData["workoutMonths"];
  /** All months with a workout, including months not yet paged in. */
  recordedMonthKeys?: readonly string[];
  lifetime: DashboardClientData["workoutHistory"]["lifetime"];
  displayWeightUnit: DashboardClientData["user"]["preferredWeightUnit"];
  /** The signed-in account, so cached session details stay account-scoped. */
  userId: string;
  filters: DashboardWorkoutFilters;
  /** The user's today, so the picker cannot open future months. */
  asOfDate?: string;
  isLoading?: boolean;
  isLoadingMore?: boolean;
  hasMore?: boolean;
  remainingCount?: number;
  error?: string | null;
  onLoadMore?: () => void;
  onRetry?: () => void;
};

export const emptyWorkoutFilters: DashboardWorkoutFilters = {
  dateFrom: "",
  dateTo: "",
  workoutType: "",
  titleQuery: "",
};

export function hasActiveWorkoutFilters(filters: DashboardWorkoutFilters) {
  return Boolean(
    filters.dateFrom ||
      filters.dateTo ||
      filters.workoutType ||
      filters.titleQuery.trim(),
  );
}

export function getWorkoutTypes(workoutMonths: DashboardClientData["workoutMonths"]) {
  const types = new Set<string>();

  for (const month of workoutMonths) {
    for (const workout of month.entries) {
      const type = workout.workoutType?.trim();

      if (type) {
        types.add(type);
      }
    }
  }

  return Array.from(types).sort((left, right) => left.localeCompare(right));
}

export function getFilteredWorkoutMonths(
  workoutMonths: DashboardClientData["workoutMonths"],
  filters: DashboardWorkoutFilters,
) {
  const normalizedQuery = filters.titleQuery.trim().toLowerCase();

  return workoutMonths
    .map((month) => ({
      ...month,
      entries: month.entries.filter((workout) => {
        if (filters.dateFrom && workout.performedAtDate < filters.dateFrom) {
          return false;
        }

        if (filters.dateTo && workout.performedAtDate > filters.dateTo) {
          return false;
        }

        if (filters.workoutType && workout.workoutType !== filters.workoutType) {
          return false;
        }

        if (
          normalizedQuery &&
          !workout.title.toLowerCase().includes(normalizedQuery)
        ) {
          return false;
        }

        return true;
      }),
    }))
    .filter((month) => month.entries.length > 0);
}

export function getWorkoutCount(workoutMonths: DashboardClientData["workoutMonths"]) {
  return workoutMonths.reduce((sum, month) => sum + month.entries.length, 0);
}

type LoadedHistory = {
  /** Recorded days per `YYYY-MM`, oldest day first inside each month. */
  byMonth: Map<string, RecordedDay[]>;
  oldestMonth: string | null;
  newestMonth: string | null;
  loadedWorkouts: number;
};

/**
 * The loader hands history over as server pages of months; the browser needs
 * it as one month of recorded days at a time. Indexing it once per page keeps
 * month navigation and the totals off the render path.
 */
function indexLoadedHistory(
  months: DashboardClientData["workoutMonths"],
): LoadedHistory {
  const byDate = new Map<string, WorkoutTableRow[]>();
  let oldestMonth: string | null = null;
  let newestMonth: string | null = null;
  let loadedWorkouts = 0;

  for (const month of months) {
    for (const workout of month.entries) {
      const monthKey = monthKeyOf(workout.performedAtDate);

      if (!monthKey) {
        // A date that is not a calendar day has no place on the strip.
        continue;
      }

      loadedWorkouts += 1;
      const sessions = byDate.get(workout.performedAtDate);

      if (sessions) {
        // Two sessions on one day belong to the same card, not to two days.
        sessions.push(workout);
      } else {
        byDate.set(workout.performedAtDate, [workout]);
      }

      if (!oldestMonth || monthKey < oldestMonth) {
        oldestMonth = monthKey;
      }

      if (!newestMonth || monthKey > newestMonth) {
        newestMonth = monthKey;
      }
    }
  }

  const byMonth = new Map<string, RecordedDay[]>();
  const ascending = Array.from(byDate).sort(([left], [right]) =>
    left.localeCompare(right),
  );

  for (const [date, workouts] of ascending) {
    const monthKey = date.slice(0, 7);
    const days = byMonth.get(monthKey);

    if (days) {
      days.push({ date, workouts });
    } else {
      byMonth.set(monthKey, [{ date, workouts }]);
    }
  }

  return { byMonth, oldestMonth, newestMonth, loadedWorkouts };
}

const NO_DAYS: readonly RecordedDay[] = [];

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const HISTORY_SELECTION_CHANGE = "logit-history-selection-change";

function subscribeToHistorySelection(notify: () => void) {
  window.addEventListener("popstate", notify);
  window.addEventListener(HISTORY_SELECTION_CHANGE, notify);
  return () => {
    window.removeEventListener("popstate", notify);
    window.removeEventListener(HISTORY_SELECTION_CHANGE, notify);
  };
}

function bookmarkedDaySnapshot() {
  const day = new URLSearchParams(window.location.search).get("day");
  return day && DATE_KEY_PATTERN.test(day) ? day : null;
}

function bookmarkedMonthSnapshot() {
  const month = new URLSearchParams(window.location.search).get("month");
  return month && MONTH_KEY_PATTERN.test(month) ? month : null;
}

/**
 * History shows one month at a time. The month picker jumps between months;
 * the day strip only includes days with recorded sessions.
 *
 * The month and the day live in the address bar and nowhere else, so reloading,
 * returning from an edit, or the loader delivering another page all land on the
 * same view instead of on a stale local selection.
 */
export function DashboardWorkoutsView({
  workoutMonths,
  recordedMonthKeys,
  displayWeightUnit,
  userId,
  asOfDate,
  isLoading = false,
  isLoadingMore = false,
  hasMore = false,
  error = null,
  onLoadMore,
  onRetry,
}: DashboardWorkoutsViewProps) {
  const pendingDeletedIds = usePendingDeletedWorkoutIds();
  const visibleMonths = useMemo(() => {
    if (pendingDeletedIds.size === 0) return workoutMonths;
    return workoutMonths
      .map((month) => ({
        ...month,
        entries: month.entries.filter((entry) => !pendingDeletedIds.has(entry.id)),
      }))
      .filter((month) => month.entries.length > 0);
  }, [workoutMonths, pendingDeletedIds]);
  const history = useMemo(() => indexLoadedHistory(visibleMonths), [visibleMonths]);
  const recordedMonths = useMemo(
    () => recordedMonthKeys ? new Set(recordedMonthKeys) : history.byMonth,
    [recordedMonthKeys, history.byMonth],
  );
  const bookmarkedDay = useSyncExternalStore(
    subscribeToHistorySelection,
    bookmarkedDaySnapshot,
    () => null,
  );
  const bookmarkedMonth = useSyncExternalStore(
    subscribeToHistorySelection,
    bookmarkedMonthSnapshot,
    () => null,
  );

  const now = new Date();
  // Forward travel stops at the month the person is living in; there is no
  // history in front of today.
  const latestMonth =
    (asOfDate ? monthKeyOf(asOfDate) : null) ??
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  // An explicit month wins, a bookmarked day names its own month, and a first
  // visit opens on the newest month there is anything in.
  const selectedMonth =
    bookmarkedMonth ??
    (bookmarkedDay ? monthKeyOf(bookmarkedDay) : null) ??
    history.newestMonth ??
    latestMonth;
  const [pickerYear, setPickerYear] = useState<string | null>(null);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const monthTrigger = useRef<HTMLButtonElement>(null);

  // Older months live on later server pages, so a month is only finished when
  // the loader has nothing left or has already reached past it. Anything less
  // and its totals would be a fraction presented as a fact.
  const monthComplete =
    !hasMore || (history.oldestMonth !== null && history.oldestMonth < selectedMonth);
  const requestedPage = useRef<string | null>(null);

  useEffect(() => {
    if (error) {
      requestedPage.current = null;
      return;
    }
    if (monthComplete || isLoading || isLoadingMore || !onLoadMore) {
      return;
    }

    // One request per month per page of loaded history: a loader that keeps
    // reporting more while returning nothing cannot turn into a fetch loop.
    const request = `${selectedMonth}:${history.loadedWorkouts}`;

    if (requestedPage.current === request) {
      return;
    }

    requestedPage.current = request;
    onLoadMore();
  }, [
    error,
    history.loadedWorkouts,
    isLoading,
    isLoadingMore,
    monthComplete,
    onLoadMore,
    selectedMonth,
  ]);

  if (error) {
    return (
      <section className={historyStyles.errorPanel}>
        <p className={historyStyles.errorMessage}>{error}</p>
        {onRetry ? (
          <button
            type="button"
            className={historyStyles.errorRetry}
            onClick={onRetry}
          >
            Retry
          </button>
        ) : null}
      </section>
    );
  }

  if (isLoading) {
    return <HistorySkeleton />;
  }

  const monthDays = history.byMonth.get(selectedMonth) ?? NO_DAYS;
  // Derived, not stored: a month opens on its newest session, and a bookmarked
  // day that was since deleted falls back to it instead of showing nothing.
  const selectedDay =
    monthDays.find((day) => day.date === bookmarkedDay) ?? monthDays.at(-1) ?? null;

  const isLoadingRemainingDays = !monthComplete && monthDays.length > 0;

  let emptyMessage: string | null = null;

  if (monthDays.length === 0) {
    if (!monthComplete) {
      emptyMessage = `Loading ${monthKeyLabel(selectedMonth)}.`;
    } else if (history.loadedWorkouts === 0) {
      emptyMessage = "No workouts logged yet.";
    } else {
      emptyMessage = "Nothing logged this month.";
    }
  }

  const earliestMonth = recordedMonthKeys?.[0] ?? (hasMore ? null : history.oldestMonth);
  const selectedYear = selectedMonth.slice(0, 4);
  const years: string[] = [];
  for (const key of recordedMonths.keys()) {
    if (key > latestMonth) break;
    const year = key.slice(0, 4);
    if (years.at(-1) !== year) years.push(year);
  }
  const openingYear = years.includes(selectedYear) ? selectedYear : years.at(-1);
  const displayedYear = pickerYear ?? openingYear;
  const yearIndex = displayedYear ? years.indexOf(displayedYear) : -1;
  const previousYear = yearIndex > 0 ? years[yearIndex - 1] : undefined;
  const nextYear = yearIndex >= 0 ? years[yearIndex + 1] : undefined;

  function closeMonthPicker() {
    setMonthPickerOpen(false);
    requestAnimationFrame(() => monthTrigger.current?.focus({ preventScroll: true }));
  }

  function select(monthKey: string, day: string | null) {
    // `replaceState` keeps the month and day recoverable on reload or on
    // returning from a session without turning a walk through the year into a
    // stack of entries to back out of.
    const url = new URL(window.location.href);
    url.searchParams.set("month", monthKey);

    if (day) {
      url.searchParams.set("day", day);
    } else {
      url.searchParams.delete("day");
    }

    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new Event(HISTORY_SELECTION_CHANGE));
  }

  return (
    <div className={historyStyles.root} aria-busy={isLoadingRemainingDays}>
      <header className={historyStyles.header}>
        <h2 className={historyStyles.monthTitle}>
          {openingYear ? (
            <button
              ref={monthTrigger}
              type="button"
              className={historyStyles.monthTrigger}
              aria-label={`Choose month: ${monthKeyLabel(selectedMonth)}`}
              aria-haspopup="dialog"
              aria-expanded={monthPickerOpen}
              onClick={() => {
                setPickerYear(openingYear);
                setMonthPickerOpen(true);
              }}
            >
              {monthKeyLabel(selectedMonth)}
              <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-[var(--muted)]" />
            </button>
          ) : (
            <span className="inline-flex min-h-11 items-center">{monthKeyLabel(selectedMonth)}</span>
          )}
        </h2>
        {isLoadingRemainingDays ? (
          <span role="status" aria-label="Loading older workouts" className="size-4 animate-spin rounded-full border-2 border-[var(--muted)] border-t-transparent motion-reduce:animate-none" />
        ) : null}
      </header>

      <LegacyDialog
        open={monthPickerOpen}
        onOpenChange={(open) => { if (!open) closeMonthPicker(); }}
        title="Choose month"
        overlayClassName={historyStyles.monthSheetOverlay}
        contentClassName={historyStyles.monthSheet}
      >
        <div className="grid min-h-11 grid-cols-3 items-center justify-items-center">
          {previousYear ? (
            <button type="button" className={`${historyStyles.monthYearAction} col-start-1 row-start-1`}
              onClick={() => setPickerYear(previousYear)}>{previousYear}</button>
          ) : null}
          <span className="col-start-2 row-start-1 text-lg font-medium tabular-nums" aria-live="polite">{displayedYear}</span>
          {nextYear ? (
            <button type="button" className={`${historyStyles.monthYearAction} col-start-3 row-start-1`}
              onClick={() => setPickerYear(nextYear)}>{nextYear}</button>
          ) : null}
        </div>
        {displayedYear ? (
          <div className="grid grid-cols-3 gap-2">
            {MONTH_LABELS.map((label, index) => {
              const key = `${displayedYear}-${String(index + 1).padStart(2, "0")}`;
              const hasWorkouts = recordedMonths.has(key);
              return (
                <button
                  key={key}
                  type="button"
                  className={historyStyles.monthChoice}
                  aria-label={`${monthKeyLabel(key)}${hasWorkouts ? ", workouts recorded" : ""}`}
                  aria-current={key === selectedMonth ? "date" : undefined}
                  disabled={key > latestMonth || (earliestMonth !== null && key < earliestMonth)}
                  onClick={() => {
                    if (key !== selectedMonth) select(key, null);
                    closeMonthPicker();
                  }}
                >
                  {label}
                  {hasWorkouts ? <span aria-hidden="true" className="absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-current" /> : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </LegacyDialog>

      {monthDays.length > 0 ? (
        <DashboardDayStrip
          days={monthDays}
          selectedDate={selectedDay?.date ?? null}
          onSelect={(date) => select(selectedMonth, date)}
        />
      ) : null}

      {selectedDay ? (
        // Keep the controller mounted while cached day details switch in place.
        <DashboardDaySessions
          day={selectedDay}
          weightUnit={displayWeightUnit}
          userId={userId}
        />
      ) : null}

      {emptyMessage ? (
        <p className={historyStyles.empty}>{emptyMessage}</p>
      ) : null}
    </div>
  );
}
