"use client";

import { useState, useTransition } from "react";
import { frequencyGroup } from "@/lib/recurrence";
import { markTaskDone, snoozeTaskBy } from "@/lib/task-actions";
import type { TaskWithRelations } from "@/lib/data";

const GROUP_LABEL: Record<string, string> = {
  H: "Hebdo",
  M: "Mensuel",
  T: "Trimestriel",
};

const GROUP_CLASS: Record<string, string> = {
  H: "bg-info-soft text-foreground",
  M: "bg-warning-soft text-warning",
  T: "bg-[#f1eafb] text-[#6b4fa0]",
};

export function TaskCard({
  task,
  currentMemberId,
  dueLabel,
}: {
  task: TaskWithRelations;
  currentMemberId: string;
  /** Ex. "En retard depuis 3 jours" — laissé au composant parent pour rester contextuel. */
  dueLabel?: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [showSnoozeOptions, setShowSnoozeOptions] = useState(false);
  const group = frequencyGroup(task.recurrence_days);

  function handleDone() {
    startTransition(async () => {
      await markTaskDone(task.id, currentMemberId);
    });
  }

  function handleSnooze(days: number) {
    setShowSnoozeOptions(false);
    startTransition(async () => {
      await snoozeTaskBy(task.id, days);
    });
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <span
            className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${GROUP_CLASS[group]}`}
          >
            {task.category?.name ?? "Sans catégorie"} · {GROUP_LABEL[group]}
          </span>
          <h3 className="mt-1.5 text-base font-semibold text-foreground">{task.name}</h3>
          {task.assignee && (
            <p className="mt-0.5 text-xs text-muted">👤 {task.assignee.display_name}</p>
          )}
          {dueLabel && <p className="mt-0.5 text-xs text-warning">{dueLabel}</p>}
        </div>
      </div>

      {showSnoozeOptions ? (
        <div className="flex gap-2">
          {[1, 3, 7].map((days) => (
            <button
              key={days}
              onClick={() => handleSnooze(days)}
              disabled={isPending}
              className="flex-1 rounded-xl border border-border bg-background py-2.5 text-sm font-medium text-foreground active:scale-[0.98]"
            >
              +{days}j
            </button>
          ))}
          <button
            onClick={() => setShowSnoozeOptions(false)}
            className="rounded-xl px-3 text-sm text-muted"
            aria-label="Annuler"
          >
            ✕
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <button
            onClick={handleDone}
            disabled={isPending}
            className="flex-1 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-sm active:scale-[0.98] disabled:opacity-60"
          >
            ✓ Fait
          </button>
          <button
            onClick={() => setShowSnoozeOptions(true)}
            disabled={isPending}
            className="rounded-xl border border-border bg-background px-4 py-3 text-sm font-medium text-foreground active:scale-[0.98] disabled:opacity-60"
          >
            Reporter
          </button>
        </div>
      )}
    </div>
  );
}
