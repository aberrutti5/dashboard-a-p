/**
 * Las cuatro bandas del logo de Onda estudio, cada una con una sola onda (las mismas del ícono de la pestaña,
 * en index.html): cian, magenta, amarillo y negro, una debajo de la otra.
 */
export function OndaMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="3 3 26 26" aria-hidden="true">
      <path className="band c" d="M3 12C9 12 11 3 16 3S23 12 29 12V29H3Z" fill="#00AEEF" />
      <path className="band m" d="M3 17C9 17 11 9 16 9S23 17 29 17V29H3Z" fill="#EC008C" />
      <path className="band y" d="M3 22C9 22 11 15 16 15S23 22 29 22V29H3Z" fill="#FFF200" />
      <path className="band k" d="M3 25C9 25 11 20 16 20S23 25 29 25V29H3Z" fill="#1A1A1A" />
    </svg>
  );
}
