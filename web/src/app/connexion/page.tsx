import { LoginForm } from "./login-form";

const ERROR_MESSAGES: Record<string, string> = {
  "lien-invalide": "Ce lien de connexion n'est plus valide. Demandez-en un nouveau ci-dessous.",
  "compte-non-rattache":
    "Votre compte n'est pas encore rattaché à un foyer. Demandez à un membre du foyer de vous ajouter dans Paramètres > Personnes.",
};

export default async function ConnexionPage({
  searchParams,
}: PageProps<"/connexion">) {
  const params = await searchParams;
  const erreurCode = typeof params.erreur === "string" ? params.erreur : undefined;
  const suite = typeof params.suite === "string" ? params.suite : "/";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 h-16 w-16 overflow-hidden rounded-2xl shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/icon-192.png" alt="" className="h-full w-full" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Tâches ménagères</h1>
          <p className="mt-1 text-muted">Connectez-vous pour accéder au foyer</p>
        </div>

        {erreurCode && (
          <div className="mb-6 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">
            {ERROR_MESSAGES[erreurCode] ?? "Une erreur est survenue, réessayez."}
          </div>
        )}

        <LoginForm redirectTo={suite} />
      </div>
    </main>
  );
}
