import { useEffect, useState } from "react";

/** Cuánto dura la entrada (tiene que coincidir con shore-tide en styles.css). */
const DURATION = 4600;

/**
 * Borde con la curva del logo de Estudio Cima: una sola cima suave en el centro de la pantalla,
 * que baja de a poco hacia los costados.
 */
function band(y: number, height: number) {
  const top = y - height;
  return `M0 ${y} C360 ${y} 560 ${top} 720 ${top} C880 ${top} 1080 ${y} 1440 ${y} L1440 400 L0 400 Z`;
}

/** Las bandas, de arriba (la que llega primero) hacia abajo. Como en el logo, la cima se aplana hacia abajo. */
const BANDS = [
  { cls: "c", d: band(130, 120) },
  { cls: "m", d: band(205, 100) },
  { cls: "y", d: band(280, 80) },
  { cls: "k", d: band(350, 58) },
];

/**
 * Entrada: las bandas del logo, en tonos neutros, suben desde abajo con la curva de la cima,
 * cubren casi toda la pantalla y bajan. Va detrás del contenido y no bloquea clics.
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
        <svg className="shore-bands" viewBox="0 0 1440 400" preserveAspectRatio="none">
          {BANDS.map((b) => <path key={b.cls} className={b.cls} d={b.d} />)}
          <path className="edge" d={BANDS[0].d.replace(/ L1440 400 L0 400 Z$/, "")} />
        </svg>
      </div>
    </div>
  );
}
