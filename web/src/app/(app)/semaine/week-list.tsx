"use client";

import { useMemo, useState } from "react";
import { formatFrenchWeekdayDate } from "@/lib/dates";
import { formatMinutes, sumEstimatedMinutes } from "@/lib/format";
import { useHouseholdRealtime } from "@/lib/use-household-realtime";
import type { TaskWithRelations } from "@/lib/data";
import type { Database } from "@/lib/supabase/database.types";
import { DoneCard } from "../done-card";
import { PersonFilter, type FilterableMember } from "../person-filter";
import { TaskCard } from "../task-card";

type Completion = Database["public"]["Tables"]["completions"]["Row"];

export function WeekList({
  days,
  tasksByDay,
  doneByDay,
  moveTargets,
  members,
  householdId,
  currentMemberId,
  today,
}: {
  days: string[];
  tasksByDay: Record<string, TaskWithRelations[]>;
  doneByDay: Record<string, Completion[]>;
  moveTargets: { iso: string; label: string }[];
  members: FilterableMember[];
  householdId: string;
  currentMemberId: string;
  today: string;
}) {
  useHouseholdRealtime(householdId);
  const [selectedMember, setSelectedMember] = useState<string | null>(null);

  const filteredTasksByDay = useMemo(() => {
    if (!selectedMember) return tasksByDay;
    const result: Record<string, TaskWithRelations[]> = {};
    for (const day of days) {
      result[day] = (tasksByDay[day] ?? []).filter(
        (t) => t.assignee_member_id === selectedMember
      );
    }
    return result;
  }, [tasksByDay, days, selectedMember]);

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

  return (
    <div>
      <PersonFilter members={members} selected={selectedMember} onChange={setSelectedMember} />

      <div className="space-y-5">
        {days.map((day) => {
          const dayTasks = filteredTasksByDay[day] ?? [];
          const dayDone = filteredDoneByDay[day] ?? [];
          const isToday = day === today;
          const minutes = sumEstimatedMinutes(dayTasks);
          const targetsExcludingThisDay = moveTargets.filter((t) => t.iso !== day);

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
              {dayTasks.length === 0 && dayDone.length === 0 ? (
                <p className="text-sm text-muted/70">Rien de prévu</p>
              ) : (
                <div className="space-y-3">
                  {dayTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      currentMemberId={currentMemberId}
                      moveTargets={targetsExcludingThisDay}
                    />
                  ))}
                  {dayDone.map((completion) => (
                    <DoneCard key={completion.id} completion={completion} />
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
