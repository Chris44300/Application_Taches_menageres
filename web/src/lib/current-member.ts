import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface CurrentMember {
  id: string;
  householdId: string;
  displayName: string;
  email: string | null;
}

/**
 * Récupère la personne connectée (son compte auth + sa ligne "members").
 * Redirige vers /connexion si personne n'est authentifié, et vers un écran
 * d'attente si le compte existe mais n'a pas encore été rattaché à un foyer
 * (cas d'un email qui s'est connecté avant d'avoir été ajouté par un autre
 * membre du foyer dans Paramètres).
 */
export async function requireCurrentMember(): Promise<CurrentMember> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/connexion");
  }

  const { data: member } = await supabase
    .from("members")
    .select("id, household_id, display_name, email")
    .eq("auth_user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (!member) {
    redirect("/connexion?erreur=compte-non-rattache");
  }

  return {
    id: member.id,
    householdId: member.household_id,
    displayName: member.display_name,
    email: member.email,
  };
}
