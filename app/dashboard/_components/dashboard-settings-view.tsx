"use client";

import { useEffect } from "react";
import type { WeightUnit } from "@/lib/weight-unit";
import { useThemePreference } from "@/app/components/theme-toggle";
import { InlineFeedback } from "@/app/components/inline-feedback";
import type { DashboardProfileFormState } from "../_hooks/use-dashboard-profile-form";
import { styles } from "../dashboard.styles";

const WEIGHT_UNITS: Array<{ value: WeightUnit; label: string }> = [
  { value: "LB", label: "Pounds" },
  { value: "KG", label: "Kilograms" },
];

export type DashboardSettingsViewProps = { state: DashboardProfileFormState };

export function DashboardProfilePreferences({ state }: DashboardSettingsViewProps) {
  const { preference, setPreference } = useThemePreference();
  const { clearPreferenceFeedback } = state;
  useEffect(() => { clearPreferenceFeedback(); }, [clearPreferenceFeedback]);
  // Persisted through a preference-only action: it PATCHes the saved profile
  // plus this unit, so it can never commit unsaved Profile edits or a pending
  // avatar from the shared form state.
  function selectWeightUnit(unit: WeightUnit) {
    if (unit === state.preferredWeightUnitInput) {
      return;
    }

    state.setPreferredWeightUnitInput(unit);
    void state.savePreference({ preferredWeightUnit: unit });
  }

  return (
    <section aria-label="Preferences">
      <div className={styles.accountCredentials}>
        <label className={styles.settingRow}>
          <span className={styles.settingLabel}>Theme</span>
          <select className={styles.settingSelect} value={preference} onChange={(event) => {
            const theme = event.target.value;
            if (theme === "light" || theme === "dark" || theme === "system") setPreference(theme);
          }}>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
            <option value="system">System</option>
          </select>
        </label>
        <label className={`${styles.settingRow} border-t border-[var(--app-line)]`}>
          <span className={styles.settingLabel}>Weight</span>
          <select
            className={styles.settingSelect}
            value={state.preferredWeightUnitInput}
            disabled={state.isSaving}
            onChange={(event) => selectWeightUnit(event.target.value as WeightUnit)}
          >
            {WEIGHT_UNITS.map((unit) => (
              <option key={unit.value} value={unit.value}>
                {unit.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <InlineFeedback feedback={state.preferenceFeedback} />
      {state.isSaving ? <p role="status" className={styles.statLineMuted}>Saving preference...</p> : null}
    </section>
  );
}
