"use client";

import type { WorkoutSplitTemplate } from "@/lib/workout-splits/shared";
import { splitStyles } from "./split-system.styles";
import { describeSplitFolder, summarizeSplitFolder } from "./split-library.shared";
import { SplitFolderArtwork } from "./split-folder-artwork";

type SplitFolderCardProps = {
  split: WorkoutSplitTemplate;
  isActive: boolean;
  isBusy: boolean;
  onOpen: () => void;
};

export function SplitFolderCard({ split, isActive, isBusy, onOpen }: SplitFolderCardProps) {
  const summary = summarizeSplitFolder(split);
  const name = split.name.trim() || "Untitled split";

  return (
    <li className={splitStyles.folderShell}>
      <button
        type="button"
        data-split-folder={split.id ?? "draft"}
        data-active={isActive}
        aria-current={isActive ? "true" : undefined}
        aria-label={`Open ${name}.${isActive ? " Current plan." : ""} ${describeSplitFolder(summary)}.`}
        className={splitStyles.folderOpen}
        disabled={isBusy}
        onClick={onOpen}
      >
        <SplitFolderArtwork variant={isActive ? "active" : "inactive"} />
        <span className={splitStyles.folderName}>{name}</span>
      </button>
    </li>
  );
}
