"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isWorkoutSaveEditor, retryWorkoutSave, rollOverWorkout, useWorkoutSave } from "@/app/workouts/new/workout-save";
import { dismissFailedWorkoutDelete, retryWorkoutDelete, useFailedWorkoutDeletes } from "@/app/workouts/workout-delete";
import { actionOutline } from "./action.styles";
import { trainingPanel } from "./training-surface.styles";
import { useWorkspaceNavigation } from "./workspace-navigation";
import { usePacificDay } from "@/app/hooks/use-pacific-day";

export function WorkoutSaveStatus({ account }: { account: string }) {
  const save = useWorkoutSave(account);
  const pathname = usePathname();
  const router = useRouter();
  const today = usePacificDay();
  const rollover = useWorkoutSave(account, true);
  const failedDeletes = useFailedWorkoutDeletes();
  useEffect(() => { rollOverWorkout(account, today, router.refresh); }, [account, today, router, pathname, rollover]);
  const { requestNavigation } = useWorkspaceNavigation();
  const failedRollover = rollover?.status === "failed" ? rollover : null;
  const failedSave = save?.status === "failed" && !isWorkoutSaveEditor(save, pathname) ? save : null;
  if (!failedSave && !failedRollover && failedDeletes.length === 0) return null;

  return <section aria-label="Workout save" className={`${trainingPanel} mx-auto my-3 w-[calc(100%_-_2rem)] max-w-[32rem] px-4 py-3`}>
    {failedDeletes.map((item) => (
      <div key={item.workoutId} className="flex flex-wrap items-center justify-between gap-2">
        <p role="alert" className="m-0 text-sm">{item.message}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={actionOutline} onClick={() => retryWorkoutDelete(item.workoutId, router.refresh)}>Try again</button>
          <button type="button" className={actionOutline} onClick={() => dismissFailedWorkoutDelete(item.workoutId)}>Dismiss</button>
        </div>
      </div>
    ))}
    {failedRollover && <div className="flex flex-wrap items-center justify-between gap-2">
      <p role="alert" className="m-0 text-sm">Couldn't save {failedRollover.request.draft.workoutType || "workout"}.</p>
      <button type="button" className={actionOutline} onClick={() => retryWorkoutSave(account, router.refresh, true)}>Retry</button>
    </div>}
    {failedSave && <>
      <p role="alert" className="m-0 text-sm">{failedSave.message}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={actionOutline} onClick={() => retryWorkoutSave(account, router.refresh)}>Try again</button>
        {pathname !== "/dashboard" && <Link href={failedSave.request.editorHref} className={actionOutline} onNavigate={event => {
          event.preventDefault();
          requestNavigation(() => router.push(failedSave.request.editorHref));
        }}>Review workout</Link>}
      </div>
    </>}
  </section>;
}
