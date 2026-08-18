import { formatMinutes } from "@/lib/format";

export function ProgressHeader({
  doneCount,
  pendingCount,
  pendingMinutes,
}: {
  doneCount: number;
  pendingCount: number;
  pendingMinutes: number;
}) {
  const total = doneCount + pendingCount;
  if (total === 0) return null;

  const percent = Math.round((doneCount / total) * 100);

  let message: string;
  if (pendingCount === 0) {
    message = "Toutes les tâches sont faites aujourd'hui 🎉";
  } else if (pendingCount === 1) {
    message = "Une dernière tâche !";
  } else {
    message = `${doneCount}/${total} tâches faites`;
  }

  return (
    <div className="mb-5 rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">{message}</p>
        {pendingMinutes > 0 && (
          <p className="text-xs text-muted">≈ {formatMinutes(pendingMinutes)} restantes</p>
        )}
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
        <div
          className="h-full rounded-full bg-success transition-all duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
