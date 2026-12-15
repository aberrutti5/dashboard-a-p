import { useEffect, useState } from "react";
import { CimaMark } from "./CimaMark";

/** Cuánto dura la entrada (tiene que coincidir con los tiempos de .intro en styles.css). */
const DURATION = 2900;

/**
 * Capas que se abren desde el logo, de la de arriba (se abre primero) a la de abajo.
 * Desde el centro se ve: dashboard, negro, amarillo, magenta, cian y el fondo, como ondas que salen del logo.
 */
const LAYERS = ["k", "y", "m", "c", "bg"] as const;

/**
 * Entrada: el logo de Estudio Cima llega desde la esquina de arriba (donde queda el logo del dashboard)
 * con una curva, pierde los colores y se cae (murió: estamos eligiendo otro nombre), y detrás se abren
 * capas con los colores del logo que descubren el dashboard.
 * Va encima de todo pero es opaca: el texto queda tapado o se ve entero, nunca a medias.
 * No bloquea clics. Con «reducir movimiento» no aparece.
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
    <div className="intro" aria-hidden="true">
      {LAYERS.map((l) => <div key={l} className={`intro-layer ${l}`} />)}
      <div className="intro-fly-x">
        <div className="intro-fly-y">
          <CimaMark className="intro-mark" />
        </div>
      </div>
    </div>
  );
}
