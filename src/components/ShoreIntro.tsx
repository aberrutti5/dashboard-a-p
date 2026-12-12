import { useEffect, useState } from "react";

/** Cuánto dura la ola de entrada (tiene que coincidir con shore-tide en styles.css). */
const DURATION = 4200;

/** Una ola: senoide que se repite cada 720 de ancho, así correrla -50% no deja salto. */
function wave(amplitude: number, base: number) {
  let d = `M0 ${base}`;
  for (let x = 0; x < 2880; x += 720) {
    d += ` Q ${x + 180} ${base - amplitude} ${x + 360} ${base} T ${x + 720} ${base}`;
  }
  return `${d} L2880 240 L0 240 Z`;
}

const LAYERS = [
  { cls: "far", d: wave(26, 70) },
  { cls: "mid", d: wave(20, 105) },
  { cls: "near", d: wave(16, 140) },
];

/**
 * Olas que suben desde abajo, rompen en la orilla y se retiran, detrás de todo el contenido.
 * Se ve al entrar o recargar el dashboard. Con «reducir movimiento» no aparece.
 */
export function ShoreIntro() {
  const [done, setDone] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setDone(true), DURATION);
    return () => clearTimeout(t);
  }, [done]);

  if (done) return null;
  return (
    <div className="shore" aria-hidden="true">
      <div className="shore-sand" />
      <div className="shore-tide">
        {LAYERS.map((l) => (
          <svg key={l.cls} className={`shore-wave ${l.cls}`} viewBox="0 0 2880 240" preserveAspectRatio="none">
            <path d={l.d} />
          </svg>
        ))}
        <svg className="shore-wave foam" viewBox="0 0 2880 240" preserveAspectRatio="none">
          <path d={LAYERS[2].d} />
        </svg>
      </div>
    </div>
  );
}
