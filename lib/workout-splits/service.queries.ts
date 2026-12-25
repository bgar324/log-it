import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { isPrismaSchemaMismatchError } from "../schema-compat";
import type { StoredWorkoutSplit } from "./service.shared";
import type { SplitWeekdayValue } from "./shared";

// One round trip for the whole tree. Filter the parent and day before
// aggregating, so the logger only reads the requested day's exercises.
async function readSplits(userId: string, activeOnly: boolean, weekday?: SplitWeekdayValue) {
  try {
    return await prisma.$queryRaw<StoredWorkoutSplit[]>`
      SELECT s.id, s.name, s."isActive", ARRAY(
        SELECT json_build_object(
          'id', d.id, 'weekday', d.weekday, 'workoutType', d."workoutType",
          'exercises', ARRAY(
            SELECT json_build_object(
              'id', e.id, 'order', e."order", 'exerciseDisplayName', e."exerciseDisplayName",
              'exerciseSlug', e."exerciseSlug", 'sets', e.sets
            )
            FROM "WorkoutSplitExercise" e WHERE e."splitDayId" = d.id ORDER BY e."order"
          )
        )
        FROM "WorkoutSplitDay" d WHERE d."splitId" = s.id
        ${weekday ? Prisma.sql`AND d.weekday = ${weekday}::"SplitWeekday"` : Prisma.empty}
        ORDER BY d.weekday
      ) AS days
      FROM "WorkoutSplit" s WHERE s."userId" = ${userId}
      ${activeOnly ? Prisma.sql`AND s."isActive"` : Prisma.empty}
      ORDER BY s."isActive" DESC, s."updatedAt" DESC
      ${activeOnly ? Prisma.sql`LIMIT 1` : Prisma.empty}
    `;
  } catch (error) {
    // Raw SQL reports missing tables/columns through PostgreSQL SQLSTATE.
    if (isPrismaSchemaMismatchError(error) || (
      error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2010" &&
      (error.meta?.code === "42P01" || error.meta?.code === "42703")
    )) return [];
    throw error;
  }
}

export async function findStoredWorkoutSplit(userId: string) {
  return (await readSplits(userId, true))[0] ?? null;
}

export function findStoredWorkoutSplits(userId: string) {
  return readSplits(userId, false);
}

export async function findStoredWorkoutSplitDay(userId: string, weekday: SplitWeekdayValue) {
  return (await readSplits(userId, true, weekday))[0] ?? null;
}
