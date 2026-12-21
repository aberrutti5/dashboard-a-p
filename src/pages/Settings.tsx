import { useState, type FormEvent } from "react";
import { useMe } from "../App";
import { useApi, useResource } from "../api";
import { ago } from "../format";
import { personName } from "../types";
import { VERSION } from "../version";
import { useJobs } from "../components/Jobs";
import { AiPicker, useAiChoice } from "../components/AiPicker";
import { providerName } from "../providers";

export default function Settings() {
  const { me } = useMe();

  return (
    <div className="page">
      <header className="page-head row">
        <div>
          <h1>Ajustes</h1>
          <p className="muted">Cuenta de {personName(me.id)}.</p>
        </div>
        <span className="pill version" title="Versión del dashboard">Versión {VERSION}</span>
      </header>
      <AiDefaults />
      <ChangePassword />
      <ApiKeys />
    </div>
  );
}

type ApiKey = { id: number; name: string; hint: string; created_at: string; last_used_at: string | null };

const GUIDE_URL = "https://github.com/aberrutti5/dashboard-a-p/blob/main/IA.md";

/** Claves para que la IA de cada uno (Claude Code, Codex…) maneje las tareas a su nombre. */
function ApiKeys() {
  const { me } = useMe();
  const api = useApi();
  const keys = useResource<ApiKey[]>("tokens");
  const [name, setName] = useState(me.id === "pancho" ? "Codex" : "Claude Code");
  const [created, setCreated] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const k = await api<ApiKey & { token: string }>("tokens", { method: "POST", body: { name } });
      setCreated(k.token);
      setCopied(false);
      void keys.reload();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function revoke(k: ApiKey) {
    if (!confirm(`¿Revocar la clave «${k.name}»? La IA que la use deja de tener acceso.`)) return;
    try {
      await api(`tokens?id=${k.id}`, { method: "DELETE" });
      void keys.reload();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const command = created ? `[Environment]::SetEnvironmentVariable("DASHBOARD_TOKEN", "${created}", "User")` : "";

  return (
    <section className="card settings-card">
      <h2>Claves para tu IA</h2>
      <p className="muted small">
        Con una clave, tu IA (Claude Code, Codex…) puede ver, crear, editar, asignar y borrar tareas. Lo que haga queda a tu nombre.
        Instrucciones para la IA: <a href={GUIDE_URL} target="_blank" rel="noreferrer">IA.md</a>.
      </p>

      {created && (
        <div className="new-key">
          <p><strong>Copiala ahora: no se vuelve a mostrar.</strong> Guardala en tu PC con este comando de PowerShell y reiniciá la terminal:</p>
          <pre>{command}</pre>
          <button
            className="btn"
            onClick={() => {
              void navigator.clipboard.writeText(command);
              setCopied(true);
            }}
          >
            {copied ? "Copiado" : "Copiar comando"}
          </button>
          <button className="link" onClick={() => setCreated(null)}>Ya la guardé</button>
        </div>
      )}

      <form className="key-form" onSubmit={create}>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Nombre (ej. Claude Code)" aria-label="Nombre de la clave" />
        <button className="btn primary">Crear clave</button>
      </form>
      {error && <p className="alert">{error}</p>}

      {keys.data?.length ? (
        <ul className="list">
          {keys.data.map((k) => (
            <li key={k.id}>
              <span className="grow">
                {k.name} <span className="muted small">{k.hint}</span>
              </span>
              <span className="muted small">{k.last_used_at ? `usada ${ago(k.last_used_at)}` : "sin usar"}</span>
              <button className="link" onClick={() => revoke(k)}>Revocar</button>
            </li>
          ))}
        </ul>
      ) : (
        !keys.loading && <p className="muted small">Todavía no creaste ninguna clave.</p>
      )}
    </section>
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

/** IA predeterminada de cada persona. En cada pedido se puede elegir otra sin cambiar esta. */
function AiDefaults() {
  const { me } = useMe();
  const { enabled, info, savePrefs } = useJobs();
  const [page, setPage] = useAiChoice("Generar");
  const [text, setText] = useAiChoice("Guion");
  const [state, setState] = useState("");
  if (!enabled) return null;
  async function save() {
    setState("Guardando…");
    try {
      const prefs = { ...info.prefs, provider: page.provider } as Record<string, unknown>;
      for (const [kind, c] of [["page", page], ["text", text]] as const) {
        const prev = (prefs[c.provider] as Record<string, unknown>) ?? {};
        prefs[c.provider] = { ...prev, [kind]: c.model ? { model: c.model, effort: c.effort || null } : undefined };
      }
      await savePrefs(prefs as never);
      setState("Guardado");
    } catch (e) { setState((e as Error).message); }
  }
  return (
    <section className="card settings-card">
      <h2>Inteligencia artificial</h2>
      <p className="muted small">Lo que se elige por defecto al pedir bocetos, revisiones, guiones y rutas. En cada pedido podés cambiarlo solo para ese trabajo. Predeterminada ahora: {providerName(info.prefs?.provider)}.</p>
      <h3 className="small">Bocetos (generar y nuevas versiones)</h3>
      <AiPicker action="Generar" value={page} onChange={v => { setPage(v); setState(""); }} me={me.id} />
      <h3 className="small">Revisión, guion y ruta</h3>
      <AiPicker action="Guion" value={text} onChange={v => { setText({ ...v }); setState(""); }} me={me.id} />
      <div className="row-gap"><button className="btn primary" onClick={() => void save()}>Guardar</button><small className="muted" role="status">{state}</small></div>
    </section>
  );
}
