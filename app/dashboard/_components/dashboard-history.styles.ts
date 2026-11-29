import { actionIconQuiet, actionOutline, actionQuiet } from "@/app/components/action.styles";
import { daySelectorStyles } from "@/app/components/day-selector.styles";

export const historyStyles = {
  root: "flex min-w-0 flex-col gap-[0.9rem]",

  // Month and year first: the browser below is meaningless without it.
  header: "flex min-w-0 flex-col gap-[0.22rem]",
  monthTitle:
    "m-0 min-w-0 text-[clamp(1.5rem,6vw,1.75rem)] leading-[1.15] tracking-[-0.03em] font-[540] text-[var(--text)]",
  monthTrigger: "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md text-left [touch-action:manipulation] focus-visible:outline-2 focus-visible:outline-offset-2",
  monthSheetOverlay: "fixed inset-0 z-[90] flex items-end justify-center bg-black/40 min-[900px]:items-center min-[900px]:p-4",
  monthSheet: "training-sheet history-month-sheet flex max-h-[90dvh] w-full max-w-[26rem] flex-col gap-3 border pt-[var(--sheet-top-inset)]",
  monthSheetClose: actionIconQuiet,
  monthYearAction: actionQuiet,
  monthChoice: "relative flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-[var(--app-surface-raised)] text-[var(--text)] [touch-action:manipulation] hover:enabled:bg-[var(--app-accent-soft)] disabled:cursor-default disabled:opacity-35 aria-[current=date]:bg-[var(--button-bg)] aria-[current=date]:text-[var(--button-text)] aria-[current=date]:hover:enabled:bg-[var(--button-bg)]",
  contextLine: "m-0 text-[0.8125rem] leading-[1.45] text-[var(--muted)]",

  // Horizontal browser: the month's recorded days, oldest left, newest right.
  strip: daySelectorStyles.strip,
  stripContent: daySelectorStyles.track,
  dayCard: `${daySelectorStyles.button} w-[2.9rem] px-[0.28rem]`,
  dayWeekday: daySelectorStyles.weekday,
  dayNumber: daySelectorStyles.value,

  // Selected day.
  day: "flex min-w-0 flex-col gap-[0.6rem]",

  sessionList: "flex min-w-0 flex-col gap-[0.6rem]",
  session:
    `flex min-w-0 flex-col gap-[0.5rem] rounded-[var(--app-radius)] border border-[color:var(--app-line)] bg-[var(--surface)] p-[1rem]`,
  sessionHead: "flex min-w-0 items-center justify-between gap-[0.6rem]",
  sessionTitle:
    "m-0 min-w-0 text-[1.0625rem] leading-[1.25] tracking-[-0.02em] font-[560] text-[var(--text)]",
  // The negative margins keep the 44px target without padding the card open.
  sessionEdit:
    `relative -my-[0.6rem] -mr-[0.35rem] flex h-[2.75rem] w-[2.75rem] shrink-0 items-center justify-center rounded-full text-[var(--muted)] [touch-action:manipulation] transition-colors duration-[var(--ui-motion-enter)] ease-[var(--ui-motion-ease)]`,
  sessionEditIcon: "h-[1.05rem] w-[1.05rem]",

  exerciseList: "flex min-w-0 flex-col gap-[0.7rem]",
  exercise: "flex min-w-0 flex-col gap-[0.18rem]",
  exerciseName:
    "m-0 text-[0.9375rem] leading-[1.3] font-[520] text-[var(--text)]",
  setList: "m-[0.2rem_0_0] flex list-none flex-col p-0",
  setRow:
    `grid min-w-0 grid-cols-[3.2rem_minmax(0,1fr)_auto] items-baseline gap-[0.5rem] border-b border-[color:var(--app-line)] py-[0.3rem] last:border-b-0`,
  setOrder: "text-[0.75rem] text-[var(--muted)]",
  setDetail:
    "min-w-0 truncate text-[0.9375rem] text-[var(--text)] [font-variant-numeric:lining-nums_tabular-nums]",
  setDuration: "text-[0.75rem] text-[var(--muted)]",

  detailState: "flex flex-col gap-[0.5rem]",
  detailMessage: "m-0 text-[0.8125rem] text-[var(--muted)]",
  detailRetry: `${actionOutline} self-start`,

  empty: "m-0 text-[0.9375rem] text-[var(--muted)]",
  errorPanel: "flex flex-col items-start gap-[0.6rem]",
  errorMessage: "m-0 text-[0.9375rem] text-[var(--text)]",
  errorRetry: actionOutline,

  // Loading keeps the same geometry the real month uses, so nothing jumps when
  // the data lands.
  skeletonStrip: `${daySelectorStyles.strip} !overflow-hidden`,
} as const;
