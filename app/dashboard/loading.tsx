"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { DashboardEntrySkeleton } from "../components/dashboard-entry-skeleton";
import { DashboardViewSkeleton } from "./_components/dashboard-view-skeleton";

function DashboardDestinationLoading() {
  const view = useSearchParams().get("view");
  if (view === "split") {
    return <DashboardEntrySkeleton status="Loading splits…">
      <DashboardViewSkeleton kind="split" />
    </DashboardEntrySkeleton>;
  }
  return <DashboardEntrySkeleton status="Loading your dashboard…" />;
}

export default function DashboardLoading() {
  return <Suspense fallback={<DashboardEntrySkeleton status="Loading your dashboard…" />}>
    <DashboardDestinationLoading />
  </Suspense>;
}
