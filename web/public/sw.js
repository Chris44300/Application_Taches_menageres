// Service worker minimal : sert uniquement à rendre l'application installable
// sur téléphone (critère technique des navigateurs). Pas de cache hors-ligne
// pour cette première version, volontairement (voir README) — chaque requête
// part simplement sur le réseau comme si le service worker n'existait pas.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Intentionnellement vide : laisse le navigateur gérer la requête normalement.
});
