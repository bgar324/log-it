// Surface treatment is shared; each screen owns only its layout and stacking.
export const trainingPanel = "rounded-[var(--app-radius)] border border-[var(--app-line)] bg-[var(--surface)]";
export const trainingDetailPanel = `${trainingPanel} p-5 min-[760px]:p-6`;

export const trainingSheetOverlay = "fixed inset-0 flex items-end justify-center bg-black/40";
export const trainingSheetPanel = "training-sheet w-full border";

export const trainingCompactSheetOverlay = `${trainingSheetOverlay} z-[90] min-[900px]:items-center min-[900px]:p-4`;
export const trainingCompactSheetPanel = `${trainingSheetPanel} flex max-h-[90dvh] max-w-[26rem] flex-col gap-3 pt-4`;
