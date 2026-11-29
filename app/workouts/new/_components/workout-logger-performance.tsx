import { formatWeightWithUnit, getWeightUnitLabel, poundsToDisplayWeight, type WeightUnit } from "@/lib/weight-unit";
import { formatCompareDayLabel, formatWorkoutLoggerDateLabel } from "../workout-logger.formatters";
import type { ExerciseInsight } from "../workout-logger.types";

export function WorkoutLoggerPerformance({ points, weightUnit }: {
  points: ExerciseInsight["recentTopWeights"];
  weightUnit: WeightUnit;
}) {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last || points.length < 2) return null;

  const low = Math.min(...points.map(point => point.weightLb));
  const high = Math.max(...points.map(point => point.weightLb));
  const spread = Math.max(high - low, high * 0.05);
  const midpoint = (low + high) / 2;
  const plot = points.map(({ performedAt, weightLb }, index) => ({
    x: 6 + 348 * index / (points.length - 1),
    y: 50 - 66 * (weightLb - midpoint) / spread,
    label: `${formatWorkoutLoggerDateLabel(performedAt)}: ${formatWeightWithUnit(poundsToDisplayWeight(weightLb, weightUnit), weightUnit)}`,
  }));
  const line = plot.map(({ x, y }) => `${x},${y}`).join(" ");
  const spansYears = first.performedAt.slice(0, 4) !== last.performedAt.slice(0, 4);
  const formatDate = spansYears ? formatWorkoutLoggerDateLabel : formatCompareDayLabel;

  return (
    <figure aria-label="Recent performance" className="m-0 flex min-w-0 flex-col gap-2 px-1">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-base font-medium">Recent performance</span>
        <span className="text-sm text-[var(--muted)]">Top weight ({getWeightUnitLabel(weightUnit)})</span>
      </figcaption>
      <svg viewBox="0 0 360 108" className="block w-full text-[color-mix(in_srgb,#70bc90_68%,var(--text))]" aria-hidden="true">
        {[18, 50, 82].map(y => (
          <line key={y} x1="2" x2="358" y1={y} y2={y} stroke="var(--app-line)" strokeDasharray="3 5" />
        ))}
        <polygon points={`6,102 ${line} 354,102`} fill="currentColor" opacity="0.07" />
        <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {plot.map(({ x, y, label }) => (
          <circle key={label} cx={x} cy={y} r="3.5" fill="currentColor"><title>{label}</title></circle>
        ))}
      </svg>
      <div aria-hidden="true" className="flex justify-between gap-2 text-xs text-[var(--muted)]">
        <span>{formatDate(first.performedAt)}</span>
        <span>{formatDate(last.performedAt)}</span>
      </div>
      <ol className="sr-only">
        {plot.map(({ label }) => <li key={label}>{label}</li>)}
      </ol>
    </figure>
  );
}
