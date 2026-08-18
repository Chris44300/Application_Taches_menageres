"use client";

import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // L'installation en PWA reste possible sans service worker actif sur
        // la plupart des navigateurs récents ; on ignore silencieusement.
      });
    }
  }, []);

  return null;
}
