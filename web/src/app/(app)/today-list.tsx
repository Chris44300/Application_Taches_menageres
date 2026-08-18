"use client";

import { compareIsoDates } from "@/lib/dates";
import { sumEstimatedMinutes } from "@/lib/format";
import { useHouseholdRealtime } from "@/lib/use-household-realtime";
import type { TaskWithRelations } from "@/lib/data";
import type { Database } from "@/lib/supabase/database.types";
import { DoneCard } from "./done-card";
import { ProgressHeader } from "./progress-header";
import { TaskCard } from "./task-card";

type Completion = Database["public"]["Tables"]["completions"]["Row"];

function daysLate(dueDate: string, today: string): number {
  const ms = new Date(today).getTime() - new Date(dueDate).getTime();
  return Math.round(ms / 86_400_000);
}

export function TodayList({
  initialTasks,
  doneToday,
  householdId,
  currentMemberId,
  today,
}: {
  initialTasks: TaskWithRelations[];
  doneToday: Completion[];
  householdId: string;
  currentMemberId: string;
  today: string;
}) {
  useHouseholdRealtime(householdId);

  const overdue = initialTasks.filter((t) => compareIsoDates(t.next_due_date, today) < 0);
  const dueToday = initialTasks.filter((t) => compareIsoDates(t.next_due_date, today) === 0);
  const pendingMinutes = sumEstimatedMinutes(initialTasks);

  if (initialTasks.length === 0 && doneToday.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-8 text-center">
        <p className="text-3xl">🎉</p>
        <p className="mt-2 font-medium text-foreground">Rien à faire aujourd&apos;hui</p>
        <p className="mt-1 text-sm text-muted">Profitez-en !</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ProgressHeader
        doneCount={doneToday.length}
        pendingCount={initialTasks.length}
        pendingMinutes={pendingMinutes}
      />

      {overdue.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-warning">
            En retard ({overdue.length})
          </h2>
          <div className="space-y-3">
            {overdue.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                currentMemberId={currentMemberId}
                dueLabel={`En retard depuis ${daysLate(task.next_due_date, today)} j`}
              />
            ))}
          </div>
        </section>
      )}

      {dueToday.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-muted">
            À faire aujourd&apos;hui ({dueToday.length})
          </h2>
          <div className="space-y-3">
            {dueToday.map((task) => (
              <TaskCard key={task.id} task={task} currentMemberId={currentMemberId} />
            ))}
          </div>
        </section>
      )}

      {doneToday.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-success">
            Fait aujourd&apos;hui ({doneToday.length})
          </h2>
          <div className="space-y-3">
            {doneToday.map((completion) => (
              <DoneCard key={completion.id} completion={completion} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
