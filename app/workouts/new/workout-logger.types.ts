import type { WeightUnit } from "@/lib/weight-unit";

export type ExerciseSetDraft = {
  id: string;
  reps: string;
  weightLb: string;
  usesBodyweight: boolean;
  durationSeconds: string;
  done?: boolean;
  edited?: boolean;
};

export type ExerciseDraft = {
  id: string;
  name: string;
  sets: ExerciseSetDraft[];
};

export type PredictedSet = {
  setIndex: number;
  weightLb: number | null;
  reps: number | null;
  repRange: { min: number; max: number } | null;
};

export type ExercisePrediction = {
  basedOnSessions: number;
  daysSinceLastPerformed: number | null;
  confidence: "low" | "medium" | "high";
  rationale: string[];
  predictedSets: PredictedSet[];
};

export type ExerciseInsight = {
  exerciseName: string;
  normalizedName: string;
  sessionsCount: number;
  recentTopWeights: { performedAt: string; weightLb: number }[];
  lastPerformedAt: string | null;
  lastSession: {
    workoutId: string;
    workoutTitle: string;
    performedAt: string;
    setCount: number;
    totalReps: number;
    bestWeight: number | null;
    bestWeightReps: number | null;
    totalVolume: number;
    sets: Array<{
      reps: number;
      weightLb: number | null;
      durationSeconds: number | null;
    }>;
  } | null;
  allTimeBestWeight: number | null;
  prediction: ExercisePrediction | null;
};

export type ExerciseInsightState = {
  status: "idle" | "loading" | "ready" | "error";
  lookupKey?: string;
  data?: ExerciseInsight;
  error?: string;
};

// One exercise as the logger hands it to a view: the draft row, the history
// and prediction that describe it, and every callback that edits it. Both the
// legacy card and the workspace block render exactly this, so the controller
// builds one list instead of two shapes that can drift apart.
export type WorkoutLoggerExerciseEntry = {
  exercise: ExerciseDraft;
  exerciseIndex: number;
  canRemoveExercise: boolean;
  searchResults: string[];
  insightState?: ExerciseInsightState;
  allowPrefill?: boolean;
  weightUnit: WeightUnit;
  weightUnitLabel: string;
  bodyWeightDisplay: number | null;
  showOptionalSetControls: boolean;
  onAddSet: () => void;
  onApplySearchResult: (suggestion: string) => void;
  onExerciseNameBlur: (value: string) => Promise<void> | void;
  onExerciseNameChange: (value: string) => void;
  onExerciseNameFocus: (value: string) => void;
  onRemoveExercise: () => void;
  onRemoveSet: (setId: string) => void;
  onUpdateSet: <K extends keyof ExerciseSetDraft>(
    setId: string,
    field: K,
    value: ExerciseSetDraft[K],
  ) => void;
};

export type WorkoutDraftSnapshot = {
  title: string;
  workoutType: string;
  performedAt: string;
  exercises: Array<{
    name: string;
    sets: Array<{
      reps: string;
      weightLb: string;
      usesBodyweight?: boolean;
      durationSeconds: string;
      done?: boolean;
      edited?: boolean;
    }>;
  }>;
};

export type WorkoutLoggerInitialData = WorkoutDraftSnapshot;

export type ExerciseSuggestionsPayload = {
  suggestions?: string[];
  error?: string;
};

export type WorkoutPersonalRecord = {
  name: string;
  e1rmLb: number;
};

export type WorkoutSubmitResponse = {
  id?: string;
  error?: string;
  personalRecords?: WorkoutPersonalRecord[];
};

export const WORKOUT_DRAFT_STORAGE_KEY = "logit-workout-draft-v2";
export const EXERCISE_SUGGESTION_DEBOUNCE_MS = 140;
