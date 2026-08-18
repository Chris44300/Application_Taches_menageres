import Link from "next/link";
import { requireCurrentMember } from "@/lib/current-member";
import { getActiveTasks } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { addDays, formatFrenchWeekdayDate, startOfIsoWeek, todayIso } from "@/lib/dates";
import { WeekList } from "./week-list";

export default async function SemainePage({ searchParams }: PageProps<"/semaine">) {
  const params = await searchParams;
  const member = await requireCurrentMember();
  const supabase = await createClient();
  const tasks = await getActiveTasks(supabase, member.householdId);

  const requested = typeof params.semaine === "string" ? params.semaine : todayIso();
  const weekStart = startOfIsoWeek(requested);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const tasksByDay = new Map(days.map((d) => [d, tasks.filter((t) => t.next_due_date === d)]));

  const prevWeek = addDays(weekStart, -7);
  const nextWeek = addDays(weekStart, 7);
  const currentWeekStart = startOfIsoWeek(todayIso());

  return (
    <div className="px-4 pt-6">
      <header className="mb-4">
        <h1 className="text-2xl font-bold text-foreground">Semaine</h1>
        <p className="text-sm text-muted">
          {formatFrenchWeekdayDate(weekStart)} → {formatFrenchWeekdayDate(days[6])}
        </p>
      </header>

      <div className="mb-5 flex gap-2">
        <Link
          href={`/semaine?semaine=${prevWeek}`}
          className="flex-1 rounded-xl border border-border bg-surface py-2.5 text-center text-sm font-medium text-foreground active:scale-[0.98]"
        >
          ← Précédente
        </Link>
        <Link
          href={`/semaine?semaine=${currentWeekStart}`}
          className="rounded-xl border border-border bg-surface px-3 py-2.5 text-center text-sm font-medium text-foreground active:scale-[0.98]"
        >
          Aujourd&apos;hui
        </Link>
        <Link
          href={`/semaine?semaine=${nextWeek}`}
          className="flex-1 rounded-xl border border-border bg-surface py-2.5 text-center text-sm font-medium text-foreground active:scale-[0.98]"
        >
          Suivante →
        </Link>
      </div>

      <WeekList
        days={days}
        tasksByDay={Object.fromEntries(tasksByDay)}
        householdId={member.householdId}
        currentMemberId={member.id}
        today={todayIso()}
      />
    </div>
  );
}
