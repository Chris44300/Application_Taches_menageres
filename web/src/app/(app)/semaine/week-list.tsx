"use client";

import { useMemo, useState } from "react";
import { formatFrenchWeekdayDate } from "@/lib/dates";
import { formatMinutes, sumEstimatedMinutes } from "@/lib/format";
import { undoTaskCompletion } from "@/lib/task-actions";
import { useHouseholdRealtime } from "@/lib/use-household-realtime";
import type { TaskWithRelations, TodoWithRelations } from "@/lib/data";
import type { Database } from "@/lib/supabase/database.types";
import { DoneCard, type DoneItem } from "../done-card";
import { PersonFilter, type FilterableMember } from "../person-filter";
import { PreviewOccurrenceCard } from "../preview-occurrence-card";
import { TaskCard } from "../task-card";
import { TodoSection } from "../todo-section";

type Completion = Database["public"]["Tables"]["completions"]["Row"];
type Occurrence = { task: TaskWithRelations; isReal: boolean };

export function WeekList({
  days,
  occurrencesByDay,
  doneByDay,
  todos,
  moveTargets,
  members,
  householdId,
  currentMemberId,
  today,
}: {
  days: string[];
  occurrencesByDay: Record<string, Occurrence[]>;
  doneByDay: Record<string, Completion[]>;
  todos: TodoWithRelations[];
  moveTargets: { iso: string; label: string }[];
  members: FilterableMember[];
  householdId: string;
  currentMemberId: string;
  today: string;
}) {
  useHouseholdRealtime(householdId);
  const [selectedMember, setSelectedMember] = useState<string | null>(null);

  const filteredOccurrencesByDay = useMemo(() => {
    if (!selectedMember) return occurrencesByDay;
    const result: Record<string, Occurrence[]> = {};
    for (const day of days) {
      result[day] = (occurrencesByDay[day] ?? []).filter(
        (o) => o.task.assignee_member_id === selectedMember
      );
    }
    return result;
  }, [occurrencesByDay, days, selectedMember]);

  const filteredDoneByDay = useMemo(() => {
    if (!selectedMember) return doneByDay;
    const result: Record<string, Completion[]> = {};
    for (const day of days) {
      result[day] = (doneByDay[day] ?? []).filter(
        (c) => c.assigned_to_member_id === selectedMember
      );
    }
    return result;
  }, [doneByDay, days, selectedMember]);

  const openTodos = useMemo(() => {
    const filtered = selectedMember
      ? todos.filter((t) => t.assignee_member_id === selectedMember || !t.assignee_member_id)
      : todos;
    return filtered.filter((t) => !t.is_done);
  }, [todos, selectedMember]);

  return (
    <div>
      <PersonFilter members={members} selected={selectedMember} onChange={setSelectedMember} />

      <div className="mb-5">
        <TodoSection
          todos={openTodos}
          members={members}
          householdId={householdId}
          currentMemberId={currentMemberId}
        />
      </div>

      <div className="space-y-5">
        {days.map((day) => {
          const dayOccurrences = filteredOccurrencesByDay[day] ?? [];
          const dayDone = filteredDoneByDay[day] ?? [];
          const isToday = day === today;
          const realTasks = dayOccurrences.filter((o) => o.isReal).map((o) => o.task);
          const previewTasks = dayOccurrences.filter((o) => !o.isReal).map((o) => o.task);
          const minutes = sumEstimatedMinutes(realTasks);
          const targetsExcludingThisDay = moveTargets.filter((t) => t.iso !== day);

          const doneItems: DoneItem[] = dayDone.map((c) => ({
            id: c.id,
            taskName: c.task_name_snapshot,
            categoryName: c.category_name_snapshot ?? "Sans catégorie",
            completedByName: c.completed_by_name_snapshot,
            undo: day === today ? () => undoTaskCompletion(c.task_id!) : undefined,
          }));

          return (
            <section key={day}>
              <div className="mb-2 flex items-baseline justify-between">
                <h2
                  className={`text-sm font-semibold ${isToday ? "text-primary" : "text-muted"}`}
                >
                  {formatFrenchWeekdayDate(day)}
                  {isToday && " · aujourd'hui"}
                </h2>
                {minutes > 0 && (
                  <span className="text-xs text-muted">≈ {formatMinutes(minutes)}</span>
                )}
              </div>
              {realTasks.length === 0 && previewTasks.length === 0 && doneItems.length === 0 ? (
                <p className="text-sm text-muted/70">Rien de prévu</p>
              ) : (
                <div className="space-y-3">
                  {realTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      currentMemberId={currentMemberId}
                      moveTargets={targetsExcludingThisDay}
                    />
                  ))}
                  {doneItems.map((item) => (
                    <DoneCard key={item.id} item={item} />
                  ))}
                  {previewTasks.map((task) => (
                    <PreviewOccurrenceCard key={task.id} task={task} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
