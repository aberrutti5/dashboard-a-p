/**
 * Las cuatro ondas del logo de Onda estudio (las mismas del ícono de la pestaña, en index.html):
 * cian, magenta, amarillo y negro, una debajo de la otra.
 */
export function OndaMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="3 3 26 26" aria-hidden="true">
      <path className="band c" d="M3 9C7.5 6 11.5 6 16 9S24.5 12 29 9V29H3Z" fill="#00AEEF" />
      <path className="band m" d="M3 14C7.5 11 11.5 11 16 14S24.5 17 29 14V29H3Z" fill="#EC008C" />
      <path className="band y" d="M3 19C7.5 16 11.5 16 16 19S24.5 22 29 19V29H3Z" fill="#FFF200" />
      <path className="band k" d="M3 23.5C7.5 20.5 11.5 20.5 16 23.5S24.5 26.5 29 23.5V29H3Z" fill="#1A1A1A" />
    </svg>
  );
}
