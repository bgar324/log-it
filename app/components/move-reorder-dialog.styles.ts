import {
  actionChoiceRow,
  actionFilled,
  actionOutline,
} from "@/app/components/action.styles";

import { trainingSheetOverlay, trainingSheetPanel } from "./training-surface.styles";

export const moveReorderStyles = {
  overlay: `${trainingSheetOverlay} z-[90]`,
  dialog: `${trainingSheetPanel} reorder-sheet flex h-[75dvh] max-w-[32rem] flex-col gap-3 rounded-[var(--app-radius,20px)] border-[var(--app-line,var(--field-line))] bg-[var(--surface)] pt-4`,
  title:
    "m-0 shrink-0 text-lg font-[560] leading-[1.15] tracking-[-0.03em] text-[var(--text)]",
  body: "m-0 text-[0.84rem] leading-[1.45] text-[var(--muted)]",
  list:
    "flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto overscroll-contain",
  slot: "grid shrink-0 grid-cols-[2rem_minmax(0,1fr)] items-center gap-2",
  slotLabel: "pl-[0.15rem] text-[0.8125rem] leading-none text-[var(--muted)]",
  card: `${actionChoiceRow} justify-between`,
  itemText: "flex min-w-0 flex-1 flex-col",
  itemTitle:
    "m-0 truncate font-[520] leading-[1.2] text-[var(--text)]",
  itemMeta: "m-0 mt-0.5 text-xs text-[var(--muted)]",
  itemAction:
    "shrink-0 text-[0.72rem] text-[var(--muted)] data-[selected=true]:text-[var(--text)]",
  actions: "grid shrink-0 grid-cols-2 gap-2",
  secondaryButton: `${actionOutline} w-full`,
  primaryButton: `${actionFilled} w-full`,
} as const;
