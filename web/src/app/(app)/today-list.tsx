"use client";

import { useMemo, useState } from "react";
import { compareIsoDates } from "@/lib/dates";
import { sumEstimatedMinutes } from "@/lib/format";
import { useHouseholdRealtime } from "@/lib/use-household-realtime";
import type { TaskWithRelations } from "@/lib/data";
import type { Database } from "@/lib/supabase/database.types";
import { DoneCard } from "./done-card";
import { PersonFilter, type FilterableMember } from "./person-filter";
import { ProgressHeader } from "./progress-header";
import { TaskCard } from "./task-card";

type Completion = Database["public"]["Tables"]["completions"]["Row"];

const URGENT_AFTER_DAYS = 4;

function daysLate(dueDate: string, today: string): number {
  const ms = new Date(today).getTime() - new Date(dueDate).getTime();
  return Math.round(ms / 86_400_000);
}

export function TodayList({
  initialTasks,
  doneToday,
  members,
  householdId,
  currentMemberId,
  today,
}: {
  initialTasks: TaskWithRelations[];
  doneToday: Completion[];
  members: FilterableMember[];
  householdId: string;
  currentMemberId: string;
  today: string;
}) {
  useHouseholdRealtime(householdId);
  const [selectedMember, setSelectedMember] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);

  const tasks = useMemo(
    () =>
      selectedMember
        ? initialTasks.filter((t) => t.assignee_member_id === selectedMember)
        : initialTasks,
    [initialTasks, selectedMember]
  );
  const done = useMemo(
    () =>
      selectedMember
        ? doneToday.filter((c) => c.assigned_to_member_id === selectedMember)
        : doneToday,
    [doneToday, selectedMember]
  );

  const overdue = tasks.filter((t) => compareIsoDates(t.next_due_date, today) < 0);
  const dueToday = tasks.filter((t) => compareIsoDates(t.next_due_date, today) === 0);
  const pendingMinutes = sumEstimatedMinutes(tasks);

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
      <PersonFilter members={members} selected={selectedMember} onChange={setSelectedMember} />

      <ProgressHeader
        doneCount={done.length}
        pendingCount={tasks.length}
        pendingMinutes={pendingMinutes}
      />

      {overdue.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-warning">
            En retard ({overdue.length})
          </h2>
          <div className="space-y-3">
            {overdue.map((task) => {
              const late = daysLate(task.next_due_date, today);
              return (
                <TaskCard
                  key={task.id}
                  task={task}
                  currentMemberId={currentMemberId}
                  urgent={late >= URGENT_AFTER_DAYS}
                  dueLabel={`En retard depuis ${late} j`}
                />
              );
            })}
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

      {done.length > 0 && (
        <section>
          <button
            onClick={() => setShowDone((v) => !v)}
            className="flex w-full items-center justify-between text-sm font-semibold text-success"
          >
            <span>Fait aujourd&apos;hui ({done.length})</span>
            <span aria-hidden>{showDone ? "▲" : "▼"}</span>
          </button>
          {showDone && (
            <div className="mt-2 space-y-3">
              {done.map((completion) => (
                <DoneCard key={completion.id} completion={completion} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
