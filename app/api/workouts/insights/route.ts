import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "../../../../lib/auth";
import { prisma } from "../../../../lib/prisma";
import { isWeightUnit } from "../../../../lib/weight-unit";
import { INSIGHT_PREDICTION_SET_COUNT } from "../../../../lib/workouts/insight-request";
import {
  predictExercisePerformance,
  type PredictionSession,
  type PredictionSessionSet,
} from "../../../../lib/workouts/prediction";
import {
  formatDatabaseDateValue,
  normalizeExerciseName,
  toDatabaseDateFromInput,
} from "../../../../lib/workout-utils";

type SessionSetAggregate = PredictionSessionSet & {
  durationSeconds: number | null;
};

type SessionAggregate = Omit<PredictionSession, "sets"> & {
  workoutId: string;
  workoutTitle: string;
  performedAt: Date;
  exerciseOrder: number | null;
  setCount: number;
  totalReps: number;
  bestWeight: number | null;
  bestWeightReps: number | null;
  totalVolume: number;
  sets: SessionSetAggregate[];
};

function toWeightNumber(value: { toNumber: () => number } | number | null) {
  if (value === null) {
    return null;
  }

  if (typeof value === "number") {
    return value;
  }

  return value.toNumber();
}

function roundToTenth(value: number) {
  return Math.round(value * 10) / 10;
}

// The read model is the truth for all-time bests; the windowed scan below only
// sees the most recent 120 exercise logs. Never throws: a missing read model
// falls back to the window rather than failing the comparison.
async function readSummaryBestWeight(userId: string, normalizedName: string) {
  try {
    const summary = await prisma.exerciseSummary.findUnique({
      where: {
        userId_normalizedName: {
          userId,
          normalizedName,
        },
      },
      select: {
        bestWeightLb: true,
      },
    });
    const best = toWeightNumber(summary?.bestWeightLb ?? null);

    return best !== null && best > 0 ? best : null;
  } catch {
    return null;
  }
}

function parsePerformedAtParam(value: string | null) {
  const trimmed = value?.trim() ?? "";

  if (!trimmed || !/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return null;
  }

  const parsed = toDatabaseDateFromInput(trimmed);
  return formatDatabaseDateValue(parsed) === trimmed ? parsed : null;
}

export async function GET(request: NextRequest) {
  const user = await getSessionUser();

  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const exerciseParam = request.nextUrl.searchParams.get("exercise") ?? "";
  const exerciseName = exerciseParam.trim();

  if (!exerciseName) {
    return NextResponse.json(
      { error: "Exercise name is required." },
      { status: 400 },
    );
  }

  const normalizedName = normalizeExerciseName(exerciseName);
  const performedAt = parsePerformedAtParam(
    request.nextUrl.searchParams.get("performedAt"),
  );
  const positionParam = Number.parseInt(
    request.nextUrl.searchParams.get("position")?.trim() ?? "",
    10,
  );
  const position =
    Number.isInteger(positionParam) && positionParam > 0 ? positionParam : null;
  // Editing a workout must never compare it against itself.
  const excludeWorkoutId =
    request.nextUrl.searchParams.get("excludeWorkoutId")?.trim() || null;
  const requestedUnit = request.nextUrl.searchParams.get("unit");
  const weightUnit = isWeightUnit(requestedUnit) ? requestedUnit : user.preferredWeightUnit;

  try {
    const historyPromise = prisma.workoutExercise.findMany({
      where: {
        normalizedName,
        workoutLog: {
          userId: user.id,
          status: "COMPLETED",
          ...(performedAt ? { performedAt: { lt: performedAt } } : {}),
          ...(excludeWorkoutId ? { id: { not: excludeWorkoutId } } : {}),
        },
      },
      orderBy: [
        {
          workoutLog: {
            performedAt: "desc",
          },
        },
        { workoutLog: { id: "desc" } },
        {
          order: "asc",
        },
      ],
      take: 120,
      select: {
        order: true,
        workoutLog: {
          select: {
            id: true,
            title: true,
            performedAt: true,
          },
        },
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
    });
    const [exerciseLogs, summaryBestWeight] = await Promise.all([
      historyPromise,
      readSummaryBestWeight(user.id, normalizedName),
    ]);

    const sessionsByWorkoutId = new Map<string, SessionAggregate>();

    for (const exerciseLog of exerciseLogs) {
      const workoutId = exerciseLog.workoutLog.id;
      const existingSession = sessionsByWorkoutId.get(workoutId);
      const session =
        existingSession ??
        ({
          workoutId,
          workoutTitle: exerciseLog.workoutLog.title,
          performedAt: exerciseLog.workoutLog.performedAt,
          exerciseOrder: exerciseLog.order,
          setCount: 0,
          totalReps: 0,
          bestWeight: null,
          bestWeightReps: null,
          totalVolume: 0,
          sets: [],
        } satisfies SessionAggregate);

      if (
        session.exerciseOrder === null ||
        exerciseLog.order < session.exerciseOrder
      ) {
        session.exerciseOrder = exerciseLog.order;
      }

      for (const set of exerciseLog.sets) {
        session.setCount += 1;
        session.totalReps += set.reps;

        const weight = toWeightNumber(set.weightLb);

        if (weight === null) {
          continue;
        }

        if (session.bestWeight === null || weight > session.bestWeight) {
          session.bestWeight = weight;
          session.bestWeightReps = set.reps;
        } else if (
          weight === session.bestWeight &&
          (session.bestWeightReps === null || set.reps > session.bestWeightReps)
        ) {
          session.bestWeightReps = set.reps;
        }

        session.totalVolume += weight * set.reps;
      }

      session.sets.push(
        ...exerciseLog.sets.map((set, setIndex) => ({
          setIndex: session.sets.length + setIndex + 1,
          reps: set.reps,
          weightLb: toWeightNumber(set.weightLb),
          durationSeconds: set.durationSeconds,
        })),
      );

      sessionsByWorkoutId.set(workoutId, session);
    }

    const sessions = Array.from(sessionsByWorkoutId.values()).sort(
      (a, b) => b.performedAt.getTime() - a.performedAt.getTime(),
    );
    const lastSession = sessions[0] ?? null;

    // Reuse the comparison scan; one point per day, with no prediction or
    // current-workout data mixed into the recorded trend.
    const recentTopWeights: { performedAt: string; weightLb: number }[] = [];
    for (const session of sessions) {
      if (session.bestWeight === null || session.bestWeight <= 0) continue;
      const performedAt = formatDatabaseDateValue(session.performedAt);
      const weightLb = session.bestWeight;
      const point = recentTopWeights.at(-1);
      if (point?.performedAt === performedAt) {
        point.weightLb = Math.max(point.weightLb, weightLb);
      } else {
        if (recentTopWeights.length === 6) break;
        recentTopWeights.push({ performedAt, weightLb });
      }
    }
    recentTopWeights.reverse();

    const windowedBestWeight = sessions.reduce<number | null>((max, session) => {
      if (session.bestWeight === null) {
        return max;
      }

      if (max === null) {
        return session.bestWeight;
      }

      return Math.max(max, session.bestWeight);
    }, null);
    const allTimeBestWeight = summaryBestWeight ?? windowedBestWeight;
    const prediction =
      performedAt && position
        ? predictExercisePerformance({
            sessions,
            performedAt,
            currentPosition: position,
            setCount: INSIGHT_PREDICTION_SET_COUNT,
            weightUnit,
          })
        : null;

    return NextResponse.json({
      exerciseName,
      normalizedName,
      sessionsCount: sessions.length,
      recentTopWeights,
      lastPerformedAt:
        lastSession === null ? null : formatDatabaseDateValue(lastSession.performedAt),
      lastSession: lastSession
        ? {
            workoutId: lastSession.workoutId,
            workoutTitle: lastSession.workoutTitle,
            performedAt: formatDatabaseDateValue(lastSession.performedAt),
            setCount: lastSession.setCount,
            totalReps: lastSession.totalReps,
            bestWeight:
              lastSession.bestWeight === null
                ? null
                : roundToTenth(lastSession.bestWeight),
            bestWeightReps: lastSession.bestWeightReps,
            totalVolume: Math.round(lastSession.totalVolume),
            sets: lastSession.sets.map((set) => ({
              reps: set.reps,
              weightLb:
                set.weightLb === null ? null : roundToTenth(set.weightLb),
              durationSeconds: set.durationSeconds,
            })),
          }
        : null,
      allTimeBestWeight:
        allTimeBestWeight === null ? null : roundToTenth(allTimeBestWeight),
      prediction,
    });
  } catch (error) {
    console.error("workout insights failure:", error);
    return NextResponse.json(
      { error: "Unable to load exercise comparison." },
      { status: 500 },
    );
  }
}
