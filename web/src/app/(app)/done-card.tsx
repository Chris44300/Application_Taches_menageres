"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { announceUndo } from "@/lib/celebrate";

export interface DoneItem {
  id: string;
  taskName: string;
  categoryName: string;
  completedByName: string | null;
  /** true pour une tâche ponctuelle ("To do") plutôt qu'une tâche récurrente. */
  isTodo?: boolean;
  /** Fourni uniquement pour la complétion du jour même. */
  undo?: () => Promise<void>;
}

export function DoneCard({ item }: { item: DoneItem }) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);

  async function handleUndo() {
    if (!item.undo) return;
    if (!window.confirm(`Annuler "${item.taskName}" ? Elle redeviendra à faire.`)) return;
    setIsBusy(true);
    try {
      await item.undo();
      announceUndo(item.taskName);
      router.refresh();
    } catch {
      setIsBusy(false);
    }
  }

  const badgeClass = item.isTodo
    ? "bg-todo-soft text-todo"
    : "bg-success/15 text-success";

  return (
    <div className="rounded-2xl border border-success/30 bg-success-soft p-4 opacity-90">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${badgeClass}`}>
            {item.isTodo ? "To do" : item.categoryName}
          </span>
          <h3 className="mt-1.5 text-base font-semibold text-foreground line-through decoration-success/60">
            {item.taskName}
          </h3>
          {item.completedByName && (
            <p className="mt-0.5 text-xs text-success">Fait par {item.completedByName}</p>
          )}
        </div>
        <span className="text-2xl" aria-hidden>
          ✅
        </span>
      </div>

      {item.undo && (
        <button
          onClick={handleUndo}
          disabled={isBusy}
          className="mt-2 text-xs font-medium text-muted underline decoration-dotted disabled:opacity-60"
        >
          ↩ Annuler
        </button>
      )}
    </div>
  );
}
