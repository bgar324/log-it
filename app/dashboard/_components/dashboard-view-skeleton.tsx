import { styles } from "../dashboard.styles";
import type { CSSProperties } from "react";
import { splitStyles } from "../split-system.styles";
import { SplitFolderArtwork } from "../split-folder-artwork";
import { historyStyles } from "./dashboard-history.styles";
import homeStyles from "../home.module.css";

type DashboardViewSkeletonProps = {
  kind: "dashboard" | "workouts" | "nutrition" | "split";
};

/** Loading geometry uses the same layout classes as the resolved surfaces. */
function SkeletonLine({
  className = "",
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      className={`${styles.skeletonBlock} ${className}`}
      style={{ background: "color-mix(in srgb, var(--text) 10%, transparent)", ...style }}
    />
  );
}


function MetricHeaderSkeleton({ columns, rowClassName }: { columns: number; rowClassName: string }) {
  return (
    <div className={`${styles.metricHeader} ${rowClassName}`}>
      {Array.from({ length: columns }, (_, index) => (
        <SkeletonLine key={index} className="h-[0.62rem] w-[4rem]" />
      ))}
    </div>
  );
}

function NutritionRowSkeleton() {
  return (
    <div className={`${styles.metricRow} ${styles.nutritionRow}`}>
      <SkeletonLine className="h-[1lh] w-[3.6rem]" />
      <SkeletonLine className={`${styles.nutritionDesktopStat} h-[1lh] w-[3.4rem]`} />
      <SkeletonLine className={`${styles.nutritionDesktopStat} h-[1lh] w-[2.6rem]`} />
      <SkeletonLine className={`${styles.nutritionDesktopStat} h-[1lh] w-[3.8rem]`} />
      <SkeletonLine className={`${styles.nutritionDesktopStat} h-[1lh] w-[3rem]`} />
      <span className={styles.nutritionMobileStats}>
        <span className={styles.nutritionMobileStatPrimary}><SkeletonLine className="h-[1lh] w-[7rem]" /></span>
        <span className={styles.nutritionMobileStatSecondary}><SkeletonLine className="h-[1lh] w-[5.6rem]" /></span>
      </span>
    </div>
  );
}

/** Reserve the same line boxes as Nutrition's summary text. */
function StatLinesSkeleton() {
  return (
    <section aria-hidden="true">
      <p className={styles.statLine}><SkeletonLine className="h-[1lh] w-[11rem] max-w-full" /></p>
      <p className={styles.statLineMuted}><SkeletonLine className="h-[1lh] w-[15rem] max-w-full" /></p>
    </section>
  );
}

function HomeTextStub({ width }: { width: string }) {
  return <span className={`${homeStyles.textStub} motion-skeleton`} style={{ width }} />;
}

export function DashboardViewSkeleton({ kind }: DashboardViewSkeletonProps) {
  if (kind === "dashboard") {
    return (
      <div className={homeStyles.home} aria-hidden="true">
        <div className={homeStyles.dateRow}>
          <h1 className={homeStyles.day}><HomeTextStub width="4.2em" /></h1>
        </div>
        <div className={homeStyles.mainColumn}>
          <section className={homeStyles.today}>
            <p className={homeStyles.lead}>
              <HomeTextStub width="5.8em" /><br />
              <HomeTextStub width="9.4em" />
            </p>
            <div className={`${homeStyles.primary} ${homeStyles.primarySkeleton}`}>
              <HomeTextStub width="5.75em" />
              <HomeTextStub width="1em" />
            </div>
          </section>
        </div>
        <section className={homeStyles.plan}>
          <div className={homeStyles.sectionHead}><h2><HomeTextStub width="7.8em" /></h2></div>
          <div className={homeStyles.planList}>
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className={homeStyles.exercise}>
                <h3 className={homeStyles.exerciseName}><HomeTextStub width={index % 2 ? "8.4em" : "10em"} /></h3>
                <p className={`${homeStyles.exerciseSentence} w-full`}>
                  <HomeTextStub width="94%" /><br />
                  <HomeTextStub width={index === 0 ? "88%" : "73%"} />
                  {index === 0 ? <span className="min-[480px]:hidden min-[900px]:inline min-[1100px]:hidden"><br /><HomeTextStub width="25%" /></span> : null}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (kind === "nutrition") {
    return (
      <>
        <StatLinesSkeleton />

        <section className={styles.panel} aria-hidden="true">
          <div className={styles.panelHead}>
            <div className="min-w-0 flex-1">
              <h2 className={styles.panelTitle}><SkeletonLine className="h-[1lh] w-12" /></h2>
              <p className={styles.panelSubtitle}><SkeletonLine className="h-[1lh] w-[25rem] max-w-full" /></p>
            </div>
          </div>

          {/* Recall and field slots reuse the resolved form's controls. */}
          <div className={styles.nutritionRecall}>
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className={styles.nutritionRecallRow}>
                <SkeletonLine className={`${styles.nutritionRecallLabel} h-[1lh] max-w-[9rem]`} />
                <SkeletonLine className={`${styles.nutritionRecallStat} h-[1lh] w-[7rem]`} />
              </div>
            ))}
          </div>

          <div className={styles.nutritionForm}>
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className={styles.nutritionField}>
                <SkeletonLine className="h-[1lh] w-[4.8rem]" />
                <SkeletonLine className={`${styles.nutritionInput} w-full`} />
              </div>
            ))}
          </div>

          <div className={styles.nutritionFormActions}>
            <SkeletonLine className={`${styles.nutritionSaveButton} w-[5.5rem]`} />
          </div>
        </section>

        <section className={styles.chartPanel} aria-hidden="true">
          <div className={styles.nutritionChartHead}>
            <h2 className={styles.panelTitle}><SkeletonLine className="h-[1lh] w-[8rem]" /></h2>
            <div className={styles.nutritionSegments}>
              {Array.from({ length: 3 }, (_, index) => (
                <span key={index} className={styles.nutritionSegmentButton}><SkeletonLine className="h-[1lh] w-10" /></span>
              ))}
            </div>
          </div>
          <div className={styles.nutritionChartFrame}>
            <SkeletonLine className="h-full w-full" />
          </div>
        </section>

        <section className={styles.panel} aria-hidden="true">
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}><SkeletonLine className="h-[1lh] w-16" /></h2>
          </div>
          <div className={styles.metricList}>
            <MetricHeaderSkeleton columns={5} rowClassName={styles.nutritionRow} />
            {Array.from({ length: 6 }, (_, index) => (
              <NutritionRowSkeleton key={index} />
            ))}
          </div>
        </section>
      </>
    );
  }

  if (kind === "split") {
    return (
      <section className={splitStyles.libraryStage} aria-hidden="true">
        <ul className={splitStyles.libraryGrid}>
          {Array.from({ length: 3 }, (_, index) => (
            <li key={index} className={splitStyles.folderShell}>
              <div className={splitStyles.folderOpen}>
                <SplitFolderArtwork variant="inactive" />
                <span className={splitStyles.folderName}><SkeletonLine className="h-[1lh] w-20" /></span>
                <span className={splitStyles.folderMeta}><SkeletonLine className="h-[1lh] w-24" /></span>
              </div>
            </li>
          ))}
          <li className={splitStyles.folderShell}>
            <div className={splitStyles.folderOpen}>
              <SplitFolderArtwork variant="create" />
              <span className={splitStyles.folderName}><SkeletonLine className="h-[1lh] w-20" /></span>
            </div>
          </li>
        </ul>
      </section>
    );
  }

  return <HistorySkeleton />;
}

export function HistorySkeleton() {
  return (
    <div className={historyStyles.root} aria-hidden="true">
      <div className={historyStyles.header}>
        <h2 className={historyStyles.monthTitle}>
          <span className={historyStyles.monthTrigger}><SkeletonLine className="h-[1lh] w-[8em] max-w-full" /></span>
        </h2>
      </div>
      <div className={historyStyles.skeletonStrip}>
        <div className={historyStyles.stripContent}>
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className={historyStyles.dayCard}>
              <span className={historyStyles.dayWeekday}><SkeletonLine className="h-[1lh] w-5" /></span>
              <span className={historyStyles.dayNumber}><SkeletonLine className="h-[1lh] w-5" /></span>
            </div>
          ))}
        </div>
      </div>
      <div className={historyStyles.day}>
        <div className={historyStyles.sessionList}>
          <div className={historyStyles.session}>
            <header className={historyStyles.sessionHead}>
              <h3 className={historyStyles.sessionTitle}><SkeletonLine className="h-[1lh] w-36" /></h3>
              <span className={historyStyles.sessionEdit}><SkeletonLine className={historyStyles.sessionEditIcon} /></span>
            </header>
            <div className={historyStyles.exerciseList}>
              {Array.from({ length: 3 }, (_, exercise) => (
                <div key={exercise} className={historyStyles.exercise}>
                  <p className={historyStyles.exerciseName}><SkeletonLine className="h-[1lh] w-32" /></p>
                  <ul className={historyStyles.setList}>
                    {Array.from({ length: 3 }, (_, set) => (
                      <li key={set} className={historyStyles.setRow}>
                        <span className={historyStyles.setOrder}><SkeletonLine className="h-[1lh] w-8" /></span>
                        <span className={historyStyles.setDetail}><SkeletonLine className="h-[1lh] w-28 max-w-full" /></span>
                        <span className={historyStyles.setDuration} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
