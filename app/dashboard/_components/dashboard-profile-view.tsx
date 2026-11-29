"use client";

import { LogOut, Pencil } from "lucide-react";
import { useState } from "react";
import posthog from "posthog-js";
import { actionOutline } from "@/app/components/action.styles";
import { useWorkspaceNavigation } from "@/app/components/workspace-navigation";
import { styles } from "../dashboard.styles";
import type { DashboardProfileFormState } from "../_hooks/use-dashboard-profile-form";
import { DashboardAccountSettings } from "./dashboard-account-settings";
import { DashboardDeleteAccount } from "./dashboard-delete-account";
import { DashboardProfileAvatarEditor } from "./dashboard-profile-avatar-editor";
import { DashboardProfileEditDialog } from "./dashboard-profile-edit-dialog";
import { DashboardProfilePreferences } from "./dashboard-settings-view";

export type DashboardProfileViewProps = {
  state: DashboardProfileFormState;
};

export function DashboardProfileView({ state }: DashboardProfileViewProps) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const { requestNavigation } = useWorkspaceNavigation();
  const avatarUrl = state.profile.profileImageUpdatedAt
    ? `/api/profile/avatar?v=${encodeURIComponent(state.profile.profileImageUpdatedAt)}`
    : null;
  const displayedAvatarUrl = state.avatarRemovalPending
    ? null
    : state.avatarPreviewUrl ?? avatarUrl;
  const displayName =
    [state.profile.firstName, state.profile.lastName]
      .map((value) => (value ?? "").trim())
      .filter(Boolean)
      .join(" ") || state.profile.username;

  return (
    <>
      <section className={styles.profileIdentity}>
        <DashboardProfileAvatarEditor
          displayedAvatarUrl={displayedAvatarUrl}
          hasAvatar={Boolean(displayedAvatarUrl)}
          isSaving={state.isSaving}
          onAvatarDelete={state.handleAvatarDelete}
          onAvatarFileChange={state.handleAvatarFileChange}
          feedback={state.avatarFeedback}
          onClearFeedback={state.clearAvatarFeedback}
        />

        <div className={styles.profileIdentityText}>
          <div className={styles.profileNameRow}>
            <p className={styles.profileName}>{displayName}</p>
            <button
              type="button"
              aria-label="Edit profile"
              className={styles.profileEditButton}
              onClick={() => {
                state.clearIdentityFeedback();
                setIsEditOpen(true);
              }}
            >
              <Pencil className={styles.buttonInlineIcon} strokeWidth={1.9} />
            </button>
          </div>
          <p className={styles.profileMeta}>
            @{state.profile.username} · joined {state.profile.joinedAtLabel}
            {state.profile.publicProfileEnabled ? " · public" : " · private"}
          </p>
        </div>
      </section>

      <section>
        <h2 className="sr-only">Account</h2>
        <DashboardAccountSettings currentEmail={state.profile.email} />
        <div className="mt-4">
          <DashboardProfilePreferences state={state} />
        </div>
        <div className={styles.accountSessionActions}>
          <form
            method="post"
            action="/auth/signout"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              requestNavigation(() => {
                posthog.reset();
                form.submit();
              });
            }}
          >
            <button type="submit" className={`${actionOutline} w-full`}>
              <LogOut aria-hidden="true" className={styles.buttonInlineIcon} strokeWidth={1.9} />
              Sign out
            </button>
          </form>
          <DashboardDeleteAccount
            username={state.profile.username}
            className={styles.profileDeleteButton}
          />
        </div>
      </section>

      <DashboardProfileEditDialog
        state={state}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
      />
    </>
  );
}
