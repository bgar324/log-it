"use client";

import { ChevronRight } from "lucide-react";
import { useRef, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { userMessage } from "@/lib/user-message";
import { InlineFeedback, type Feedback } from "@/app/components/inline-feedback";
import { LegacyDialog } from "@/app/components/ui/legacy-dialog";
import { styles } from "../dashboard.styles";

type DashboardAccountSettingsProps = {
  currentEmail: string;
};

type MutationResponse = { ok?: boolean; error?: string; email?: string };

async function readResponse(response: Response) {
  const payload = (await response.json().catch(() => null)) as MutationResponse | null;
  const ok = response.ok && payload?.ok === true;
  return { ok, payload };
}

export function DashboardAccountSettings({ currentEmail }: DashboardAccountSettingsProps) {
  const router = useRouter();
  const [editor, setEditor] = useState<{ section: "email" | "password"; open: boolean } | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  const [emailValue, setEmailValue] = useState(currentEmail);
  const [emailPassword, setEmailPassword] = useState("");
  const [emailPending, setEmailPending] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordPending, setPasswordPending] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<Feedback | null>(null);
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback | null>(null);

  const busy = emailPending || passwordPending;

  function openEditor(section: "email" | "password", event: MouseEvent<HTMLButtonElement>) {
    opener.current = event.currentTarget;
    setEmailValue(currentEmail);
    setEmailPassword("");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setEmailFeedback(null);
    setPasswordFeedback(null);
    setEditor({ section, open: true });
  }

  function closeEditor() {
    setEditor((current) => current && { ...current, open: false });
    setEmailPassword("");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  }

  async function handleEmailSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (emailPending) return;

    setEmailPending(true);
    setEmailFeedback(null);

    try {
      const response = await fetch("/api/profile/email", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailValue, currentPassword: emailPassword }),
      });
      const { ok, payload } = await readResponse(response);

      if (!ok) {
        throw new Error(payload?.error ?? "Unable to change email.");
      }

      closeEditor();
      router.refresh();
    } catch (error) {
      setEmailFeedback({ tone: "error", message: userMessage(error, "Couldn’t change your email.") });
    } finally {
      setEmailPending(false);
    }
  }

  async function handlePasswordSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (passwordPending) return;
    setPasswordFeedback(null);

    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ tone: "error", message: "New passwords do not match." });
      return;
    }

    setPasswordPending(true);

    try {
      const response = await fetch("/api/profile/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const { ok, payload } = await readResponse(response);

      if (!ok) {
        throw new Error(payload?.error ?? "Unable to change password.");
      }

      closeEditor();
    } catch (error) {
      setPasswordFeedback({ tone: "error", message: userMessage(error, "Couldn’t change your password.") });
    } finally {
      setPasswordPending(false);
    }
  }

  const title = editor?.section === "email" ? "Change email" : "Change password";

  return (
    <>
      <div className={styles.accountCredentials}>
        <button
          type="button"
          className={styles.accountCredentialAction}
          aria-haspopup="dialog"
          disabled={busy}
          onClick={(event) => openEditor("email", event)}
        >
          Change email
          <ChevronRight aria-hidden="true" className={styles.accountCredentialIcon} />
        </button>
        <button
          type="button"
          className={`${styles.accountCredentialAction} border-t border-[var(--app-line)]`}
          aria-haspopup="dialog"
          disabled={busy}
          onClick={(event) => openEditor("password", event)}
        >
          Change password
          <ChevronRight aria-hidden="true" className={styles.accountCredentialIcon} />
        </button>
      </div>

      {editor ? (
        <LegacyDialog
          open={editor.open}
          onOpenChange={(open) => { if (!open) closeEditor(); }}
          title={title}
          busy={busy}
          overlayClassName={styles.accountEditorOverlay}
          contentClassName={styles.accountEditorSheet}
        >
          <h2 className={styles.sectionTitle}>{title}</h2>
          {editor.section === "email" ? (
            <form className={styles.accountEditorForm} onSubmit={handleEmailSubmit}>
              <label className={styles.profileField}>
                <span>New email</span>
                <input
                  className={styles.profileInput}
                  type="email"
                  autoComplete="email"
                  value={emailValue}
                  disabled={emailPending}
                  onChange={(event) => setEmailValue(event.target.value)}
                />
              </label>
              <label className={styles.profileField}>
                <span>Current password</span>
                <input
                  className={styles.profileInput}
                  type="password"
                  autoComplete="current-password"
                  value={emailPassword}
                  disabled={emailPending}
                  onChange={(event) => setEmailPassword(event.target.value)}
                />
              </label>
              <InlineFeedback feedback={emailFeedback} />
              <div className={styles.accountEditorActions}>
                <button type="button" className={styles.dialogCancelButton} disabled={busy} onClick={closeEditor}>Cancel</button>
                <button type="submit" className={styles.profileSaveButton} disabled={busy}>
                  {emailPending ? "Updating…" : "Update email"}
                </button>
              </div>
            </form>
          ) : (
            <form className={styles.accountEditorForm} onSubmit={handlePasswordSubmit}>
              <label className={styles.profileField}>
                <span>Current password</span>
                <input
                  className={styles.profileInput}
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  disabled={passwordPending}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              </label>
              <label className={styles.profileField}>
                <span>New password</span>
                <input
                  className={styles.profileInput}
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  disabled={passwordPending}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
              </label>
              <label className={styles.profileField}>
                <span>Confirm new password</span>
                <input
                  className={styles.profileInput}
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  disabled={passwordPending}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </label>
              <p className={styles.statLineMuted}>Use at least 8 characters.</p>
              <InlineFeedback feedback={passwordFeedback} />
              <div className={styles.accountEditorActions}>
                <button type="button" className={styles.dialogCancelButton} disabled={busy} onClick={closeEditor}>Cancel</button>
                <button type="submit" className={styles.profileSaveButton} disabled={busy}>
                  {passwordPending ? "Updating…" : "Update password"}
                </button>
              </div>
            </form>
          )}
        </LegacyDialog>
      ) : null}
    </>
  );
}
