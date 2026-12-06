"use client";

import { useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { AuthForms } from "./auth-forms";
import { DashboardEntrySkeleton } from "../components/dashboard-entry-skeleton";
import styles from "./auth.module.css";

export function AuthScreen({ initialMode, error, children }: {
  initialMode: "signin" | "register";
  error?: string;
  children: ReactNode;
}) {
  const [selection, setSelection] = useState({ mode: initialMode, error });
  const { mode } = selection;
  const [pending, setPending] = useState(false);

  useEffect(() => {
    // A native form navigation can restore this page from the back/forward cache.
    function restore(event: PageTransitionEvent) {
      if (event.persisted) setPending(false);
    }
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  async function completeSignIn(formData: FormData) {
    let error = "server_error";
    try {
      const response = await fetch("/auth/signin", {
        method: "POST",
        headers: { Accept: "application/json" },
        body: formData,
        redirect: "error",
      });
      if (response.status === 204) {
        // Load a fresh document once the browser has the session cookie.
        window.location.replace("/dashboard");
        return;
      }
      const result: unknown = await response.json();
      if (typeof result === "object" && result !== null && "error" in result && typeof result.error === "string") {
        error = result.error;
      }
    } catch {
      // Network errors use the same landing-page recovery as server errors.
    }
    window.location.replace(`/?mode=signin&error=${encodeURIComponent(error)}`);
  }

  return (
    <>
      <main
        className={`public-flow-column ${styles.main}`}
        aria-label="Logit"
        data-training-design="true"
        hidden={pending}
        onSubmit={(event) => {
          if (pending) {
            event.preventDefault();
            return;
          }
          if (mode === "signin" && event.target instanceof HTMLFormElement) {
            event.preventDefault();
            const formData = new FormData(event.target);
            // Enter the public loading state without requesting protected data.
            window.history.replaceState(window.history.state, "", "/dashboard");
            flushSync(() => setPending(true));
            window.scrollTo(0, 0);
            void completeSignIn(formData);
          } else {
            // Registration still uses its native form navigation.
            flushSync(() => setPending(true));
          }
        }}
      >
        {children}
        <AuthForms
          mode={mode}
          error={selection.error}
          onSelect={(next) => {
            window.history.replaceState(window.history.state, "", `/?mode=${next}`);
            setSelection({ mode: next, error: undefined });
          }}
        />
      </main>
      {pending && (
        <DashboardEntrySkeleton
          status={mode === "signin" ? "Signing in…" : "Creating your account…"}
        />
      )}
    </>
  );
}
