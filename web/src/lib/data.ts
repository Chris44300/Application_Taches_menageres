import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

export type TaskWithRelations = Database["public"]["Tables"]["tasks"]["Row"] & {
  category: { id: string; name: string } | null;
  assignee: { id: string; display_name: string } | null;
};

const TASK_SELECT = `
  *,
  category:categories ( id, name ),
  assignee:members!tasks_assignee_member_id_fkey ( id, display_name )
`;

export async function getActiveTasks(
  supabase: Client,
  householdId: string
): Promise<TaskWithRelations[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select(TASK_SELECT)
    .eq("household_id", householdId)
    .eq("is_active", true)
    .order("next_due_date", { ascending: true });

  if (error) throw error;
  return (data ?? []) as unknown as TaskWithRelations[];
}

export async function getMembers(supabase: Client, householdId: string) {
  const { data, error } = await supabase
    .from("members")
    .select("*")
    .eq("household_id", householdId)
    .order("display_name", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function getCategories(supabase: Client, householdId: string) {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("household_id", householdId)
    .order("sort_order", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function getCompletions(
  supabase: Client,
  householdId: string,
  { limit = 50 }: { limit?: number } = {}
) {
  const { data, error } = await supabase
    .from("completions")
    .select("*")
    .eq("household_id", householdId)
    .order("completed_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data ?? [];
}
