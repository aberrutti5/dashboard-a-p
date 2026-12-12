import { useEffect, useRef } from "react";

// Cuándo volver a pedir los datos sin que nadie recargue la página:
// al volver a la pestaña, al recuperar la conexión y cada cierto tiempo mientras la pestaña está a la vista.

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

if (typeof window !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") emit();
  });
  window.addEventListener("focus", emit);
  window.addEventListener("online", emit);
}

const visible = () => typeof document === "undefined" || document.visibilityState === "visible";

/**
 * Llama a `fn` cada `everyMs` con la pestaña a la vista, y al volver a ella o a tener conexión.
 * Nunca más seguido que `minGapMs` (al volver a la pestaña llegan varios avisos juntos).
 */
export function useRefresh(fn: () => void, everyMs: number, minGapMs = 15_000) {
  const latest = useRef(fn);
  latest.current = fn;

  useEffect(() => {
    let last = Date.now();
    const run = () => {
      if (!visible() || Date.now() - last < minGapMs) return;
      last = Date.now();
      latest.current();
    };
    listeners.add(run);
    const timer = setInterval(run, everyMs);
    return () => {
      listeners.delete(run);
      clearInterval(timer);
    };
  }, [everyMs, minGapMs]);
}

/** Cada cuánto se actualizan los datos del tablero y los de Drive. */
export const REFRESH = { api: 60_000, drive: 5 * 60_000 };
