import { requireCurrentMember } from "@/lib/current-member";
import { getCompletions } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { formatFrenchWeekdayDate } from "@/lib/dates";

export default async function HistoriquePage() {
  const member = await requireCurrentMember();
  const supabase = await createClient();
  const completions = await getCompletions(supabase, member.householdId, { limit: 100 });

  const byDate = new Map<string, typeof completions>();
  for (const c of completions) {
    const list = byDate.get(c.completed_on) ?? [];
    list.push(c);
    byDate.set(c.completed_on, list);
  }

  return (
    <div className="px-4 pt-6">
      <header className="mb-5">
        <h1 className="text-2xl font-bold text-foreground">Historique</h1>
        <p className="text-sm text-muted">Les 100 dernières tâches réalisées</p>
      </header>

      {completions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <p className="text-sm text-muted">Rien n&apos;a encore été marqué comme fait.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {[...byDate.entries()].map(([date, items]) => (
            <section key={date}>
              <h2 className="mb-2 text-sm font-semibold text-muted">
                {formatFrenchWeekdayDate(date)}
              </h2>
              <div className="space-y-2">
                {items.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-border bg-surface px-4 py-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-foreground">{c.task_name_snapshot}</p>
                      <span className="shrink-0 text-xs text-success">✓ Fait</span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {c.category_name_snapshot ?? "Sans catégorie"}
                      {c.completed_by_name_snapshot && ` · par ${c.completed_by_name_snapshot}`}
                      {c.due_date && c.due_date !== c.completed_on && (
                        <> · prévu le {formatFrenchWeekdayDate(c.due_date)}</>
                      )}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
