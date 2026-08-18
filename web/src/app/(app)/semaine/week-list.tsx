"use client";

import { formatFrenchWeekdayDate } from "@/lib/dates";
import { useHouseholdRealtime } from "@/lib/use-household-realtime";
import type { TaskWithRelations } from "@/lib/data";
import { TaskCard } from "../task-card";

export function WeekList({
  days,
  tasksByDay,
  householdId,
  currentMemberId,
  today,
}: {
  days: string[];
  tasksByDay: Record<string, TaskWithRelations[]>;
  householdId: string;
  currentMemberId: string;
  today: string;
}) {
  useHouseholdRealtime(householdId);

  return (
    <div className="space-y-5">
      {days.map((day) => {
        const dayTasks = tasksByDay[day] ?? [];
        const isToday = day === today;
        return (
          <section key={day}>
            <h2
              className={`mb-2 text-sm font-semibold ${isToday ? "text-primary" : "text-muted"}`}
            >
              {formatFrenchWeekdayDate(day)}
              {isToday && " · aujourd'hui"}
            </h2>
            {dayTasks.length === 0 ? (
              <p className="text-sm text-muted/70">Rien de prévu</p>
            ) : (
              <div className="space-y-3">
                {dayTasks.map((task) => (
                  <TaskCard key={task.id} task={task} currentMemberId={currentMemberId} />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
