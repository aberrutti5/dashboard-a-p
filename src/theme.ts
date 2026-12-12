import { useState } from "react";

// Tema: automático (sigue al sistema), claro u oscuro. Se guarda en este navegador.
// index.html lo aplica antes de cargar la app para que no parpadee.

export type Theme = "auto" | "light" | "dark";
const STORE = "dap-theme";
export const THEMES: { id: Theme; label: string }[] = [
  { id: "auto", label: "Automático" },
  { id: "light", label: "Claro" },
  { id: "dark", label: "Oscuro" },
];

function stored(): Theme {
  const v = localStorage.getItem(STORE);
  return v === "light" || v === "dark" ? v : "auto";
}

function apply(theme: Theme) {
  if (theme === "auto") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", theme);
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(stored);
  const choose = (t: Theme) => {
    if (t === "auto") localStorage.removeItem(STORE);
    else localStorage.setItem(STORE, t);
    apply(t);
    setTheme(t);
  };
  return { theme, choose };
}
