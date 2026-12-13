"use client";

import type { WorkoutSplitTemplate } from "@/lib/workout-splits/shared";
import { SplitFolderCard } from "./split-folder-card";
import { SplitFolderArtwork } from "./split-folder-artwork";
import { DRAFT_SPLIT_LIBRARY_KEY } from "./split-library.shared";
import { splitStyles } from "./split-system.styles";

type SplitLibraryProps = {
  splits: WorkoutSplitTemplate[];
  activeSplitId: string | null;
  isBusy: boolean;
  isCreatingDisabled: boolean;
  onOpen: (split: WorkoutSplitTemplate) => void;
  onCreate: () => void;
};

export function SplitLibrary({ splits, activeSplitId, isBusy, isCreatingDisabled, onOpen, onCreate }: SplitLibraryProps) {
  return (
    <section aria-label="Saved splits" aria-busy={isBusy} className={splitStyles.libraryStage}>
      <ul className={splitStyles.libraryGrid}>
        {splits.map((split) => (
          <SplitFolderCard
            key={split.id ?? DRAFT_SPLIT_LIBRARY_KEY}
            split={split}
            isActive={Boolean(split.id) && split.id === activeSplitId}
            isBusy={isBusy}
            onOpen={() => onOpen(split)}
          />
        ))}
        <li className={splitStyles.folderShell}>
          <button type="button" className={splitStyles.folderOpen} onClick={onCreate} disabled={isCreatingDisabled}>
            <SplitFolderArtwork variant="create" />
            <span className={splitStyles.folderName}>New split</span>
          </button>
        </li>
      </ul>
    </section>
  );
}
