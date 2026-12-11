import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useAuth } from "../auth";
import { DEMO } from "../config";
import { personName } from "../types";

type Options = { password: boolean; google: boolean; team: string[] };

export default function Login({ message, action }: { message?: string; action?: ReactNode }) {
  const { signInPassword, signInGoogle, googleAvailable, error: googleError } = useAuth();
  const [options, setOptions] = useState<Options | null>(null);
  const [member, setMember] = useState<string>("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (DEMO) {
      setOptions({ password: true, google: true, team: ["agustin", "pancho"] });
      setMember("agustin");
      return;
    }
    fetch("/api/login")
      .then((r) => r.json())
      .then((o: Options) => {
        setOptions(o);
        if (o.team.length) setMember((m) => m || o.team[0]);
      })
      .catch(() => setError("No se pudo conectar con el servidor."));
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signInPassword(member, password);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const shown = message || error || googleError;

  return (
    <div className="center">
      <div className="card login">
        <span className="logo big">AP</span>
        <h1>Dashboard</h1>
        <p className="muted">Tareas, respuestas del cotizador y contextos de Agustín y Pancho.</p>
        {shown && <p className="alert">{shown}</p>}
        {action}

        {options?.password && (
          <form className="login-form" onSubmit={submit}>
            <div className="segmented" role="radiogroup" aria-label="¿Quién sos?">
              {options.team.map((id) => (
                <button type="button" key={id} role="radio" aria-checked={member === id} className={member === id ? "on" : ""} onClick={() => setMember(id)}>
                  {personName(id)}
                </button>
              ))}
            </div>
            <label>
              Contraseña
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required autoFocus />
            </label>
            <button className="btn primary" disabled={busy || !password || !member}>
              {busy ? "Entrando…" : member ? `Entrar como ${personName(member)}` : "Elegí quién sos"}
            </button>
          </form>
        )}
        {options && !options.password && (
          <p className="alert">
            Falta configurar <code>DASHBOARD_PASSWORD</code> en Vercel para entrar con contraseña.
          </p>
        )}

        {options?.google && googleAvailable && (
          <>
            {options.password && <p className="muted small">o</p>}
            <button className="btn" onClick={signInGoogle}>Entrar con Google</button>
          </>
        )}
      </div>
    </div>
  );
}
