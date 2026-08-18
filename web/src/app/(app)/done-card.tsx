import type { Database } from "@/lib/supabase/database.types";

type Completion = Database["public"]["Tables"]["completions"]["Row"];

export function DoneCard({ completion }: { completion: Completion }) {
  return (
    <div className="rounded-2xl border border-success/30 bg-success-soft p-4 opacity-90">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="inline-block rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">
            {completion.category_name_snapshot ?? "Sans catégorie"}
          </span>
          <h3 className="mt-1.5 text-base font-semibold text-foreground line-through decoration-success/60">
            {completion.task_name_snapshot}
          </h3>
          {completion.completed_by_name_snapshot && (
            <p className="mt-0.5 text-xs text-success">
              Fait par {completion.completed_by_name_snapshot}
            </p>
          )}
        </div>
        <span className="text-2xl" aria-hidden>
          ✅
        </span>
      </div>
    </div>
  );
}
