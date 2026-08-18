import webpush from "web-push";

let configured = false;
function ensureConfigured() {
  if (configured) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT!,
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  );
  configured = true;
}

export interface StoredSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/**
 * Envoie une notification push à un abonnement. Retourne `expired: true`
 * quand le navigateur a révoqué l'abonnement (404/410) — dans ce cas,
 * l'appelant doit le supprimer de la base pour ne pas réessayer en vain.
 */
export async function sendPushToSubscription(
  subscription: StoredSubscription,
  payload: { title: string; body: string; url?: string }
): Promise<{ ok: true } | { ok: false; expired: boolean; message: string }> {
  ensureConfigured();
  try {
    await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      },
      JSON.stringify(payload)
    );
    return { ok: true };
  } catch (err) {
    const statusCode = (err as { statusCode?: number }).statusCode;
    return {
      ok: false,
      expired: statusCode === 404 || statusCode === 410,
      message: err instanceof Error ? err.message : "Erreur d'envoi",
    };
  }
}
