import type { ReactNode } from "react";
import { authReady, useAuth } from "../auth";

export default function Login({ message, action }: { message?: string; action?: ReactNode }) {
  const { signIn, error } = useAuth();
  return (
    <div className="center">
      <div className="card login">
        <span className="logo big">AP</span>
        <h1>Dashboard</h1>
        <p className="muted">Tareas, respuestas del cotizador y contextos de Agustín y Pancho.</p>
        {!authReady() ? (
          <p className="alert">
            Falta configurar <code>VITE_GOOGLE_CLIENT_ID</code>. Seguí los pasos de <code>SETUP.md</code>.
          </p>
        ) : (
          <>
            {(message || error) && <p className="alert">{message || error}</p>}
            {action ?? (
              <button className="btn primary" onClick={signIn}>
                Entrar con Google
              </button>
            )}
            <p className="muted small">Pide permiso para leer Drive, para mostrar la carpeta «ideas» y los contextos.</p>
          </>
        )}
      </div>
    </div>
  );
}
