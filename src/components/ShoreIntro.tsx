import { useEffect, useState } from "react";

/** Cuánto dura la ola de entrada (tiene que coincidir con shore-tide en styles.css). */
const DURATION = 4200;

/** Línea de orilla suave: se repite cada 720 de ancho, así correrla -50% no deja salto. */
function line(y: number, amplitude: number) {
  let d = `M0 ${y}`;
  for (let x = 0; x < 2880; x += 720) d += ` Q ${x + 180} ${y - amplitude} ${x + 360} ${y} T ${x + 720} ${y}`;
  return d;
}

const SHORE = line(12, 6);

/**
 * Orilla minimalista en diagonal: una línea fina de espuma, dos más tenues detrás y un velo de agua,
 * que entran por la esquina de abajo, llegan hasta la mitad y se retiran. Va detrás del contenido.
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
      <div className="shore-tide">
        <svg className="shore-lines" viewBox="0 0 2880 120" preserveAspectRatio="none">
          <path className="water" d={`${SHORE} L2880 120 L0 120 Z`} />
          <path className="l3" d={line(78, 4)} />
          <path className="l2" d={line(44, 5)} />
          <path className="l1" d={SHORE} />
        </svg>
      </div>
    </div>
  );
}
