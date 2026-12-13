"use client";

import {
  Circle,
  Copy,
  ListOrdered,
  Pencil,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { DeleteConfirmDialog } from "@/app/components/delete-confirm-dialog";
import { InlineFeedback, type Feedback } from "@/app/components/inline-feedback";
import { trainingSheetOverlay, trainingSheetPanel } from "@/app/components/training-surface.styles";
import { LegacyDialog } from "@/app/components/ui/legacy-dialog";
import {
  useSplitLibraryState,
  type SplitLibraryNoticeTone,
} from "@/app/hooks/use-split-library-state";
import { isRestDayWorkoutTypeSlug, type WorkoutSplitTemplate } from "@/lib/workout-splits/shared";
import { SplitActionMenu } from "./split-action-menu";
import { SplitDayReorderDialog } from "./split-day-reorder-dialog";
import { SplitExerciseReorderDialog } from "./split-exercise-reorder-dialog";
import { SplitEditor } from "./split-editor";
import { SplitLibrary } from "./split-library";
import { DRAFT_SPLIT_LIBRARY_KEY } from "./split-library.shared";
import { splitStyles } from "./split-system.styles";

export type SplitManagerProps = {
  initialSplit: WorkoutSplitTemplate;
  initialSplits: WorkoutSplitTemplate[];
  persistChanges?: boolean;
};

type RenameDraft = { key: string; value: string };

/**
 * The library stays mounted behind the split editor sheet.
 *
 * Opening a split and activating one are deliberately different actions. Only
 * the activate controls call the activation endpoint, and the store refuses to
 * activate a split that still holds unsaved edits rather than letting the
 * server's copy win silently.
 */
export function SplitManager({
  initialSplit,
  initialSplits,
  persistChanges = true,
  outlet,
  expectedUserId,
  onDetachedIdle,
}: SplitManagerProps & { outlet?: HTMLElement | null; expectedUserId?: string; onDetachedIdle?: () => void }) {
  const router = useRouter();
  const [isLibraryOpen, setIsLibraryOpen] = useState(true);
  const wasAttached = useRef(Boolean(outlet));
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [refreshPending, setRefreshPending] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const deletingRef = useRef(false);
  const notify = useCallback((message: string, tone: SplitLibraryNoticeTone) => {
    setFeedback(tone === "success" ? null : { tone, message });
  }, []);
  const onRefresh = useCallback(() => setRefreshPending(true), []);
  const state = useSplitLibraryState({
    initialSplit,
    initialSplits,
    notify,
    onRefresh,
    persistChanges,
    announceClipboardSuccess: false,
    expectedUserId,
  });
  // One writer per library. A later commit survives the earlier acknowledgement.
  const [saveRequests, setSaveRequests] = useState<{ key: string; quiet: boolean }[]>([]);
  const [isAutosaving, setIsAutosaving] = useState(false);
  const [quietAutosave, setQuietAutosave] = useState(false);
  const autosaveInFlight = useRef(false);
  const [saveFailures, setSaveFailures] = useState<Record<string, Feedback>>({});
  const [restSaveTargets, setRestSaveTargets] = useState<Record<string, WorkoutSplitTemplate>>({});
  const approvedRestSave = useRef<WorkoutSplitTemplate | null>(null);

  function requestSave(key = state.split.id ?? DRAFT_SPLIT_LIBRARY_KEY, quiet = false) {
    if (!persistChanges) return;
    const request = { key, quiet };
    setSaveRequests(current => current.some(item => item.key === key)
      ? current.map(item => item.key === key ? request : item)
      : [...current, request]);
  }

  const persistNext = useEffectEvent(async () => {
    if (autosaveInFlight.current) return;
    const request = saveRequests[0];
    if (!request) return;
    const target = state.splits.find(item => (item.id ?? DRAFT_SPLIT_LIBRARY_KEY) === request.key)
      ?? (request.key === DRAFT_SPLIT_LIBRARY_KEY ? state.splits.find(item => item.id === state.savedDraftId) : undefined);
    const clearRequest = () => setSaveRequests(current => current.filter(item => item !== request));
    if (!target || !state.unsavedSplitIds.includes(target.id ?? DRAFT_SPLIT_LIBRARY_KEY)) {
      clearRequest();
      return;
    }
    const targetKey = target.id ?? DRAFT_SPLIT_LIBRARY_KEY;
    if (target.days.some(day => isRestDayWorkoutTypeSlug(day.workoutTypeSlug) && day.exercises.length > 0)
      && approvedRestSave.current !== target) {
      setRestSaveTargets(current => ({ ...current, [targetKey]: target }));
      clearRequest();
      return;
    }
    approvedRestSave.current = null;
    clearRestSaveTarget(targetKey);
    autosaveInFlight.current = true;
    setQuietAutosave(request.quiet);
    setIsAutosaving(true);
    setFeedback(null);
    try {
      const saved = await state.saveSplit(target, {
        preserveIncomplete: true,
        onError: message => setSaveFailures(current => ({ ...current, [targetKey]: { tone: "error", message } })),
      });
      if (saved) clearSaveFailure(targetKey);
    } finally {
      autosaveInFlight.current = false;
      setIsAutosaving(false);
      clearRequest();
    }
  });
  useEffect(() => {
    const request = saveRequests[0];
    if (!request || state.isSaving || isAutosaving) return;
    if (!request.quiet) {
      void persistNext();
      return;
    }
    const timer = window.setTimeout(() => void persistNext(), 300);
    return () => window.clearTimeout(timer);
  }, [saveRequests, state.isSaving, isAutosaving]);
  useEffect(() => {
    if (!refreshPending || state.isSaving || isAutosaving || saveRequests.length > 0) return;
    setRefreshPending(false);
    router.refresh();
  }, [refreshPending, state.isSaving, isAutosaving, saveRequests.length, router]);

  const [isReorderExercisesOpen, setIsReorderExercisesOpen] = useState(false);
  const [isReorderDaysOpen, setIsReorderDaysOpen] = useState(false);
  // The rename draft never touches the split, so an abandoned rename cannot
  // leave the library dirty or persist a name the person backed out of. The
  // ref, not the state, decides whether a rename is still live: the input
  // commits on blur and cancelling unmounts a focused input, so a late blur
  // must not be able to turn Escape into a save.
  const [renameDraft, setRenameDraft] = useState<RenameDraft | null>(null);
  const renameDraftRef = useRef<RenameDraft | null>(null);
  const layoutRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  if (isLibraryOpen && renameDraft) {
    setRenameDraft(null);
  }

  // Reset only the editor, never the library behind it.
  useLayoutEffect(() => {
    if (isLibraryOpen) renameDraftRef.current = null;
    else {
      const sheet = layoutRef.current?.closest(".split-editor-sheet");
      if (sheet) sheet.scrollTop = 0;
    }
  }, [isLibraryOpen, state.selectedWeekday]);

  const finishEditing = useEffectEvent(() => {
    if (!isLibraryOpen) {
      commitEditor();
      setIsLibraryOpen(true);
    }
    setIsReorderDaysOpen(false);
    setIsReorderExercisesOpen(false);
    setIsDeleteOpen(false);
  });
  useEffect(() => {
    if (outlet === undefined) return;
    const detached = wasAttached.current && outlet === null;
    wasAttached.current = outlet !== null;
    if (detached) finishEditing();
    if (!outlet && isLibraryOpen && !state.unsavedSplitIds.length && !saveRequests.length && !state.isSaving && !isAutosaving && !refreshPending) {
      onDetachedIdle?.();
    }
  }, [outlet, isLibraryOpen, state.unsavedSplitIds.length, saveRequests.length, state.isSaving, isAutosaving, refreshPending, onDetachedIdle]);

  if (!state.selectedDay) {
    return null;
  }

  const selectedKey = state.split.id ?? DRAFT_SPLIT_LIBRARY_KEY;
  const selectedName = state.split.name.trim() || "Untitled split";
  const isSelectedActive =
    Boolean(state.split.id) && state.split.id === state.activeSplitId;
  const canActivateSelected =
    Boolean(state.split.id) &&
    !isSelectedActive &&
    !state.hasUnsavedChanges &&
    !state.isSaving;
  const isRenaming = renameDraft?.key === selectedKey;
  const editorBusy = state.isSaving && !isAutosaving;

  function startRename(target: WorkoutSplitTemplate) {
    if (state.isSaving) return;
    const draft = {
      key: target.id ?? DRAFT_SPLIT_LIBRARY_KEY,
      value: target.name,
    };

    renameDraftRef.current = draft;
    setRenameDraft(draft);
  }

  function commitRename() {
    const draft = renameDraftRef.current;

    if (!draft) {
      return;
    }

    renameDraftRef.current = null;
    setRenameDraft(null);

    const target = state.splits.find(
      (split) => (split.id ?? DRAFT_SPLIT_LIBRARY_KEY) === draft.key,
    );
    const nextName = draft.value.trim();

    if (!target || !nextName || nextName === target.name.trim()) {
      return;
    }

    state.renameSplit(nextName, target);
    requestSave(target.id ?? DRAFT_SPLIT_LIBRARY_KEY);
  }

  function cancelRename() {
    renameDraftRef.current = null;
    setRenameDraft(null);
  }

  function requestDeleteSplit(target: WorkoutSplitTemplate) {
    if (!target.id || state.isSaving || deletingRef.current) {
      return;
    }

    setFeedback(null);
    setDeleteTarget({ id: target.id, name: target.name.trim() || "this split" });
    setIsDeleteOpen(true);
  }

  async function confirmDeleteSplit() {
    if (!deleteTarget || state.isSaving || deletingRef.current) return;
    deletingRef.current = true;
    setIsDeleting(true);
    setFeedback(null);
    try {
      if (await state.deleteSplit(deleteTarget.id)) {
        clearSaveFailure(deleteTarget.id);
        clearRestSaveTarget(deleteTarget.id);
        setIsDeleteOpen(false);
      }
    } finally {
      deletingRef.current = false;
      setIsDeleting(false);
    }
  }

  const deleteDialog = (
    <DeleteConfirmDialog
      open={isDeleteOpen}
      title={`Delete ${deleteTarget?.name ?? "this split"}?`}
      description="This cannot be undone."
      busy={isDeleting || state.isSaving}
      error={feedback?.message}
      onCancel={() => {
        if (!deletingRef.current && !state.isSaving) setIsDeleteOpen(false);
      }}
      onConfirm={() => void confirmDeleteSplit()}
    />
  );

  function openSplit(target: WorkoutSplitTemplate) {
    cancelRename();
    const focused = document.activeElement;
    openerRef.current = focused instanceof HTMLElement && focused.matches("button[data-split-folder]") ? focused : null;
    state.selectSplit(target.id);
    setIsReorderDaysOpen(false);
    setIsLibraryOpen(false);
  }

  function commitEditor() {
    commitRename();
    const key = state.split.id ?? DRAFT_SPLIT_LIBRARY_KEY;
    if (state.unsavedSplitIds.includes(key) && !saveFailures[key] && !restSaveTargets[key]) {
      requestSave(key);
    }
  }

  function closeSplit() {
    commitEditor();
    setIsLibraryOpen(true);
    const opener = openerRef.current;
    requestAnimationFrame(() => opener?.focus({ preventScroll: true }));
  }

  function clearSaveFailure(key: string) {
    setSaveFailures(current => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  const failedSaveKey = isLibraryOpen ? Object.keys(saveFailures)[0] : selectedKey;
  const saveFailure = failedSaveKey ? saveFailures[failedSaveKey] : undefined;
  const saveFeedbackAction = saveFailure ? {
    label: saveFailure.tone === "info" ? "Review changes" : "Retry",
    onClick: () => {
      if (saveFailure.tone === "info" && isLibraryOpen) {
        const target = state.splits.find(split => (split.id ?? DRAFT_SPLIT_LIBRARY_KEY) === failedSaveKey);
        if (target) openSplit(target);
      }
      requestSave(failedSaveKey);
    },
  } : undefined;
  function clearRestSaveTarget(key: string) {
    setRestSaveTargets(current => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  const restSaveTarget = restSaveTargets[selectedKey];
  const restConfirmation = (
    <DeleteConfirmDialog
      open={!isLibraryOpen && Boolean(restSaveTarget)}
      title="Remove exercises from rest days?"
      description="Making these days Rest removes their planned exercises."
      busy={state.isSaving}
      onCancel={() => {
        if (restSaveTarget) {
          setSaveFailures(current => ({ ...current, [selectedKey]: {
            tone: "info",
            message: "Rest-day changes are not saved. Rename the day to keep its exercises, or review their removal.",
          } }));
        }
        clearRestSaveTarget(selectedKey);
      }}
      onConfirm={() => {
        if (!restSaveTarget) return;
        approvedRestSave.current = restSaveTarget;
        requestSave(restSaveTarget.id ?? DRAFT_SPLIT_LIBRARY_KEY);
        clearRestSaveTarget(selectedKey);
      }}
    />
  );

  const editor = (
    <div ref={layoutRef} className={splitStyles.splitLayout}>
      <section aria-label="Weekly split" className={splitStyles.splitSummary}>
        {/* Completed edits save automatically; the header only reports progress. */}
        <div className={splitStyles.splitSummaryHead}>
          {isRenaming && renameDraft ? (
            <input
              aria-label="Split name"
              className={splitStyles.planTitleInput}
              disabled={state.isSaving}
              value={renameDraft.value}
              onChange={(event) => {
                const draft = { key: renameDraft.key, value: event.target.value };
                renameDraftRef.current = draft;
                setRenameDraft(draft);
              }}
              onBlur={commitRename}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitRename();
                }

                if (event.key === "Escape") {
                  event.preventDefault();
                  cancelRename();
                }
              }}
              placeholder="Split name"
            />
          ) : (
            <h2 className={splitStyles.planTitle}>{selectedName}</h2>
          )}
          <span role="status" className={`${splitStyles.planDirtyText} min-w-[3.5rem] text-right`}>
            {isAutosaving && !quietAutosave ? "Saving..." : ""}
          </span>
          <SplitActionMenu label="Split options">
            {(close) => (
              <>
                <button
                  type="button"
                  className={splitStyles.actionMenuItem}
                  disabled={state.isSaving}
                  onClick={() => {
                    startRename(state.split);
                    close();
                  }}
                >
                  <Pencil className={splitStyles.inlineIcon} strokeWidth={1.9} />
                  Rename split
                </button>
                <button
                  type="button"
                  className={splitStyles.actionMenuItem}
                  disabled={!state.selectedDay || state.selectedDay.exercises.length < 2 || editorBusy}
                  onClick={() => { setIsReorderExercisesOpen(true); close(); }}
                >
                  <ListOrdered className={splitStyles.inlineIcon} strokeWidth={1.9} />
                  Reorder exercises
                </button>
                <button
                  type="button"
                  className={splitStyles.actionMenuItem}
                  aria-haspopup="dialog"
                  onClick={() => {
                    setIsReorderDaysOpen(true);
                    close();
                  }}
                  disabled={state.split.days.length < 2 || editorBusy}
                >
                  <ListOrdered
                    className={splitStyles.inlineIcon}
                    strokeWidth={1.9}
                  />
                  Reorder days
                </button>
                <div className={splitStyles.actionMenuDivider} />
                {!isSelectedActive ? (
                  <button
                    type="button"
                    className={splitStyles.actionMenuItem}
                    onClick={() => {
                      void state.activateSplit(state.split.id ?? "");
                      close();
                    }}
                    disabled={!canActivateSelected}
                  >
                    <Circle className={splitStyles.inlineIcon} strokeWidth={1.9} />
                    Set active
                  </button>
                ) : null}
                <button
                  type="button"
                  className={splitStyles.actionMenuItem}
                  onClick={() => {
                    void state.copySplit();
                    close();
                  }}
                >
                  <Copy className={splitStyles.inlineIcon} strokeWidth={1.9} />
                  Copy as text
                </button>
                {state.split.id ? (
                  <>
                    <div className={splitStyles.actionMenuDivider} />
                    <button
                      type="button"
                      className={splitStyles.actionMenuDangerItem}
                      onClick={() => {
                        requestDeleteSplit(state.split);
                        close();
                      }}
                      disabled={state.isSaving}
                    >
                      <Trash2
                        className={splitStyles.inlineIcon}
                        strokeWidth={1.9}
                      />
                      Delete split
                    </button>
                  </>
                ) : null}
              </>
            )}
          </SplitActionMenu>
        </div>
        <InlineFeedback feedback={saveFailure ?? feedback} action={saveFeedbackAction} />
      </section>

      <div key={state.editorKey}>
      <SplitEditor
        key={`${state.editorKey}:${state.selectedDay.weekday}`}
        day={state.selectedDay}
        days={state.split.days}
        exerciseSearchResults={state.exerciseSearchResults}
        isSaving={editorBusy}
        onSelectWeekday={state.selectWeekday}
        onWorkoutTypeChange={state.setWorkoutType}
        onExerciseNameChange={state.handleExerciseNameChange}
        onExerciseNameFocus={state.handleExerciseNameFocus}
        onExerciseNameBlur={state.handleExerciseNameBlur}
        onApplyExerciseSearchResult={state.applyExerciseSearchResult}
        onExerciseSetsChange={state.setExerciseSets}
        onAddExercise={state.addExercise}
        onRemoveExercise={state.removeExercise}
        onCommitChanges={() => requestSave()}
      />
      </div>

      <SplitDayReorderDialog
        days={state.split.days}
        open={isReorderDaysOpen}
        onCancel={() => setIsReorderDaysOpen(false)}
        onSave={(orderedWeekdays) => {
          state.applyDayOrder(orderedWeekdays);
          requestSave(undefined, true);
        }}
      />
      <SplitExerciseReorderDialog
        exercises={state.selectedDay.exercises}
        open={isReorderExercisesOpen}
        onCancel={() => setIsReorderExercisesOpen(false)}
        onSave={order => {
          state.reorderExercises(order);
          requestSave(undefined, true);
        }}
      />
    </div>
  );

  const content = (
    <>
      {isLibraryOpen ? <InlineFeedback feedback={saveFailure ?? feedback} action={saveFeedbackAction} className="mb-4" /> : null}
      <SplitLibrary
        splits={state.splits}
        activeSplitId={state.activeSplitId}
        isBusy={editorBusy}
        isCreatingDisabled={state.isSaving}
        onOpen={openSplit}
        onCreate={() => void state.createSplit()}
      />
      <LegacyDialog
        open={!isLibraryOpen}
        onOpenChange={(open) => { if (!open) closeSplit(); }}
        title={selectedName}
        overlayClassName={`${trainingSheetOverlay} z-[74]`}
        contentClassName={`${trainingSheetPanel} split-editor-sheet h-[75dvh] max-w-[54rem]`}
      >
        {editor}
      </LegacyDialog>
      {restConfirmation}
      {deleteDialog}
    </>
  );
  return outlet === undefined ? content : outlet ? createPortal(content, outlet) : null;
}
