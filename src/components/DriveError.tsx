/** Muestra el error al leer Drive. */
export default function DriveError({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="alert">{error}</p>;
}
