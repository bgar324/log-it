import { unstable_cache } from "next/cache";
import { notFound } from "next/navigation";
import { WorkoutLogger } from "@/app/workouts/new/workout-logger";
import type { WorkoutLoggerInitialData } from "@/app/workouts/new/workout-logger.utils";
import { requireSessionUser } from "@/lib/auth";
import { getNutritionDataTag, getWorkoutDataTag } from "@/lib/cache-tags";
import { prisma } from "@/lib/prisma";
import { isBenFeatureEnabled } from "@/lib/posthog-feature-flags";
import { resolveBodyWeightLbForDate } from "@/lib/body-weight";
import {
  convertStoredWeightToDisplay,
  formatWeightInputValueFromPounds,
  toWeightNumber,
} from "@/lib/weight-unit";
import { getUserWorkoutSplit } from "@/lib/workout-splits/service";
import { REST_DAY_WORKOUT_TYPE } from "@/lib/workout-splits/shared";
import { formatDatabaseDateValue, normalizeWorkoutTypeSlug } from "@/lib/workout-utils";
import {
  resolveWorkoutReturn,
  type WorkoutReturnSearchParams,
} from "@/app/workouts/workout-return";

type EditWorkoutPageParams = Promise<{ workoutId: string }>;

function createWorkoutTypeOptions(
  split: Awaited<ReturnType<typeof getUserWorkoutSplit>>,
  currentWorkoutType: string | null,
) {
  const options = new Map<string, string>();
  const current = currentWorkoutType?.trim();

  if (current) {
    options.set(normalizeWorkoutTypeSlug(current), current);
  }

  for (const day of split.days) {
    const type = day.workoutType.trim();
    const slug = normalizeWorkoutTypeSlug(type);

    if (!type || slug === normalizeWorkoutTypeSlug(REST_DAY_WORKOUT_TYPE)) {
      continue;
    }

    options.set(slug, type);
  }

  return Array.from(options.values());
}

function loadCachedWorkoutEditData(userId: string, workoutId: string) {
  return unstable_cache(
    async () => {
      const workout = await prisma.workoutLog.findFirst({
        where: {
          id: workoutId,
          userId,
        },
        select: {
          id: true,
          updatedAt: true,
          title: true,
          workoutType: true,
          performedAt: true,
          exercises: {
            orderBy: {
              order: "asc",
            },
            select: {
              name: true,
              sets: {
                orderBy: {
                  order: "asc",
                },
                select: {
                  reps: true,
                  weightLb: true,
                  durationSeconds: true,
                },
              },
            },
          },
        },
      });

      if (!workout) {
        return null;
      }

      const bodyWeightLb = await resolveBodyWeightLbForDate(
        prisma,
        userId,
        workout.performedAt,
      );

      return {
        id: workout.id,
        updatedAt: workout.updatedAt.toISOString(),
        title: workout.title,
        workoutType: workout.workoutType,
        performedAt: formatDatabaseDateValue(workout.performedAt),
        bodyWeightLb: toWeightNumber(bodyWeightLb),
        exercises: workout.exercises.map((exercise) => ({
          name: exercise.name,
          sets: exercise.sets.map((setItem) => ({
            reps: setItem.reps,
            weightLb: toWeightNumber(setItem.weightLb),
            durationSeconds: setItem.durationSeconds,
          })),
        })),
      };
    },
    ["workout-edit-data", userId, workoutId],
    {
      revalidate: 60,
      tags: [getWorkoutDataTag(userId), getNutritionDataTag(userId)],
    },
  )();
}

export default async function EditWorkoutPage({
  params,
  searchParams,
}: {
  params: EditWorkoutPageParams;
  searchParams?: Promise<WorkoutReturnSearchParams>;
}) {
  const { workoutId } = await params;
  // Return directly to the caller (Home or History) without an intermediate detail screen.
  const workoutReturn = resolveWorkoutReturn(await searchParams);
  const user = await requireSessionUser();

  const [workout, split, benEnabled] = await Promise.all([
    loadCachedWorkoutEditData(user.id, workoutId),
    getUserWorkoutSplit(user.id),
    isBenFeatureEnabled(user),
  ]);

  if (!workout) {
    notFound();
  }

  const bodyWeightDisplay = convertStoredWeightToDisplay(
    workout.bodyWeightLb,
    user.preferredWeightUnit,
  );

  const initialData: WorkoutLoggerInitialData = {
    title: workout.title,
    workoutType: workout.workoutType ?? "",
    performedAt: workout.performedAt,
    exercises: workout.exercises.map((exercise) => ({
      name: exercise.name,
      sets: exercise.sets.map((setItem) => ({
        reps: `${setItem.reps}`,
        weightLb: formatWeightInputValueFromPounds(
          setItem.weightLb,
          user.preferredWeightUnit,
        ),
        usesBodyweight: setItem.weightLb === null,
        durationSeconds: setItem.durationSeconds ? `${setItem.durationSeconds}` : "",
        done: true,
      })),
    })),
  };
  return (
    <WorkoutLogger
      key={`${user.id}:${workout.id}`}
      revision={workout.updatedAt}
      mode="edit"
      workoutId={workout.id}
      initialData={initialData}
      workoutTypeOptions={createWorkoutTypeOptions(split, workout.workoutType)}
      weightUnit={user.preferredWeightUnit}
      bodyWeightDisplay={bodyWeightDisplay}
      analyticsUser={user}
      benEnabled={benEnabled}
      returnHref={workoutReturn.href}
    />
  );
}
