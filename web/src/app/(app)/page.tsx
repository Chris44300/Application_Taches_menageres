import { requireCurrentMember } from "@/lib/current-member";
import { dedupeCompletionsByTask, getActiveTasks, getCompletionsBetween, getMembers } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { todayIso } from "@/lib/dates";
import { isDue } from "@/lib/recurrence";
import { TodayList } from "./today-list";

export default async function AujourdhuiPage() {
  const member = await requireCurrentMember();
  const supabase = await createClient();
  const today = todayIso();

  const [tasks, completionsToday, members] = await Promise.all([
    getActiveTasks(supabase, member.householdId),
    getCompletionsBetween(supabase, member.householdId, today, today),
    getMembers(supabase, member.householdId),
  ]);

  const dueTasks = tasks.filter((t) => isDue(t.next_due_date, today));
  const doneToday = dedupeCompletionsByTask(completionsToday);
  const activeMembers = members.filter((m) => m.is_active);

  return (
    <div className="px-4 pt-6">
      <header className="mb-5">
        <h1 className="text-2xl font-bold text-foreground">Aujourd&apos;hui</h1>
        <p className="text-sm text-muted">Bonjour {member.displayName} 👋</p>
      </header>

      <TodayList
        initialTasks={dueTasks}
        doneToday={doneToday}
        members={activeMembers}
        householdId={member.householdId}
        currentMemberId={member.id}
        today={today}
      />
    </div>
  );
}
