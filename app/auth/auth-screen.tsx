"use client";

import { useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { DashboardEntrySkeleton } from "../components/dashboard-entry-skeleton";
import styles from "./auth.module.css";

export function AuthScreen({ mode, children }: {
  mode: "signin" | "register";
  children: ReactNode;
}) {
  const [pending, setPending] = useState(false);

  useEffect(() => {
    // A native form navigation can restore this page from the back/forward cache.
    function restore(event: PageTransitionEvent) {
      if (event.persisted) setPending(false);
    }
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  return (
    <>
      <main
        className={`public-flow-column ${styles.main}`}
        aria-label="Logit"
        data-training-design="true"
        hidden={pending}
        onSubmit={(event) => {
          if (pending) event.preventDefault();
          // Paint the pending state before handing off to native navigation.
          else flushSync(() => setPending(true));
        }}
      >
        {children}
      </main>
      {pending && (
        <DashboardEntrySkeleton
          status={mode === "signin" ? "Signing in…" : "Creating your account…"}
        />
      )}
    </>
  );
}
