import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./supabase/database.types";
import { getActiveTasks } from "./data";
import { formatMinutes, sumEstimatedMinutes } from "./format";
import { isDue } from "./recurrence";

export async function buildDailySummary(
  supabase: SupabaseClient<Database>,
  householdId: string,
  today: string
): Promise<{ title: string; body: string } | null> {
  const tasks = await getActiveTasks(supabase, householdId);
  const due = tasks.filter((t) => isDue(t.next_due_date, today));

  if (due.length === 0) {
    return { title: "Tâches ménagères", body: "Rien de prévu aujourd'hui. Bonne journée ! ☀️" };
  }

  const minutes = sumEstimatedMinutes(due);
  const count = due.length;
  const timePart = minutes > 0 ? ` (≈ ${formatMinutes(minutes)})` : "";
  const body = `${count} tâche${count > 1 ? "s" : ""} aujourd'hui${timePart}. Bonne journée !`;

  return { title: "Tâches ménagères", body };
}
