"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { retryWorkoutSave, rollOverWorkout, useWorkoutSave } from "@/app/workouts/new/workout-save";
import { usePacificDay } from "@/app/hooks/use-pacific-day";

export function WorkoutSaveStatus({ account }: { account: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const today = usePacificDay();
  const save = useWorkoutSave(account);
  const rollover = useWorkoutSave(account, true);

  useEffect(() => {
    rollOverWorkout(account, today, router.refresh);
  }, [account, today, router, pathname]);

  // Silently retry interrupted saves or rollovers when returning online.
  useEffect(() => {
    function handleOnline() {
      if (save?.status === "failed") retryWorkoutSave(account, router.refresh);
      if (rollover?.status === "failed") retryWorkoutSave(account, router.refresh, true);
    }
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [account, router, save?.status, rollover?.status]);

  return null;
}
