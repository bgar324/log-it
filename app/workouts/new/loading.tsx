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
  const setRow = styles.loggingSetGrid;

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
                <div className={`${setRow} ${styles.setHeader}`}>
                  {[12, 16, 7, 8].map(width => <span key={width} className={`${skeleton} h-3 rounded`} style={{ width: `${width * 4}px`, maxWidth: "100%" }} />)}
                </div>
                {Array.from({ length: 3 }, (_, index) => (
                  <div key={index} className={styles.setRowGroup}>
                    <div className={setRow}>
                      <span className={`${skeleton} h-4 w-10 rounded`} />
                      <span className={`${styles.setInput} ${skeleton}`} style={skeletonFill} />
                      <span className={`${styles.setInput} ${skeleton}`} style={skeletonFill} />
                      <span className={`${skeleton} size-[3.25rem] rounded-xl`} />
                      {!benEnabled ? <span className={`${styles.setInput} ${skeleton} col-start-2 col-span-2`} style={skeletonFill} /> : null}
                    </div>
                  </div>
                ))}
              </div>
              {!benEnabled ? <div className={styles.cardFooter}><div className={styles.restTimerButton}>
                <span className={`${skeleton} h-4 w-10 rounded`} />
              </div></div> : null}
            </article>
          </div>
        </div>

        <div className={styles.toolsRow}>
          <span className={`${skeleton} h-11 w-[6.5rem] shrink-0 rounded-full`} />
          <span className={`${skeleton} h-11 min-w-0 flex-1 rounded-full`} />
        </div>
      </section>
    </main>
  );
}
