import type { ReactNode } from "react";
import { HomeSkeleton } from "../dashboard/_components/home-skeleton";
import { navStyles } from "./app-nav.styles";

export function DashboardEntrySkeleton({ status, children }: { status: string; children?: ReactNode }) {
  return (
    <main className={navStyles.stage} data-training-design="true">
      <p role="status" className="sr-only">{status}</p>
      <div className={navStyles.topBar} aria-hidden="true">
        <div className={navStyles.utilityRow}>
          <span className="motion-skeleton size-10 rounded-full" />
          <span className="motion-skeleton size-10 rounded-full" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-[72rem] px-5 pt-6 pb-[var(--app-dock-height)] min-[900px]:px-8">
        {children ?? <HomeSkeleton />}
      </div>
      <div className={navStyles.tabBar} aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <span key={index} className="grid h-12 flex-1 place-items-center">
            <span className="motion-skeleton size-[1.35rem] rounded-md" />
          </span>
        ))}
      </div>
    </main>
  );
}
