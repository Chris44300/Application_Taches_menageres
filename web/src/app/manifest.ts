import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tâches ménagères",
    short_name: "Tâches",
    description: "Organisateur de tâches ménagères pour la maison",
    start_url: "/",
    display: "standalone",
    // Fond de l'écran de démarrage uniquement (avant que l'appli ne soit
    // chargée) — assorti au bleu dominant de la nouvelle icône pour que le
    // carré de l'icône se fonde dans le fond plutôt que de trancher sur du
    // blanc. `theme_color`, lui, reste le bleu pastel de l'appli : c'est
    // lui qui teinte la barre d'état PENDANT l'usage, et doit rester
    // cohérent avec l'interface claire de l'appli, pas avec l'icône.
    background_color: "#2f6fef",
    theme_color: "#4f8fe0",
    lang: "fr",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
