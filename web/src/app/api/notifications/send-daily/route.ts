import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildDailySummary } from "@/lib/daily-summary";
import { todayIso } from "@/lib/dates";
import { sendPushToSubscription } from "@/lib/push-server";

/**
 * Déclenché une fois par jour par Vercel Cron (voir web/vercel.json).
 * Protégé par CRON_SECRET : sans le bon secret en en-tête, la requête est
 * rejetée. Utilise le client admin (voir src/lib/supabase/admin.ts) car
 * cette tâche n'a pas d'utilisateur connecté et doit lire tous les foyers.
 */
export async function GET(request: NextRequest) {
  const secret = request.headers.get("authorization")?.replace("Bearer ", "");
  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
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
