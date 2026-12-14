import { useEffect, useState } from "react";

/** Cuánto dura la entrada (tiene que coincidir con shore-tide en styles.css). */
const DURATION = 4600;

/**
 * Borde con cimas redondeadas, como el logo de Estudio Cima: un tramo plano y una cima suave,
 * repetido cada 720 de ancho, así correrlo -50% no deja salto.
 */
function band(y: number, height: number) {
  let d = `M0 ${y}`;
  for (let x = 0; x < 2880; x += 720) {
    const top = y - height;
    d += ` L${x + 150} ${y} C${x + 270} ${y} ${x + 290} ${top} ${x + 360} ${top}`;
    d += ` C${x + 430} ${top} ${x + 450} ${y} ${x + 570} ${y} L${x + 720} ${y}`;
  }
  return `${d} L2880 400 L0 400 Z`;
}

/** Las bandas, de adelante (la que llega primero) hacia atrás. Como en el logo, la cima se aplana hacia abajo. */
const BANDS = [
  { cls: "c", d: band(70, 64) },
  { cls: "m", d: band(150, 56) },
  { cls: "y", d: band(230, 48) },
  { cls: "k", d: band(300, 36) },
];

/**
 * Entrada: bandas con cimas en tonos neutros, en diagonal, llegan desde la esquina,
 * cubren casi toda la pantalla y se van. Va detrás del contenido y no bloquea clics.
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
