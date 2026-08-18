import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

/**
 * Client Supabase "administrateur", qui contourne RLS.
 *
 * À N'UTILISER QUE dans la tâche planifiée d'envoi des notifications du
 * matin (voir app/api/notifications/send-daily/route.ts) : c'est le seul
 * endroit de l'application qui doit lire les données de TOUS les foyers en
 * une fois, sans utilisateur connecté pour les authentifier (Vercel Cron
 * n'est "personne"). Partout ailleurs dans l'appli, le client normal
 * (src/lib/supabase/server.ts ou client.ts), qui respecte RLS, est utilisé.
 *
 * Nécessite SUPABASE_SECRET_KEY (Project Settings > API > Secret keys dans
 * Supabase — jamais NEXT_PUBLIC_, jamais commité). Sans cette variable,
 * cette fonction lève une erreur explicite plutôt que d'échouer en silence.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      "SUPABASE_SECRET_KEY manquante : l'envoi automatique des notifications du matin " +
        "ne peut pas fonctionner sans elle (voir web/README.md)."
    );
  }

  return createSupabaseClient<Database>(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
