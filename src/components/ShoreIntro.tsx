import { useEffect, useState } from "react";

/** Cuánto dura la ola de entrada (tiene que coincidir con shore-tide en styles.css). */
const DURATION = 4600;

/** Borde de ola que se repite cada 720 de ancho, así correrlo -50% no deja salto. */
function band(y: number, amplitude: number) {
  let d = `M0 ${y}`;
  for (let x = 0; x < 2880; x += 720) d += ` Q ${x + 180} ${y - amplitude} ${x + 360} ${y} T ${x + 720} ${y}`;
  return `${d} L2880 400 L0 400 Z`;
}

/** Las bandas del logo, de adelante (la que llega primero) hacia atrás: cian, magenta, amarillo y negro. */
const BANDS = [
  { cls: "c", d: band(24, 18) },
  { cls: "m", d: band(110, 18) },
  { cls: "y", d: band(196, 18) },
  { cls: "k", d: band(282, 18) },
];

/**
 * Orilla de entrada: las bandas de olas del logo, en diagonal, llegan desde la esquina,
 * cubren casi toda la pantalla y se retiran. Va detrás del contenido y no bloquea clics.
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
        <svg className="shore-bands" viewBox="0 0 2880 400" preserveAspectRatio="none">
          {BANDS.map((b) => <path key={b.cls} className={b.cls} d={b.d} />)}
          <path className="edge" d={BANDS[0].d.replace(/ L2880 400 L0 400 Z$/, "")} />
        </svg>
      </div>
    </div>
  );
}
