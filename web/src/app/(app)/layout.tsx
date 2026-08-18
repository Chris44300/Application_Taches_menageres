import { requireCurrentMember } from "@/lib/current-member";
import { BottomNav } from "./bottom-nav";
import { CelebrationOverlay } from "./celebration-overlay";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Vérifie qu'on a bien une personne authentifiée ET rattachée à un foyer
  // (le proxy vérifie déjà l'authentification, ceci vérifie le rattachement).
  await requireCurrentMember();

  return (
    <div className="flex min-h-screen flex-col">
      <div className="mx-auto w-full max-w-lg flex-1 pb-4">{children}</div>
      <BottomNav />
      <CelebrationOverlay />
    </div>
  );
}
