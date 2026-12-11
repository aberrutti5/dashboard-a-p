import { useAuth } from "../auth";
import { DRIVE_OFF } from "../drive";

/** Muestra el error de Drive o, si no se conectó Google, el botón para conectarlo. */
export default function DriveError({ error }: { error: string | null }) {
  const { signInGoogle, googleAvailable } = useAuth();
  if (!error) return null;
  if (error !== DRIVE_OFF) return <p className="alert">{error}</p>;
  return (
    <div className="drive-off">
      <p className="muted small">Para ver Drive acá hay que conectar Google (solo lectura, dura una hora).</p>
      {googleAvailable && <button className="btn" onClick={signInGoogle}>Conectar Google Drive</button>}
    </div>
  );
}
