import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildDailySummary } from "@/lib/daily-summary";
import { parisHour, todayIso } from "@/lib/dates";
import { sendPushToSubscription } from "@/lib/push-server";

const TARGET_PARIS_HOUR = 8;

/**
 * Déclenché DEUX fois par jour par Vercel Cron (voir web/vercel.json) —
 * une fois à 6h UTC, une fois à 7h UTC. C'est volontaire : un cron Vercel
 * tourne toujours en UTC, alors que l'heure de Paris passe de UTC+1
 * (hiver) à UTC+2 (été) selon le changement d'heure. Plutôt que de coder
 * en dur un seul horaire qui dériverait d'une heure la moitié de l'année,
 * on déclenche aux deux horaires UTC candidats et on ne laisse cette
 * fonction envoyer les notifications que lorsque l'heure réelle à Paris
 * est bien 8h — l'autre passage de la journée ressort donc immédiatement
 * en no-op (voir `skipped` ci-dessous).
 */
export async function GET(request: NextRequest) {
  const secret = request.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const hour = parisHour();
  if (hour !== TARGET_PARIS_HOUR) {
    return NextResponse.json({ ok: true, skipped: true, parisHour: hour });
  }

  const supabase = createAdminClient();
  const today = todayIso();

  const { data: households, error: householdsError } = await supabase
    .from("households")
    .select("id");
  if (householdsError) {
    return NextResponse.json({ error: householdsError.message }, { status: 500 });
  }

  let sent = 0;
  let expired = 0;

  for (const household of households ?? []) {
    const { data: subscriptions } = await supabase
      .from("push_subscriptions")
      .select("*")
      .eq("household_id", household.id);
    if (!subscriptions || subscriptions.length === 0) continue;

    const summary = await buildDailySummary(supabase, household.id, today);
    if (!summary) continue;

    const results = await Promise.all(
      subscriptions.map((sub) => sendPushToSubscription(sub, { ...summary, url: "/" }))
    );

    const expiredEndpoints = subscriptions
      .filter((_, i) => !results[i].ok && (results[i] as { expired: boolean }).expired)
      .map((s) => s.endpoint);
    if (expiredEndpoints.length > 0) {
      await supabase.from("push_subscriptions").delete().in("endpoint", expiredEndpoints);
      expired += expiredEndpoints.length;
    }

    sent += results.filter((r) => r.ok).length;
  }

  return NextResponse.json({ ok: true, households: households?.length ?? 0, sent, expired });
}
