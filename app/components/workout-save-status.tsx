"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { isWorkoutSaveEditor, retryWorkoutSave, useWorkoutSave } from "@/app/workouts/new/workout-save";
import { actionOutline } from "./action.styles";
import { trainingPanel } from "./training-surface.styles";
import { useWorkspaceNavigation } from "./workspace-navigation";

export function WorkoutSaveStatus({ account }: { account: string }) {
  const save = useWorkoutSave(account);
  const pathname = usePathname();
  const router = useRouter();
  const { requestNavigation } = useWorkspaceNavigation();
  if (!save || (save.status === "failed" && isWorkoutSaveEditor(save, pathname))) return null;

  return <section aria-label="Workout save" className={`${trainingPanel} mx-auto my-3 w-[calc(100%_-_2rem)] max-w-[32rem] px-4 py-3`}>
    {save.status === "saving" ? <p role="status" className="m-0 text-sm text-[var(--muted)]">Saving workout…</p> : <>
      <p role="alert" className="m-0 text-sm">{save.message}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={actionOutline} onClick={() => retryWorkoutSave(account, router.refresh)}>Try again</button>
        <Link href={save.request.editorHref} className={actionOutline} onNavigate={event => {
          event.preventDefault();
          requestNavigation(() => router.push(save.request.editorHref));
        }}>Review workout</Link>
      </div>
    </>}
  </section>;
}
