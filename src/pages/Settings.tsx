import { useState, type FormEvent } from "react";
import { useMe } from "../App";
import { useApi } from "../api";
import { useAuth } from "../auth";
import { personName } from "../types";

export default function Settings() {
  const { me } = useMe();
  const { driveToken, signInGoogle, googleAvailable } = useAuth();

  return (
    <div className="page">
      <header className="page-head">
        <h1>Ajustes</h1>
        <p className="muted">Cuenta de {personName(me.id)}.</p>
      </header>
      <ChangePassword />
      <section className="card settings-card">
        <h2>Google Drive</h2>
        <p className="muted small">Solo hace falta para ver los contextos y la carpeta «ideas» dentro del dashboard. Es de solo lectura y dura una hora.</p>
        {driveToken ? (
          <p>Conectado.</p>
        ) : googleAvailable ? (
          <button className="btn" onClick={signInGoogle}>Conectar Google Drive</button>
        ) : (
          <p className="muted small">El login de Google no está disponible en este momento.</p>
        )}
      </section>
    </div>
  );
}

function ChangePassword() {
  const { me, refreshMe } = useMe();
  const api = useApi();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (next !== repeat) return setStatus({ ok: false, text: "Las dos contraseñas nuevas no coinciden." });
    setBusy(true);
    try {
      await api("password", { method: "POST", body: { current, next } });
      setStatus({ ok: true, text: "Listo: la contraseña quedó cambiada." });
      setCurrent("");
      setNext("");
      setRepeat("");
      refreshMe();
    } catch (err) {
      setStatus({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card settings-card" onSubmit={submit}>
      <h2>Cambiar contraseña</h2>
      {me.initialPassword && <p className="alert">Todavía usás la contraseña inicial (0000). Cambiala para que nadie más pueda entrar como vos.</p>}
      <label>Contraseña actual
        <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
      </label>
      <label>Contraseña nueva (mínimo 4 caracteres)
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={4} required />
      </label>
      <label>Repetir la contraseña nueva
        <input type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" minLength={4} required />
      </label>
      {status && <p className={status.ok ? "ok-msg" : "alert"} role="status">{status.text}</p>}
      <button className="btn primary" disabled={busy}>{busy ? "Guardando…" : "Cambiar contraseña"}</button>
    </form>
  );
}
