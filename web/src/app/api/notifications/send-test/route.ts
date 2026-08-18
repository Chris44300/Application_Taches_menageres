import { NextResponse } from "next/server";
import { requireCurrentMember } from "@/lib/current-member";
import { createClient } from "@/lib/supabase/server";
import { sendPushToSubscription } from "@/lib/push-server";

/**
 * Envoie une notification de test à la personne actuellement connectée
 * (ses propres appareils uniquement). Utilise le client Supabase normal,
 * donc RLS s'applique — aucune clé privilégiée nécessaire ici, contrairement
 * à l'envoi automatique du matin qui doit balayer tous les foyers.
 */
export async function POST() {
  const member = await requireCurrentMember();
  const supabase = await createClient();

  const { data: subscriptions, error } = await supabase
    .from("push_subscriptions")
    .select("*")
    .eq("member_id", member.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!subscriptions || subscriptions.length === 0) {
    return NextResponse.json({ error: "Aucun abonnement trouvé." }, { status: 404 });
  }

  const results = await Promise.all(
    subscriptions.map((sub) =>
      sendPushToSubscription(sub, {
        title: "Tâches ménagères",
        body: `Test réussi, ${member.displayName} ! Les notifications fonctionnent. 🎉`,
      })
    )
  );

  const expiredEndpoints = subscriptions
    .filter((_, i) => !results[i].ok && (results[i] as { expired: boolean }).expired)
    .map((s) => s.endpoint);

  if (expiredEndpoints.length > 0) {
    await supabase.from("push_subscriptions").delete().in("endpoint", expiredEndpoints);
  }

  const anySuccess = results.some((r) => r.ok);
  if (!anySuccess) {
    return NextResponse.json({ error: "Échec de l'envoi." }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
