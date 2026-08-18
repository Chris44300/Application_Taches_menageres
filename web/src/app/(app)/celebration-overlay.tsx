"use client";

import { useEffect, useState } from "react";
import { TASK_COMPLETED_EVENT } from "@/lib/celebrate";

const EMOJIS = ["🎉", "✨", "👏", "🙌", "💪"];

export function CelebrationOverlay() {
  const [visible, setVisible] = useState(false);
  const [taskName, setTaskName] = useState("");
  const [emoji, setEmoji] = useState("🎉");

  useEffect(() => {
    function handle(event: Event) {
      const detail = (event as CustomEvent<{ taskName: string }>).detail;
      setTaskName(detail?.taskName ?? "");
      setEmoji(EMOJIS[Math.floor(Math.random() * EMOJIS.length)]);
      setVisible(true);
      const timer = setTimeout(() => setVisible(false), 1800);
      return () => clearTimeout(timer);
    }
    window.addEventListener(TASK_COMPLETED_EVENT, handle);
    return () => window.removeEventListener(TASK_COMPLETED_EVENT, handle);
  }, []);

  if (!visible) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
      aria-live="polite"
    >
      <div className="animate-celebrate-pop rounded-3xl bg-foreground/85 px-8 py-6 text-center shadow-xl backdrop-blur-sm">
        <p className="text-5xl">{emoji}</p>
        <p className="mt-2 text-sm font-semibold text-white">{taskName}</p>
        <p className="text-xs text-white/70">Bien joué !</p>
      </div>
    </div>
  );
}
