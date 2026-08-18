"use client";

export const TASK_COMPLETED_EVENT = "task-completed";

export function celebrateTaskCompletion(taskName: string) {
  window.dispatchEvent(
    new CustomEvent(TASK_COMPLETED_EVENT, { detail: { taskName } })
  );

  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(60);
  }

  playSuccessChime();
}

/**
 * Petit son "ding" synthétisé (deux notes montantes), pour ne dépendre
 * d'aucun fichier audio externe. Silencieux si l'API n'est pas disponible
 * ou si le navigateur bloque l'audio (pas d'interaction préalable) — on
 * échoue sans bruit plutôt que de faire planter quoi que ce soit.
 */
function playSuccessChime() {
  try {
    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();

    const notes: [number, number][] = [
      [880, 0],
      [1318.5, 0.09],
    ];

    for (const [frequency, startOffset] of notes) {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      oscillator.connect(gain);
      gain.connect(ctx.destination);

      const start = ctx.currentTime + startOffset;
      const end = start + 0.16;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.15, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, end);

      oscillator.start(start);
      oscillator.stop(end + 0.02);
    }

    setTimeout(() => ctx.close(), 500);
  } catch {
    // Audio non disponible : tant pis, ce n'est qu'une petite touche.
  }
}
