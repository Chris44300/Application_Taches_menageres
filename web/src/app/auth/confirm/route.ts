import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Point d'arrivée du lien de connexion reçu par email (magic link).
 *
 * Selon la configuration du projet Supabase, le clic peut arriver ici de
 * deux façons différentes :
 *  - directement avec `token_hash` + `type` (lien pointant sur notre site) ;
 *  - via la page de vérification hébergée par Supabase elle-même, qui
 *    redirige ensuite ici avec un paramètre `code` (flux PKCE).
 * On gère les deux pour ne pas dépendre du modèle d'email exact du projet.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/";

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      redirect(next);
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      redirect(next);
    }
  }

  redirect("/connexion?erreur=lien-invalide");
}
