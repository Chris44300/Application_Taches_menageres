import { createClient } from "@/lib/supabase/client";
import { todayIso } from "@/lib/dates";

export async function markTaskDone(taskId: string, completedByMemberId: string) {
  const supabase = createClient();
  const { error } = await supabase.rpc("complete_task", {
    p_task_id: taskId,
    p_completed_on: todayIso(),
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
