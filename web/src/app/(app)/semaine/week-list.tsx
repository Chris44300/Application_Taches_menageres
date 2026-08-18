"use client";

import { formatFrenchWeekdayDate } from "@/lib/dates";
import { formatMinutes, sumEstimatedMinutes } from "@/lib/format";
import { useHouseholdRealtime } from "@/lib/use-household-realtime";
import type { TaskWithRelations } from "@/lib/data";
import type { Database } from "@/lib/supabase/database.types";
import { DoneCard } from "../done-card";
import { TaskCard } from "../task-card";

type Completion = Database["public"]["Tables"]["completions"]["Row"];

export function WeekList({
  days,
  tasksByDay,
  doneByDay,
  moveTargets,
  householdId,
  currentMemberId,
  today,
}: {
  days: string[];
  tasksByDay: Record<string, TaskWithRelations[]>;
  doneByDay: Record<string, Completion[]>;
  moveTargets: { iso: string; label: string }[];
  householdId: string;
  currentMemberId: string;
  today: string;
}) {
  useHouseholdRealtime(householdId);

  return (
    <div className="space-y-5">
      {days.map((day) => {
        const dayTasks = tasksByDay[day] ?? [];
        const dayDone = doneByDay[day] ?? [];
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
  );
}
