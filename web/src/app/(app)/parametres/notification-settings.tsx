"use client";

import { useEffect, useState } from "react";
import {
  getExistingSubscription,
  isPushSupported,
  isStandalone,
  serializeSubscription,
  subscribeToPush,
  unsubscribeFromPush,
} from "@/lib/push";
import { removePushSubscription, savePushSubscription } from "./actions";

type Status = "loading" | "unsupported" | "needs-install" | "off" | "on" | "busy";

export function NotificationSettings() {
  const [status, setStatus] = useState<Status>("loading");
  const [testStatus, setTestStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      if (!isPushSupported()) {
        setStatus("unsupported");
        return;
      }
      const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
      if (iOS && !isStandalone()) {
        setStatus("needs-install");
        return;
      }
      const sub = await getExistingSubscription();
      setStatus(sub ? "on" : "off");
    })();
  }, []);

  async function handleEnable() {
    setStatus("busy");
    setError("");
    try {
      const sub = await subscribeToPush();
      await savePushSubscription(serializeSubscription(sub));
      setStatus("on");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'activer les notifications.");
      setStatus("off");
    }
  }

  async function handleDisable() {
    setStatus("busy");
    try {
      const sub = await getExistingSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await unsubscribeFromPush(sub);
      }
      setStatus("off");
    } catch {
      setStatus("on");
    }
  }

  async function handleTest() {
    setTestStatus("sending");
    try {
      const res = await fetch("/api/notifications/send-test", { method: "POST" });
      if (!res.ok) throw new Error();
      setTestStatus("sent");
    } catch {
      setTestStatus("error");
    }
    setTimeout(() => setTestStatus("idle"), 2500);
  }

  if (status === "loading") return null;

  if (status === "unsupported") {
    return (
      <p className="rounded-xl border border-dashed border-border p-3 text-xs text-muted">
        Les notifications ne sont pas prises en charge par ce navigateur.
      </p>
    );
  }

  if (status === "needs-install") {
    return (
      <p className="rounded-xl border border-dashed border-border p-3 text-xs text-muted">
        Sur iPhone, installez d&apos;abord l&apos;application sur l&apos;écran d&apos;accueil
        (Partager → Sur l&apos;écran d&apos;accueil) avant d&apos;activer les notifications.
      </p>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">Rappel chaque matin</p>
          <p className="text-xs text-muted">
            {status === "on"
              ? "Activé sur cet appareil"
              : "Recevez vos tâches du jour en notification"}
          </p>
        </div>
        <button
          onClick={status === "on" ? handleDisable : handleEnable}
          disabled={status === "busy"}
          className={`rounded-full px-4 py-2 text-xs font-semibold transition disabled:opacity-60 ${
            status === "on"
              ? "bg-border text-foreground"
              : "bg-primary text-primary-foreground"
          }`}
        >
          {status === "on" ? "Désactiver" : "Activer"}
        </button>
      </div>

      {error && <p className="mt-2 text-xs text-urgent">{error}</p>}

      {status === "on" && (
        <button
          onClick={handleTest}
          disabled={testStatus === "sending"}
          className="mt-3 w-full rounded-lg border border-border py-2 text-xs font-medium text-foreground disabled:opacity-60"
        >
          {testStatus === "sending"
            ? "Envoi..."
            : testStatus === "sent"
              ? "✓ Notification envoyée"
              : testStatus === "error"
                ? "Échec de l'envoi"
                : "Envoyer une notification de test"}
        </button>
      )}
    </div>
  );
}
