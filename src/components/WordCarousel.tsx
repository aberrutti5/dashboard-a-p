import { useEffect, useRef } from "react";

/**
 * Carrusel de palabras al azar, para ver si se nos cae alguna idea de nombre.
 * Las palabras salen del Wikcionario en español (sobre todo sustantivos, algunos adjetivos; sin apellidos ni nombres propios),
 * pedidas directo desde el navegador. Pasan todo el tiempo; con el mouse encima se frena,
 * y un clic abre la definición.
 */

const API =
  "https://es.wiktionary.org/w/api.php?action=query&generator=random&grnnamespace=0&grnlimit=500" +
  "&prop=categories&clcategories=Categor%C3%ADa:ES:Sustantivos%7CCategor%C3%ADa:ES:Adjetivos" +
  "&cllimit=max&format=json&formatversion=2&origin=*";

/** Para cuando el Wikcionario no responde (sin internet, o en el modo demo si falla). */
const FALLBACK = [
  "marea", "faro", "brújula", "trama", "cauce", "orilla", "cima", "eco", "brasa", "telar", "ancla", "vértigo",
  "lumbre", "rumbo", "semilla", "colmena", "atlas", "nido", "chispa", "puente", "taller", "aurora", "bruma", "hilo",
];

/** Qué parte de los adjetivos que llegan se muestra (los sustantivos se muestran todos). */
const ADJECTIVE_SHARE = 0.2;

/** Velocidad en píxeles por segundo. */
const SPEED = 45;

async function fetchWords(): Promise<string[]> {
  const r = await fetch(API);
  if (!r.ok) throw new Error(String(r.status));
  const d = await r.json();
  const pages: { title: string; categories?: { title: string }[] }[] = d?.query?.pages ?? [];
  return pages
    // Más sustantivos que adjetivos: entran todos los sustantivos y solo una parte de los adjetivos.
    .filter((p) => {
      const cats = p.categories ?? [];
      if (cats.some((c) => c.title.endsWith("Sustantivos"))) return true;
      return cats.length > 0 && Math.random() < ADJECTIVE_SHARE;
    })
    .map((p) => p.title)
    // Solo palabras sueltas en minúscula: deja afuera apellidos, siglas y frases.
    .filter((w) => /^[a-záéíóúüñ]{3,14}$/.test(w));
}

function shuffle<T>(a: T[]) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function WordCarousel() {
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const queue: string[] = [];
    let loading = false;
    let stopped = false;
    let paused = false;
    // Arranca lleno: las primeras palabras ya ocupan todo el ancho.
    let x = 0;
    let last = performance.now();
    let frame = 0;

    const refill = async () => {
      if (loading) return;
      loading = true;
      try {
        const words = await fetchWords();
        queue.push(...(words.length ? words : shuffle([...FALLBACK])));
      } catch {
        queue.push(...shuffle([...FALLBACK]));
      } finally {
        loading = false;
      }
    };

    const add = () => {
      const w = queue.shift();
      if (!w) return false;
      const a = document.createElement("a");
      // Algunas en cursiva, fijo por palabra (con nth-child cambiarían al salir la primera).
      a.className = Math.random() < 0.35 ? "word it" : "word";
      a.textContent = w;
      a.href = `https://es.wiktionary.org/wiki/${encodeURIComponent(w)}`;
      a.target = "_blank";
      a.rel = "noreferrer";
      a.title = "Ver la definición";
      el.appendChild(a);
      return true;
    };

    const tick = (now: number) => {
      const dt = Math.min(now - last, 100) / 1000;
      last = now;
      if (!paused && el.childElementCount) x -= SPEED * dt;
      // Saca la primera palabra cuando ya salió por la izquierda.
      const first = el.firstElementChild as HTMLElement | null;
      if (first && x + first.offsetWidth < 0) {
        x += first.offsetWidth;
        first.remove();
      }
      // Agrega palabras hasta llenar el ancho más un margen.
      const width = el.parentElement!.clientWidth;
      while (x + el.scrollWidth < width + 300 && add()) { /* llenar */ }
      if (queue.length < 15) refill();
      el.style.transform = `translateX(${x}px)`;
      if (!stopped) frame = requestAnimationFrame(tick);
    };

    const enter = () => (paused = true);
    const leave = () => (paused = false);
    el.addEventListener("mouseenter", enter);
    el.addEventListener("mouseleave", leave);
    refill();
    frame = requestAnimationFrame(tick);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      el.removeEventListener("mouseenter", enter);
      el.removeEventListener("mouseleave", leave);
      el.replaceChildren();
    };
  }, []);

  return (
    <section className="words" aria-label="Palabras al azar del diccionario">
      <div className="words-track" ref={track} />
    </section>
  );
}
