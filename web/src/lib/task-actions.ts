import { createClient } from "@/lib/supabase/client";
import { todayIso } from "@/lib/dates";

/**
 * @param completedOn Jour où la tâche a réellement été faite (par défaut
 * aujourd'hui). Permet de rattraper un oubli : "je l'ai faite hier mais
 * j'ai zappé de cocher".
 */
export async function markTaskDone(
  taskId: string,
  completedByMemberId: string,
  completedOn: string = todayIso()
) {
  const supabase = createClient();
  const { error } = await supabase.rpc("complete_task", {
    p_task_id: taskId,
    p_completed_on: completedOn,
    p_completed_by_member_id: completedByMemberId,
  });
  if (error) throw error;
}

export async function snoozeTaskBy(taskId: string, days: number) {
  const supabase = createClient();
  const { error } = await supabase.rpc("snooze_task", {
    p_task_id: taskId,
    p_days: days,
  });
  if (error) throw error;
}

export async function moveTaskTo(taskId: string, date: string) {
  const supabase = createClient();
  const { error } = await supabase.rpc("move_task_to", {
    p_task_id: taskId,
    p_date: date,
  });
  if (error) throw error;
}

/** N'annule que la complétion du jour même (voir garde-fou côté RPC). */
export async function undoTaskCompletion(taskId: string) {
  const supabase = createClient();
  const { error } = await supabase.rpc("undo_last_completion", {
    p_task_id: taskId,
    p_today: todayIso(),
  });
  if (error) throw error;
}

export async function resetHouseholdHistory(householdId: string) {
  const supabase = createClient();
  const { error } = await supabase.rpc("reset_household_history", {
    p_household_id: householdId,
  });
  if (error) throw error;
}
