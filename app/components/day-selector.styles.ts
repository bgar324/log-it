import { actionChoice } from "./action.styles";

// History is the visual canon for horizontal day selectors.
export const daySelectorStyles = {
  arrowButton: "flex h-[2.75rem] w-[2.75rem] shrink-0 cursor-pointer items-center justify-center rounded-full border border-[color:var(--app-line)] bg-[var(--app-surface-raised)] text-[var(--text)] [touch-action:manipulation] transition-[background-color,border-color,color,opacity] duration-[var(--ui-motion-enter)] ease-[var(--ui-motion-ease)] active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-40",
  arrowIcon: "h-[1.15rem] w-[1.15rem]",
  strip: "min-w-0 overflow-x-auto overscroll-x-contain scroll-p-[0.25rem] pb-[0.3rem] [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden",
  track: "flex w-max min-w-full items-stretch gap-[0.45rem]",
  button: `${actionChoice} relative min-h-[3.75rem] shrink-0 snap-start flex-col justify-center gap-[0.3rem] py-2 data-[selected=true]:border-[var(--app-accent)]`,
  weekday: "text-[0.75rem] leading-none text-[var(--muted)] transition-colors duration-[var(--ui-motion-enter)]",
  value: "text-[1.125rem] leading-none tracking-[-0.02em] font-[560] [font-variant-numeric:lining-nums_tabular-nums]",
} as const;
