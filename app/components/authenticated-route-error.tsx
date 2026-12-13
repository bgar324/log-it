"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import posthog from "posthog-js";
import { WorkspaceFrame } from "./workspace-frame";
import { WorkspaceViewError } from "./workspace-view-state";
import { useWorkspaceBenEnabled, useWorkspaceDesign } from "./workspace-design-context";
import { dashboardLoadError } from "@/lib/user-message";
import { normalizeDashboardView } from "@/app/dashboard/data.view-helpers";

export function AuthenticatedRouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const enabled = useWorkspaceDesign();
  const benEnabled = useWorkspaceBenEnabled();
  const pathname = usePathname();
  const search = useSearchParams();
  useEffect(() => { posthog.captureException(error); }, [error]);
  const message = pathname.startsWith("/exercises") ? "Couldn’t load this exercise."
    : pathname.startsWith("/workouts") ? "Couldn’t load this workout."
    : dashboardLoadError(normalizeDashboardView(search.get("view") ?? undefined));
  if (!enabled) return <main className="mx-auto max-w-xl px-5 py-12"><h1 className="mb-4 text-2xl">{message}</h1><button type="button" className="app-filled-action min-h-11 rounded-full px-5" onClick={reset}>Try again</button></main>;
  const activeView = pathname.startsWith("/exercises") ? "progress"
    : pathname.startsWith("/workouts/new") || pathname.endsWith("/edit") ? "dashboard"
    : pathname.startsWith("/workouts") ? "workouts" : normalizeDashboardView(search.get("view") ?? undefined);
  return <WorkspaceFrame activeView={activeView} benEnabled={benEnabled}>
    <WorkspaceViewError message={message} onRetry={reset} />
  </WorkspaceFrame>;
}
