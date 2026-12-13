"use client";

import { createContext, lazy, Suspense, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { SplitManagerProps } from "./split-manager";

const SplitManager = lazy(() => import("./split-manager").then(({ SplitManager }) => ({ default: SplitManager })));

type Outlet = SplitManagerProps & { userId: string; node: HTMLDivElement; onReady: () => void };
const SplitOutletContext = createContext<((outlet: Outlet) => () => void) | null>(null);

// Next keeps the root layout alive across client navigations. Keep the writer
// there, but render its UI only in the authenticated dashboard's Split outlet.
export function SplitAutosaveHost({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<{ outlet: Outlet; attached: boolean } | null>(null);
  const attach = useCallback((outlet: Outlet) => {
    setSession({ outlet, attached: true });
    return () => setSession(current => current?.outlet === outlet ? { outlet, attached: false } : current);
  }, []);
  const release = useCallback(() => {
    setSession(current => current?.attached ? current : null);
  }, []);

  return (
    <SplitOutletContext.Provider value={attach}>
      {children}
      {session && <Suspense fallback={null}>
        <SplitManager
          key={session.outlet.userId}
          initialSplit={session.outlet.initialSplit}
          initialSplits={session.outlet.initialSplits}
          expectedUserId={session.outlet.userId}
          outlet={session.attached ? session.outlet.node : null}
          onOutletReady={session.attached ? session.outlet.onReady : undefined}
          onDetachedIdle={release}
        />
      </Suspense>}
    </SplitOutletContext.Provider>
  );
}

export function SplitAutosaveOutlet({ initialSplit, initialSplits, userId, fallback }: SplitManagerProps & { userId: string; fallback: ReactNode }) {
  const attach = useContext(SplitOutletContext);
  const nodeRef = useRef<HTMLDivElement>(null);
  const [readyUser, setReadyUser] = useState<string | null>(null);
  const onReady = useCallback(() => setReadyUser(userId), [userId]);
  useLayoutEffect(() => {
    if (nodeRef.current) return attach?.({ initialSplit, initialSplits, userId, node: nodeRef.current, onReady });
  }, [attach, initialSplit, initialSplits, userId, onReady]);
  // The portal is empty on the server and until the lazy manager commits.
  return <>
    <div ref={nodeRef} />
    {readyUser !== userId && fallback}
  </>;
}
