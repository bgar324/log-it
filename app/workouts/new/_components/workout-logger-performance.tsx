import { formatWeightValue, formatWeightWithUnit, getWeightUnitLabel, poundsToDisplayWeight, type WeightUnit } from "@/lib/weight-unit";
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
  const plot = points.map(({ performedAt, weightLb }, index) => {
    const displayWeight = poundsToDisplayWeight(weightLb, weightUnit);
    return {
      x: 12 + 336 * index / (points.length - 1),
      y: 62 - 60 * (weightLb - midpoint) / spread,
      value: formatWeightValue(displayWeight),
      anchor: (index === 0 ? "start" : index === points.length - 1 ? "end" : "middle") as "start" | "middle" | "end",
      label: `${formatWorkoutLoggerDateLabel(performedAt)}: ${formatWeightWithUnit(displayWeight, weightUnit)}`,
    };
  });
  const line = plot.map(({ x, y }) => `${x},${y}`).join(" ");
  const spansYears = first.performedAt.slice(0, 4) !== last.performedAt.slice(0, 4);
  const formatDate = spansYears ? formatWorkoutLoggerDateLabel : formatCompareDayLabel;

  return (
    <figure aria-label="Performance" className="m-0 flex min-w-0 flex-col gap-2 px-1">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-base font-medium">Performance</span>
        <span className="text-sm text-[var(--muted)]">Top weight ({getWeightUnitLabel(weightUnit)})</span>
      </figcaption>
      <svg viewBox="0 0 360 120" className="block w-full text-[color-mix(in_srgb,#70bc90_68%,var(--text))]" aria-hidden="true">
        {[32, 62, 92].map(y => (
          <line key={y} x1="2" x2="358" y1={y} y2={y} stroke="var(--app-line)" strokeDasharray="3 5" />
        ))}
        <polygon points={`${plot[0]!.x},112 ${line} ${plot.at(-1)!.x},112`} fill="currentColor" opacity="0.07" />
        <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {plot.map(({ x, y, value, anchor, label }) => (
          <g key={label}>
            <circle cx={x} cy={y} r="3.5" fill="currentColor"><title>{label}</title></circle>
            <text
              x={x}
              y={y - 10}
              textAnchor={anchor}
              fill="var(--text)"
              fontSize="11"
              fontWeight="500"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {value}
            </text>
          </g>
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
