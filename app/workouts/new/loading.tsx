"use client";

import {
  useWorkspaceBenEnabled,
  useWorkspaceDesign,
} from "@/app/components/workspace-design-context";
import { WorkspaceLoggerSkeleton } from "@/app/workspace/logger/workspace-logger-skeleton";
import { styles } from "./workout-logger.styles";

const skeleton = "block motion-skeleton";
const skeletonFill = { background: "color-mix(in srgb, var(--text) 10%, transparent)" };

export default function NewWorkoutLoading(_props: { editMode?: boolean } = {}) {
  const isWorkspaceDesign = useWorkspaceDesign();
  const benEnabled = useWorkspaceBenEnabled();
  const setRow = benEnabled ? styles.loggingSetGridWithoutTime : styles.loggingSetGrid;

  if (isWorkspaceDesign) {
    return <WorkspaceLoggerSkeleton />;
  }

  return (
    <main className={styles.loggerShell} aria-hidden="true">
      <section className={styles.loggerStage}>
        <div className={styles.topRow}>
          <div className={styles.backLink}>
            <span className={`${skeleton} size-[0.88rem] rounded`} />
            <span className={`${skeleton} h-4 w-8 rounded`} />
          </div>
          <span className={`${skeleton} size-5 rounded`} />
        </div>

        <div className="flex h-2 gap-1">
          {Array.from({ length: 8 }, (_, index) => <span key={index} className={`${skeleton} flex-1 rounded-full`} />)}
        </div>

        <div className={styles.form}>
          <div className={styles.exerciseSlideContent}>
            <article className={styles.exerciseCard}>
              <div className={styles.exerciseNameRow}>
                <div className={`${styles.nameInput} flex items-center`}>
                  <span className={`${skeleton} h-[1lh] w-3/4 rounded`} />
                </div>
              </div>
              <div className={styles.setsStack}>
                {Array.from({ length: 3 }, (_, index) => (
                  <div key={index} className={styles.setRowGroup}>
                    <div className={`${setRow} py-1`}>
                      <div className="col-span-full flex h-11 items-center">
                        <span className={`${skeleton} h-4 w-40 rounded`} />
                      </div>
                      <span className={`${styles.setInput} ${skeleton}`} style={skeletonFill} />
                      <span className={`${styles.setInput} ${skeleton}`} style={skeletonFill} />
                      {!benEnabled ? <span className={`${styles.setInput} ${skeleton}`} style={skeletonFill} /> : null}
                      <span className={`${styles.setDone} ${skeleton}`} style={skeletonFill} />
                    </div>
                  </div>
                ))}
              </div>
            </article>
          </div>
        </div>

        <div className={styles.toolsRow}>
          <span className={`${skeleton} h-11 w-[6.5rem] shrink-0 rounded-[var(--action-radius)]`} />
          <span className={`${skeleton} h-11 min-w-0 flex-1 rounded-[var(--action-radius)]`} />
        </div>
      </section>
    </main>
  );
}
