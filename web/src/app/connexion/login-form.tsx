"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

type Step = "email" | "code";

/**
 * Connexion par CODE reçu par email (6 chiffres), saisi directement dans
 * l'appli — plutôt qu'un lien à cliquer.
 *
 * Pourquoi : sur iPhone, un lien de connexion pose deux problèmes qui
 * n'existent pas sur Android/Chrome :
 *  1. Apple Mail "Protection de la vie privée" pré-visite les liens des
 *     emails pour les scanner AVANT même que la personne ne clique dessus.
 *     Comme un lien de connexion Supabase n'est utilisable qu'une seule
 *     fois, ce pré-chargement automatique le rend invalide avant le vrai
 *     clic ("lien invalide").
 *  2. Une appli ajoutée à l'écran d'accueil (PWA) a son propre espace de
 *     stockage sur iOS, séparé de Safari. Cliquer le lien reçu par email
 *     ouvre Safari (pas l'appli installée) : la session s'établit dans
 *     Safari, jamais dans l'appli elle-même, qui redemande donc de se
 *     reconnecter à chaque ouverture.
 * Un code tapé à la main, sans jamais quitter l'appli, évite les deux.
 */
export function LoginForm({ redirectTo }: { redirectTo: string }) {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function sendCode(targetEmail: string) {
    setStatus("loading");
    setErrorMessage(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({ email: targetEmail });
    if (error) {
      setStatus("error");
      setErrorMessage(error.message);
      return false;
    }
    setStatus("idle");
    return true;
  }

  async function handleEmailSubmit(event: FormEvent) {
    event.preventDefault();
    if (await sendCode(email)) setStep("code");
  }

  async function handleCodeSubmit(event: FormEvent) {
    event.preventDefault();
    setStatus("loading");
    setErrorMessage(null);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: "email" });
    if (error) {
      setStatus("error");
      setErrorMessage("Code incorrect ou expiré. Vérifiez les chiffres ou demandez-en un nouveau.");
      return;
    }
    // Navigation complète (pas router.push) pour que les composants serveur
    // relisent bien la session tout juste posée dans les cookies.
    window.location.href = redirectTo;
  }

  if (step === "code") {
    return (
      <form onSubmit={handleCodeSubmit} className="space-y-4">
        <div className="rounded-xl bg-success-soft px-4 py-3 text-sm text-success">
          Code envoyé à <strong>{email}</strong>. Il arrive en général en quelques secondes.
        </div>

        <div>
          <label htmlFor="code" className="mb-1.5 block text-sm font-medium text-foreground">
            Code reçu par email
          </label>
          <input
            id="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
            className="w-full rounded-xl border border-border bg-surface px-4 py-3.5 text-center text-lg tracking-[0.3em] text-foreground outline-none focus:border-primary"
          />
        </div>

        {status === "error" && <p className="text-sm text-warning">{errorMessage}</p>}

        <button
          type="submit"
          disabled={status === "loading" || !code.trim()}
          className="w-full rounded-xl bg-primary px-4 py-3.5 text-base font-semibold text-primary-foreground shadow-sm transition active:scale-[0.98] disabled:opacity-60"
        >
          {status === "loading" ? "Vérification..." : "Se connecter"}
        </button>

        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setCode("");
              setStatus("idle");
              setErrorMessage(null);
            }}
            className="text-muted underline decoration-dotted"
          >
            Changer d&apos;email
          </button>
          <button
            type="button"
            onClick={() => sendCode(email)}
            disabled={status === "loading"}
            className="text-primary underline decoration-dotted disabled:opacity-60"
          >
            Renvoyer le code
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleEmailSubmit} className="space-y-4">
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-foreground">
          Votre email
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="vous@exemple.com"
          className="w-full rounded-xl border border-border bg-surface px-4 py-3.5 text-base text-foreground outline-none focus:border-primary"
        />
      </div>

      {status === "error" && <p className="text-sm text-warning">{errorMessage}</p>}

      <button
        type="submit"
        disabled={status === "loading"}
        className="w-full rounded-xl bg-primary px-4 py-3.5 text-base font-semibold text-primary-foreground shadow-sm transition active:scale-[0.98] disabled:opacity-60"
      >
        {status === "loading" ? "Envoi en cours..." : "Recevoir mon code de connexion"}
      </button>
      <p className="text-center text-xs text-muted">
        Pas de mot de passe : un code à 6 chiffres vous sera envoyé par email.
      </p>
    </form>
  );
}
