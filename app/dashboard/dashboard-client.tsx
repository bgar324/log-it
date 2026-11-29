"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { AppNavUser } from "@/app/components/app-nav";
import { useIdentifyPostHogUser } from "@/app/hooks/use-posthog-user";
import { SplitManager } from "./split-manager";
import { VIEW_TITLES, toViewHref } from "./dashboard-client.shared";
import { styles } from "./dashboard.styles";
import type {
  DashboardClientData,
  DashboardView,
  DashboardWorkoutFilters,
} from "./dashboard-types";
import { normalizeDashboardView } from "./data.view-helpers";
import { readWorkoutDetail, seedWorkoutDetails, workoutDetailGeneration } from "./workout-detail-cache";
import { createExerciseInsightRequestContext } from "@/lib/workouts/insight-request";
import { loadWorkoutInsight } from "@/app/workouts/new/workout-insight-cache";
import { DashboardOverviewView } from "./_components/dashboard-overview-view";
import { DashboardProfileView } from "./_components/dashboard-profile-view";
import { DashboardSettingsView } from "./_components/dashboard-settings-view";
import { DashboardShell } from "./_components/dashboard-shell";
import { DashboardViewSkeleton } from "./_components/dashboard-view-skeleton";
import {
  DashboardWorkoutsView,
  emptyWorkoutFilters,
  getFilteredWorkoutMonths,
  getWorkoutCount,
  getWorkoutTypes,
  hasActiveWorkoutFilters,
} from "./_components/dashboard-workouts-view";
import { useDashboardProfileForm } from "./_hooks/use-dashboard-profile-form";
import { useDashboardProgress } from "./_hooks/use-dashboard-progress";
import { useDashboardTodayPlan } from "./_hooks/use-dashboard-today-plan";
import { useWorkspaceDesign } from "@/app/components/workspace-design-context";
import { useWorkspaceNavigation } from "@/app/components/workspace-navigation";
import { WorkspaceViewError, WorkspaceViewSkeleton } from "@/app/components/workspace-view-state";

const WorkspaceDashboardShell = dynamic(() =>
  import("@/app/components/workspace-frame").then((m) => m.WorkspaceDashboardShell),
);
const WorkspaceOverviewView = dynamic(() =>
  import("@/app/workspace/views/workspace-overview-view").then((m) => m.WorkspaceOverviewView),
);
const WorkspaceWorkoutsView = dynamic(() =>
  import("@/app/workspace/views/workspace-workouts-view").then((m) => m.WorkspaceWorkoutsView),
);
const WorkspaceWorkoutFiltersControl = dynamic(() =>
  import("@/app/workspace/views/workspace-workouts-view").then((m) => m.WorkspaceWorkoutFiltersControl),
);
const WorkspaceProgressView = dynamic(() =>
  import("@/app/workspace/views/workspace-progress-view").then((m) => m.WorkspaceProgressView),
);
const WorkspaceProfileView = dynamic(() =>
  import("@/app/workspace/views/workspace-profile-view").then((m) => m.WorkspaceProfileView),
);
const WorkspaceSettingsView = dynamic(() =>
  import("@/app/workspace/views/workspace-settings-view").then((m) => m.WorkspaceSettingsView),
);
const WorkspaceNutritionPanel = dynamic(() =>
  import("@/app/workspace/views/workspace-nutrition-panel").then((m) => m.WorkspaceNutritionPanel),
);
const WorkspaceSplitManager = dynamic(() =>
  import("@/app/workspace/split/workspace-split-manager").then((m) => m.WorkspaceSplitManager),
);
const DashboardNutritionPanel = dynamic(() =>
  import("./_components/dashboard-nutrition-panel").then((m) => m.DashboardNutritionPanel),
);

function LegacyViewError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className={styles.panel}><p className={styles.empty}>{message}</p><button type="button" className={styles.retryButton} onClick={onRetry}>Retry</button></div>;
}

type DashboardClientProps = {
  initialView: DashboardView;
  userId: string;
  benEnabled: boolean;
  data: DashboardClientData;
};

type LoadViewDataOptions = {
  showError?: boolean;
  showLoading?: boolean;
};

type LoadWorkoutHistoryPageOptions = {
  offset: number;
  filters: DashboardWorkoutFilters;
  append: boolean;
};

type DashboardViewData = Partial<DashboardClientData>;

function mergeDashboardViewData(
  data: DashboardClientData,
  viewData: DashboardViewData,
): DashboardClientData {
  return {
    ...data,
    ...viewData,
  };
}

function createInitialLoadedDashboardViews(initialView: DashboardView) {
  return new Set<DashboardView>([initialView, "profile"]);
}

/**
 * Analysis lives only in the dormant workspace design. The owner's interface
 * has no such surface, so that view — including the `exercises` aliases that
 * normalize onto it — resolves to Home instead of an empty panel.
 */
function resolveSupportedView(view: DashboardView, workspaceEnabled: boolean): DashboardView {
  return !workspaceEnabled && view === "progress" ? "dashboard" : view;
}

function workoutFiltersMatch(
  left: DashboardWorkoutFilters,
  right: DashboardWorkoutFilters,
) {
  return (
    left.dateFrom === right.dateFrom &&
    left.dateTo === right.dateTo &&
    left.workoutType === right.workoutType &&
    left.titleQuery === right.titleQuery
  );
}

function mergeWorkoutMonthPages(
  current: DashboardClientData["workoutMonths"],
  incoming: DashboardClientData["workoutMonths"],
) {
  const entriesByMonth = new Map(
    current.map((month) => [month.month, [...month.entries]]),
  );

  for (const month of incoming) {
    const entries = entriesByMonth.get(month.month) ?? [];
    const existingIds = new Set(entries.map((entry) => entry.id));
    entries.push(...month.entries.filter((entry) => !existingIds.has(entry.id)));
    entriesByMonth.set(month.month, entries);
  }

  return Array.from(entriesByMonth, ([month, entries]) => ({ month, entries }));
}

export function DashboardClient({
  initialView,
  data,
  userId,
  benEnabled,
}: DashboardClientProps) {
  const router = useRouter();
  const { requestNavigation } = useWorkspaceNavigation();
  const workspaceEnabled = useWorkspaceDesign();
  const Shell = workspaceEnabled ? WorkspaceDashboardShell : DashboardShell;
  const OverviewView = workspaceEnabled ? WorkspaceOverviewView : DashboardOverviewView;
  const WorkoutsView = workspaceEnabled ? WorkspaceWorkoutsView : DashboardWorkoutsView;
  const NutritionPanel = workspaceEnabled ? WorkspaceNutritionPanel : DashboardNutritionPanel;
  const SplitView = workspaceEnabled ? WorkspaceSplitManager : SplitManager;
  const ProfileView = workspaceEnabled ? WorkspaceProfileView : DashboardProfileView;
  const SettingsView = workspaceEnabled ? WorkspaceSettingsView : DashboardSettingsView;
  const ViewSkeleton = workspaceEnabled ? WorkspaceViewSkeleton : DashboardViewSkeleton;
  const ViewError = workspaceEnabled ? WorkspaceViewError : LegacyViewError;
  const viewClassName = workspaceEnabled ? "space-y-6" : "view-transition-shell";
  const resolvedInitialView = resolveSupportedView(initialView, workspaceEnabled);
  const [activeView, setActiveView] = useState(resolvedInitialView);
  const [splitLibraryOpen, setSplitLibraryOpen] = useState(true);
  if (activeView !== "split" && !splitLibraryOpen) setSplitLibraryOpen(true);
  const [dashboardData, setDashboardData] = useState(() => {
    if (typeof window !== "undefined") {
      seedWorkoutDetails(userId, data.user.preferredWeightUnit, data.initialWorkoutDetails ?? []);
    }
    return data;
  });
  const [loadedViews, setLoadedViews] = useState<ReadonlySet<DashboardView>>(
    () => createInitialLoadedDashboardViews(resolvedInitialView),
  );
  const [loadingViews, setLoadingViews] = useState<ReadonlySet<DashboardView>>(
    () => new Set(),
  );
  const [viewErrors, setViewErrors] = useState<Partial<Record<DashboardView, string>>>({});
  const loadedViewsRef = useRef<Set<DashboardView>>(
    createInitialLoadedDashboardViews(resolvedInitialView),
  );
  const inFlightViewsRef = useRef<Set<DashboardView>>(new Set());
  const viewGenerationRef = useRef(0);
  const workoutHistoryRequestRef = useRef(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [workoutFilters, setWorkoutFilters] = useState(emptyWorkoutFilters);
  const [appliedWorkoutFilters, setAppliedWorkoutFilters] =
    useState(emptyWorkoutFilters);
  const [workoutHistoryLoading, setWorkoutHistoryLoading] = useState(false);
  const profileFormState = useDashboardProfileForm(dashboardData.user, () => {
    router.refresh();
  });

  useIdentifyPostHogUser({
    id: userId,
    email: profileFormState.profile.email,
    username: profileFormState.profile.username,
    firstName: profileFormState.profile.firstName,
    lastName: profileFormState.profile.lastName,
  });
  const progressState = useDashboardProgress(dashboardData.exercises);
  const todayPlan = useDashboardTodayPlan(dashboardData.overview.todayPlan);
  const activeViewError = viewErrors[activeView] ?? null;
  const activeViewIsLoading = loadingViews.has(activeView) ||
    (!loadedViews.has(activeView) && activeView !== "profile" && activeView !== "settings" && !activeViewError);
  const navUser = useMemo<AppNavUser>(() => {
    const firstName = (profileFormState.profile.firstName ?? "").trim();
    const lastName = (profileFormState.profile.lastName ?? "").trim();
    const fullName = `${firstName} ${lastName}`.trim();
    const updatedAt = profileFormState.profile.profileImageUpdatedAt;

    return {
      displayName: fullName || firstName || profileFormState.profile.username,
      username: profileFormState.profile.username,
      avatarUrl: updatedAt
        ? `/api/profile/avatar?v=${encodeURIComponent(updatedAt)}`
        : null,
    };
  }, [
    profileFormState.profile.firstName,
    profileFormState.profile.lastName,
    profileFormState.profile.profileImageUpdatedAt,
    profileFormState.profile.username,
  ]);
  const greetingName =
    (profileFormState.profile.firstName ?? "").trim() || profileFormState.profile.username;
  const displayWeightUnit = profileFormState.profile.preferredWeightUnit;
  const workoutTypes = useMemo(
    () =>
      dashboardData.workoutHistory.workoutTypes.length > 0
        ? dashboardData.workoutHistory.workoutTypes
        : getWorkoutTypes(dashboardData.workoutMonths),
    [dashboardData.workoutHistory.workoutTypes, dashboardData.workoutMonths],
  );
  const filteredWorkoutMonths = useMemo(
    () => getFilteredWorkoutMonths(dashboardData.workoutMonths, workoutFilters),
    [dashboardData.workoutMonths, workoutFilters],
  );
  const filtersAreApplied = workoutFiltersMatch(
    workoutFilters,
    appliedWorkoutFilters,
  );
  const filteredWorkoutCount = filtersAreApplied
    ? dashboardData.workoutHistory.totalCount
    : getWorkoutCount(filteredWorkoutMonths);
  const hasWorkoutFilters = hasActiveWorkoutFilters(workoutFilters);
  const remainingWorkoutCount = Math.max(
    0,
    dashboardData.workoutHistory.totalCount -
      dashboardData.workoutHistory.nextOffset,
  );

  useEffect(() => {
    // Server refreshes are authoritative. Keeping this cache instance-local and
    // resetting it here prevents one account or old unit conversion from being
    // merged into another account's dashboard payload.
    viewGenerationRef.current += 1;
    inFlightViewsRef.current.clear();
    seedWorkoutDetails(userId, data.user.preferredWeightUnit, data.initialWorkoutDetails ?? []);
    loadedViewsRef.current = createInitialLoadedDashboardViews(resolvedInitialView);
    workoutHistoryRequestRef.current += 1;
    setDashboardData(data);
    setLoadedViews(createInitialLoadedDashboardViews(resolvedInitialView));
    setLoadingViews(new Set());
    setViewErrors({});
    setAppliedWorkoutFilters(emptyWorkoutFilters);
    setWorkoutHistoryLoading(false);
  }, [data, resolvedInitialView, userId]);

  useEffect(() => () => {
    viewGenerationRef.current += 1;
    inFlightViewsRef.current.clear();
    workoutHistoryRequestRef.current += 1;
  }, []);

  const loadViewData = useCallback(async (
    view: DashboardView,
    options: LoadViewDataOptions = {},
  ) => {
    // Profile and settings render from state the shell already has.
    if (
      view === "profile" ||
      view === "settings" ||
      inFlightViewsRef.current.has(view) ||
      loadedViewsRef.current.has(view)
    ) {
      return;
    }
    const generation = viewGenerationRef.current;
    const detailGeneration = workoutDetailGeneration();

    const hasCachedData = loadedViewsRef.current.has(view);
    const showLoading = options.showLoading ?? !hasCachedData;
    const showError = options.showError ?? !hasCachedData;

    inFlightViewsRef.current.add(view);

    if (showLoading) {
      setLoadingViews((current) => {
        const next = new Set(current);
        next.add(view);
        return next;
      });
    }

    if (showError) {
      setViewErrors((current) => {
        const next = { ...current };
        delete next[view];
        return next;
      });
    }

    try {
      const response = await fetch(`/api/dashboard/view-data?view=${view}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as
        | { data?: Partial<DashboardClientData> }
        | { error?: string };

      if (!response.ok || !payload || !("data" in payload) || !payload.data) {
        throw new Error(
          payload && "error" in payload ? payload.error : "Unable to load dashboard view.",
        );
      }

      if (generation !== viewGenerationRef.current) return;
      seedWorkoutDetails(userId, displayWeightUnit, payload.data.initialWorkoutDetails ?? [], detailGeneration);
      setDashboardData((current) => mergeDashboardViewData(current, payload.data ?? {}));
      loadedViewsRef.current.add(view);
      setLoadedViews((current) => {
        const next = new Set(current);
        next.add(view);
        return next;
      });
      setViewErrors((current) => {
        const next = { ...current };
        delete next[view];
        return next;
      });
    } catch (error) {
      if (generation !== viewGenerationRef.current) return;
      if (showError) {
        setViewErrors((current) => ({
          ...current,
          [view]: error instanceof Error ? error.message : "Unable to load dashboard view.",
        }));
      }
    } finally {
      if (generation !== viewGenerationRef.current) return;
      inFlightViewsRef.current.delete(view);
      setLoadingViews((current) => {
        const next = new Set(current);
        next.delete(view);
        return next;
      });
    }
  }, [displayWeightUnit, userId]);

  const loadWorkoutHistoryPage = useCallback(
    async (options: LoadWorkoutHistoryPageOptions) => {
      const requestId = workoutHistoryRequestRef.current + 1;
      workoutHistoryRequestRef.current = requestId;
      const detailGeneration = workoutDetailGeneration();
      setWorkoutHistoryLoading(true);
      setViewErrors((current) => {
        const next = { ...current };
        delete next.workouts;
        return next;
      });

      const searchParams = new URLSearchParams({
        view: "workouts",
        offset: String(options.offset),
      });
      for (const [key, value] of Object.entries(options.filters)) {
        if (value) {
          searchParams.set(key, value);
        }
      }

      try {
        const response = await fetch(`/api/dashboard/view-data?${searchParams}`, {
          cache: "no-store",
        });
        const payload = (await response.json()) as
          | { data?: Partial<DashboardClientData> }
          | { error?: string };
        const pageMonths =
          payload && "data" in payload ? payload.data?.workoutMonths : undefined;
        const pageHistory =
          payload && "data" in payload ? payload.data?.workoutHistory : undefined;

        if (!response.ok || !pageMonths || !pageHistory) {
          throw new Error(
            payload && "error" in payload
              ? payload.error
              : "Unable to load workout history.",
          );
        }

        if (requestId !== workoutHistoryRequestRef.current) {
          return;
        }
        if (payload && "data" in payload) {
          seedWorkoutDetails(userId, displayWeightUnit, payload.data?.initialWorkoutDetails ?? [], detailGeneration);
        }

        setDashboardData((current) => ({
          ...current,
          workoutMonths: options.append
            ? mergeWorkoutMonthPages(current.workoutMonths, pageMonths)
            : pageMonths,
          workoutHistory: options.append
            ? { ...pageHistory, recordedMonthKeys: current.workoutHistory.recordedMonthKeys }
            : pageHistory,
        }));
        setAppliedWorkoutFilters(options.filters);
        loadedViewsRef.current.add("workouts");
        setLoadedViews((current) => {
          const next = new Set(current);
          next.add("workouts");
          return next;
        });
      } catch (error) {
        if (requestId === workoutHistoryRequestRef.current) {
          setViewErrors((current) => ({
            ...current,
            workouts:
              error instanceof Error
                ? error.message
                : "Unable to load workout history.",
          }));
        }
      } finally {
        if (requestId === workoutHistoryRequestRef.current) {
          setWorkoutHistoryLoading(false);
        }
      }
    },
    [displayWeightUnit, userId],
  );

  useEffect(() => {
    const hasCachedData = loadedViewsRef.current.has(activeView);

    void loadViewData(activeView, {
      showError: !hasCachedData,
      showLoading: !hasCachedData,
    });
  }, [activeView, loadViewData]);

  useEffect(() => {
    if (workspaceEnabled || activeView !== "dashboard" || !loadedViews.has("dashboard")) {
      return;
    }
    let cancelled = false;
    const warmPrimaryViews = () => {
      const history = loadViewData("workouts", { showLoading: false, showError: true });
      void loadViewData("split", { showLoading: false, showError: true });
      // Only completed workouts need History's saved exercise names/order.
      // New plans can warm immediately, even while other views are pending.
      const warmPredictions = () => {
        if (cancelled) return;
        const { loggedWorkoutId, todaySession, asOfDate } = dashboardData.overview;
        const detail = loggedWorkoutId ? readWorkoutDetail(userId, displayWeightUnit, loggedWorkoutId) : null;
        const exercises = loggedWorkoutId
          ? detail?.status === "ready" ? detail.detail.exercises : []
          : todaySession;
        for (const [index, exercise] of exercises.slice(0, 2).entries()) {
          const context = createExerciseInsightRequestContext(exercise.name, asOfDate, index + 1, loggedWorkoutId);
          if (context) void loadWorkoutInsight(userId, displayWeightUnit, context).catch(() => {});
        }
      };
      if (dashboardData.overview.loggedWorkoutId) void history.then(warmPredictions);
      else warmPredictions();
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(warmPrimaryViews);
      return () => { cancelled = true; window.cancelIdleCallback(id); };
    }
    const id = window.setTimeout(warmPrimaryViews, 0);
    return () => { cancelled = true; window.clearTimeout(id); };
  }, [activeView, dashboardData.overview, displayWeightUnit, loadedViews, loadViewData, userId, workspaceEnabled]);

  useEffect(() => {
    if (
      !loadedViews.has("workouts") ||
      workoutFiltersMatch(workoutFilters, appliedWorkoutFilters)
    ) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      void loadWorkoutHistoryPage({
        offset: 0,
        filters: workoutFilters,
        append: false,
      });
    }, 250);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [
    appliedWorkoutFilters,
    loadedViews,
    loadWorkoutHistoryPage,
    workoutFilters,
  ]);

  useEffect(() => {
    function handlePopState() {
      const requested = normalizeDashboardView(
        new URL(window.location.href).searchParams.get("view") ?? undefined,
      );
      const view = resolveSupportedView(requested, workspaceEnabled);
      // Browser traversal onto a view this design does not have lands on Home,
      // and the address bar is corrected so a reload agrees with the screen.
      if ((workspaceEnabled && benEnabled && view === "nutrition") || view !== requested) {
        setActiveView("dashboard");
        router.replace("/dashboard");
        return;
      }

      setActiveView(view);
    }

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [loadViewData, workspaceEnabled, benEnabled, router]);

  useEffect(() => {
    if (workspaceEnabled) return;
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => { window.history.scrollRestoration = previous; };
  }, [workspaceEnabled]);

  useLayoutEffect(() => {
    if (!workspaceEnabled) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [activeView, workspaceEnabled]);

  function navigateToView(requestedView: DashboardView) {
    const view = resolveSupportedView(requestedView, workspaceEnabled);
    if (workspaceEnabled && benEnabled && view === "nutrition") {
      setActiveView("dashboard");
      router.push("/dashboard");
      return;
    }
    if (view === activeView) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      return;
    }

    requestNavigation(() => {
      startTransition(() => {
        window.history.pushState(null, "", toViewHref(view));
        setActiveView(view);
      });
    });
  }

  function handleNutritionChange(nutrition: DashboardClientData["nutrition"]) {
    setDashboardData((current) => {
      const nextData = {
        ...current,
        nutrition,
      };
      return nextData;
    });
  }

  return (
    <Shell
      activeView={activeView}
      title={VIEW_TITLES[activeView]}
      user={navUser}
      benEnabled={benEnabled}
      sidebarCollapsed={sidebarCollapsed}
      onToggleSidebar={() => setSidebarCollapsed((collapsed) => !collapsed)}
      onNavigate={navigateToView}
      renderHeaderAccessory={() =>
        workspaceEnabled && activeView === "workouts" ? (
          <WorkspaceWorkoutFiltersControl
            filters={workoutFilters}
            workoutTypes={workoutTypes}
            filteredCount={filteredWorkoutCount}
            hasFilters={hasWorkoutFilters}
            onChange={setWorkoutFilters}
            onClear={() => setWorkoutFilters(emptyWorkoutFilters)}
          />
        ) : null
      }
    >
      {activeView === "dashboard" ? (
        <div key="dashboard" className={viewClassName} aria-busy={!workspaceEnabled && activeViewIsLoading && !loadedViews.has("dashboard")}>
          {!workspaceEnabled && activeViewIsLoading && !loadedViews.has("dashboard") ? <span role="status" className="sr-only">Loading home…</span> : null}
          {activeViewError ? (
            <ViewError message={activeViewError} onRetry={() => void loadViewData("dashboard", { showError: true, showLoading: true })} />
          ) : activeViewIsLoading && !loadedViews.has("dashboard") ? (
            <ViewSkeleton kind="dashboard" />
          ) : (
            <OverviewView
              overview={dashboardData.overview}
              workouts={dashboardData.workouts}
              todayPlan={todayPlan}
              greetingName={greetingName}
              weightUnit={displayWeightUnit}
              userId={userId}
              onNavigateToView={navigateToView}
            />
          )}
        </div>
      ) : null}

      {activeView === "workouts" ? (
        <div key="workouts" className={viewClassName} aria-busy={!workspaceEnabled && activeViewIsLoading && !loadedViews.has("workouts")}>
          {!workspaceEnabled && activeViewIsLoading && !loadedViews.has("workouts") ? <span role="status" className="sr-only">Loading history…</span> : null}
          <WorkoutsView
            workoutMonths={dashboardData.workoutMonths}
            recordedMonthKeys={dashboardData.workoutHistory.recordedMonthKeys}
            asOfDate={dashboardData.overview.asOfDate}
            lifetime={dashboardData.workoutHistory.lifetime}
            displayWeightUnit={displayWeightUnit}
            userId={userId}
            filters={workoutFilters}
            isLoading={activeViewIsLoading && !loadedViews.has("workouts")}
            isLoadingMore={workoutHistoryLoading}
            hasMore={dashboardData.workoutHistory.hasMore}
            remainingCount={remainingWorkoutCount}
            error={activeViewError}
            onLoadMore={() =>
              void loadWorkoutHistoryPage({
                offset: dashboardData.workoutHistory.nextOffset,
                filters: appliedWorkoutFilters,
                append: true,
              })
            }
            onRetry={() =>
              void loadWorkoutHistoryPage({
                offset: 0,
                filters: workoutFilters,
                append: false,
              })
            }
          />
        </div>
      ) : null}

      {workspaceEnabled && activeView === "progress" ? (
        <div key="progress" className={viewClassName}>
          <WorkspaceProgressView
            progress={dashboardData.progress}
            exercises={dashboardData.exercises}
            weightUnit={displayWeightUnit}
            state={progressState}
            isLoading={activeViewIsLoading && !loadedViews.has("progress")}
            error={activeViewError}
            onRetry={() => void loadViewData("progress", { showError: true, showLoading: true })}
          />
        </div>
      ) : null}

      {activeView === "nutrition" ? (
        <div key="nutrition" className={viewClassName} aria-busy={!workspaceEnabled && activeViewIsLoading && !loadedViews.has("nutrition")}>
          {!workspaceEnabled && activeViewIsLoading && !loadedViews.has("nutrition") ? <span role="status" className="sr-only">Loading nutrition…</span> : null}
          {activeViewError ? (
            <ViewError message={activeViewError} onRetry={() => void loadViewData("nutrition", { showError: true, showLoading: true })} />
          ) : activeViewIsLoading && !loadedViews.has("nutrition") ? (
            <ViewSkeleton kind="nutrition" />
          ) : (
            <NutritionPanel
              nutrition={dashboardData.nutrition}
              weightUnit={displayWeightUnit}
              onNutritionChange={handleNutritionChange}
            />
          )}
        </div>
      ) : null}

      {activeView === "split" ? (
        <div key="split" className={viewClassName} aria-busy={!workspaceEnabled && activeViewIsLoading && !loadedViews.has("split")}>
          {!workspaceEnabled && activeViewIsLoading && !loadedViews.has("split") ? <span role="status" className="sr-only">Loading splits…</span> : null}
          <section className={workspaceEnabled ? "min-w-0" : styles.plainSection}>
            {activeViewError ? (
              <ViewError message={activeViewError} onRetry={() => void loadViewData("split", { showError: true, showLoading: true })} />
            ) : activeViewIsLoading && !loadedViews.has("split") ? (
              <ViewSkeleton kind="split" />
            ) : (
              <SplitView
                initialSplit={dashboardData.split}
                initialSplits={dashboardData.splits}
                libraryOpen={splitLibraryOpen}
                onLibraryOpenChange={setSplitLibraryOpen}
              />
            )}
          </section>
        </div>
      ) : null}

      {activeView === "profile" ? (
        <div key="profile" className={viewClassName}>
          <ProfileView state={profileFormState} />
        </div>
      ) : null}

      {activeView === "settings" ? (
        <div key="settings" className={viewClassName}>
          <SettingsView state={profileFormState} />
        </div>
      ) : null}
    </Shell>
  );
}
