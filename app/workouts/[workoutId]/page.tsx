import { redirect } from "next/navigation";
import {
  resolveWorkoutReturn,
  type WorkoutReturnSearchParams,
} from "@/app/workouts/workout-return";

type WorkoutPageParams = Promise<{ workoutId: string }>;

export default async function WorkoutDetailPage({
  params,
  searchParams,
}: {
  params: WorkoutPageParams;
  searchParams?: Promise<WorkoutReturnSearchParams>;
}) {
  const { workoutId } = await params;
  const workoutReturn = resolveWorkoutReturn(await searchParams);
  redirect(`/workouts/${encodeURIComponent(workoutId)}/edit${workoutReturn.query}`);
}
