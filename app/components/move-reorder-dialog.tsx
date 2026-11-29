"use client";

import { useMemo, useRef, useState } from "react";
import { LegacyDialog } from "@/app/components/ui/legacy-dialog";
import { useReorderMotion } from "@/app/hooks/use-reorder-motion";
import { reorderItems } from "@/lib/workout-utils";
import { moveReorderStyles as styles } from "./move-reorder-dialog.styles";

type ReorderId = string | number;
export type MoveReorderItem<Id extends ReorderId> = { id: Id; title: string; meta: string };
type MoveReorderProps<Id extends ReorderId> = {
  kind: "exercise" | "workout";
  items: MoveReorderItem<Id>[];
  slotLabels?: readonly string[];
  open: boolean;
  onCancel: () => void;
  onSave: (orderedIds: Id[]) => void;
  commitOnMove?: boolean;
};

/** Split's Move workouts flow is the shared reorder interaction. */
export function MoveReorderDialog<Id extends ReorderId>({ open, ...props }: MoveReorderProps<Id>) {
  return (
    <LegacyDialog
      open={open}
      onOpenChange={next => { if (!next) props.onCancel(); }}
      title={`Move ${props.kind}s`}
      overlayClassName={styles.overlay}
      contentClassName={styles.dialog}
    >
      <MoveReorderContent {...props} />
    </LegacyDialog>
  );
}

// Draft order and selection belong to the mounted dialog, not the saved list.
function MoveReorderContent<Id extends ReorderId>({ kind, items, slotLabels, onCancel, onSave, commitOnMove = false }: Omit<MoveReorderProps<Id>, "open">) {
  const [orderedIds, setOrderedIds] = useState(() => items.map(item => item.id));
  // Split IDs are slots in the saved plan, but identify cards during this dialog session.
  const [initialItems] = useState(items);
  const displayItems = commitOnMove ? initialItems : items;
  const [selectedId, setSelectedId] = useState<Id | null>(null);
  const itemById = useMemo(() => new Map(displayItems.map(item => [item.id, item])), [displayItems]);
  const selected = selectedId === null ? null : itemById.get(selectedId);
  const listRef = useRef<HTMLDivElement>(null);
  const captureMotion = useReorderMotion(listRef, JSON.stringify(orderedIds));

  function selectOrMove(id: Id, destination: number) {
    if (selectedId === null) {
      setSelectedId(id);
      return;
    }
    if (selectedId !== id) {
      const next = reorderItems(orderedIds, orderedIds.indexOf(selectedId), destination);
      captureMotion();
      setOrderedIds(next);
      if (commitOnMove) {
        onSave(next.map(card => items[orderedIds.indexOf(card)].id));
      }
    }
    setSelectedId(null);
  }

  return (
    <>
      <h2 className={styles.title}>Move {kind}s</h2>
      {!commitOnMove && <p aria-live="polite" className={styles.body}>
          {selected
            ? `${selected.title} selected. Choose a ${kind === "workout" ? "day" : "position"}.`
            : `Choose ${kind === "exercise" ? "an" : "a"} ${kind} to move.`}
      </p>}
      <div ref={listRef} aria-label={kind === "workout" ? "Weekly workout order" : "Exercise order"} className={styles.list}>
        {orderedIds.map((id, index) => {
          const item = itemById.get(id);
          if (!item) return null;
          const slot = slotLabels?.[index] ?? `position ${index + 1}`;
          const isSelected = selectedId === id;
          const label = selected
            ? isSelected ? `Cancel moving ${item.title}` : `Move ${selected.title} to ${slot}`
            : `Select ${item.title} from ${slot} to move`;
          return (
            <div key={id} className={styles.slot} data-reorder-id={id} data-reorder-index={index}>
              <span className={styles.slotLabel}>{slotLabels ? slot.slice(0, 3) : index + 1}</span>
              <button
                type="button"
                aria-label={label}
                aria-pressed={isSelected}
                data-reorder-card
                data-motion-id={id}
                data-selected={isSelected}
                className={styles.card}
                onClick={() => selectOrMove(id, index)}
              >
                <span className={styles.itemText}>
                  <span className={styles.itemTitle}>{item.title}</span>
                  <span className={styles.itemMeta}>{item.meta}</span>
                </span>
                <span data-selected={isSelected} className={styles.itemAction}>
                  {selected ? isSelected ? "Deselect" : "Move here" : "Move"}
                </span>
              </button>
            </div>
          );
        })}
      </div>
      {!commitOnMove && (
        <div className={styles.actions}>
          <button type="button" className={styles.secondaryButton} onClick={onCancel}>Cancel</button>
          <button type="button" className={styles.primaryButton} onClick={() => onSave(orderedIds)}>Apply order</button>
        </div>
      )}
    </>
  );
}
