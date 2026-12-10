export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "";
export const FORM_URL = import.meta.env.VITE_FORM_URL ?? "";

/** Modo demo: datos de ejemplo, sin Google ni base de datos. Solo en desarrollo (npm run dev → /?demo). */
export const DEMO = import.meta.env.DEV && new URLSearchParams(location.search).has("demo");

export const DRIVE = {
  ideas: "10Z9V210C-YLHU3llh3uWoNkGmwiIxj7T",
  paginasWeb: "1LTEOhLEE_Ju78jINkPxXWW6dcyaQ-_JA",
  ragdollBowling: "107lVG4OIXHmFZS30coqDeLpvvP1-yKW7",
};

export const folderUrl = (id: string) => `https://drive.google.com/drive/folders/${id}`;

export const LINKS = [
  { label: "Carpeta «ideas»", url: folderUrl(DRIVE.ideas), hint: "Drive" },
  { label: "Carpeta «paginas-web»", url: folderUrl(DRIVE.paginasWeb), hint: "Drive" },
  { label: "Carpeta «ragdoll-bowling»", url: folderUrl(DRIVE.ragdollBowling), hint: "Drive" },
  { label: "Repo del cotizador", url: "https://github.com/aberrutti5/cotizador-paginas-web", hint: "GitHub" },
  { label: "Repo del dashboard", url: "https://github.com/aberrutti5/dashboard-a-p", hint: "GitHub" },
];

/** Contextos compartidos: se buscan por nombre en su carpeta (el id cambia con cada subida). */
export const CONTEXTS = [
  { key: "paginas-web", label: "Páginas web", folder: DRIVE.paginasWeb, name: "CONTEXTO-proyecto-paginas-web.md" },
  { key: "roblox", label: "Roblox", folder: DRIVE.ideas, name: "CONTEXTO-proyecto-roblox.md" },
] as const;
export type ContextKey = (typeof CONTEXTS)[number]["key"];
