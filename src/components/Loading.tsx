import { useRetrying } from "../api";

/** Ruedita de carga con texto, para cuando todavía no llegaron los datos. */
export function Loading({ label = "Cargando…", className = "" }: { label?: string; className?: string }) {
  return (
    <p className={`loading muted ${className}`} role="status">
      <span className="spinner" aria-hidden="true" />
      {label}
    </p>
  );
}

/**
 * Aviso chico abajo a la derecha mientras alguna lectura está reintentando
 * (la base o Drive que no respondieron a la primera). Desaparece solo cuando responde.
 */
export function RetryBadge() {
  const retrying = useRetrying();
  if (!retrying) return null;
  return (
    <div className="retry-badge" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      Reconectando…
    </div>
  );
}
