"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ redirectTo }: { redirectTo: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setStatus("loading");
    setErrorMessage(null);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/confirm?next=${encodeURIComponent(
          redirectTo
        )}`,
      },
    });

    if (error) {
      setStatus("error");
      setErrorMessage(error.message);
      return;
    }
    setStatus("sent");
  }

  if (status === "sent") {
    return (
      <div className="rounded-xl bg-success-soft px-4 py-4 text-center text-success">
        <p className="font-medium">Email envoyé !</p>
        <p className="mt-1 text-sm">
          Ouvrez le lien reçu à <strong>{email}</strong> pour vous connecter.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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

      {status === "error" && (
        <p className="text-sm text-warning">{errorMessage}</p>
      )}

      <button
        type="submit"
        disabled={status === "loading"}
        className="w-full rounded-xl bg-primary px-4 py-3.5 text-base font-semibold text-primary-foreground shadow-sm transition active:scale-[0.98] disabled:opacity-60"
      >
        {status === "loading" ? "Envoi en cours..." : "Recevoir mon lien de connexion"}
      </button>
      <p className="text-center text-xs text-muted">
        Pas de mot de passe : un lien de connexion vous sera envoyé par email.
      </p>
    </form>
  );
}
