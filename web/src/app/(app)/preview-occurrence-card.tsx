"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { announceAdded } from "@/lib/celebrate";
import { categoryIcon } from "@/lib/category-icons";
import { formatRecurrenceLabel, frequencyGroup } from "@/lib/recurrence";
import { moveTaskTo } from "@/lib/task-actions";
import type { TaskWithRelations } from "@/lib/data";

/**
 * Occurrence future projetée (pas la vraie échéance actuelle) : simple
 * aperçu, sans bouton "Fait"/"Reporter", pour montrer qu'une tâche
 * récurrente reviendra bien — volontairement non actionnable de cette
 * façon-là pour ne pas laisser croire qu'on peut "pré-valider" un cycle
 * indépendamment du suivant (voir projectOccurrences). En revanche, on peut
 * choisir de faire arriver cette occurrence CETTE semaine, si on veut
 * construire son planning à l'avance.
 */
export function PreviewOccurrenceCard({
  task,
  date,
  dayLabel,
}: {
  task: TaskWithRelations;
  date: string;
  dayLabel: string;
}) {
  const router = useRouter();
  const [isBusy, setIsBusy] = useState(false);
  const group = frequencyGroup(task.recurrence_days);

  async function handleAddToWeek() {
    setIsBusy(true);
    try {
      await moveTaskTo(task.id, date);
      announceAdded(task.name, dayLabel);
      router.refresh();
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-dashed border-border bg-surface/60 p-3 opacity-80">
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted">
        <span aria-hidden>{categoryIcon(task.category?.name)}</span>
        {task.category?.name ?? "Sans catégorie"} · {formatRecurrenceLabel(task.recurrence_days)}
        <span className="ml-1 rounded-full bg-border px-1.5 py-0.5 text-[10px]">prévision</span>
      </span>
      <p className="mt-1 text-sm text-foreground">{task.name}</p>
      {group === "T" && (
        <p className="mt-0.5 text-[11px] text-muted">
          Cette date se décalera si l&apos;occurrence précédente est faite plus tôt ou plus tard.
        </p>
      )}
      <button
        onClick={handleAddToWeek}
        disabled={isBusy}
        className="mt-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground active:scale-[0.98] disabled:opacity-60"
      >
        📌 Ajouter à cette semaine
      </button>
    </div>
  );
}
