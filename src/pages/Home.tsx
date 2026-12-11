import DriveError from "../components/DriveError";
import { Link } from "react-router-dom";
import { useMe } from "../App";
import { useResource } from "../api";
import { DRIVE, FORM_URL, LINKS, folderUrl } from "../config";
import { useContexts, type ProjectContext } from "../contexts";
import { useAsync, useDrive, type DriveFile } from "../drive";
import { latestEntries, plain } from "../markdown";
import { ago, shortDate } from "../format";
import { personName, PRIORITY, type Lead, type Project, type Task } from "../types";

export default function Home() {
  const { me } = useMe();
  const tasks = useResource<Task[]>("tasks");
  const leads = useResource<Lead[]>("leads");
  const projects = useResource<Project[]>("projects");

  const mine = (tasks.data ?? []).filter((t) => t.assignee === me.id && t.status !== "hecha");
  const unassigned = (tasks.data ?? []).filter((t) => !t.assignee && t.status !== "hecha");
  const newLeads = (leads.data ?? []).filter((l) => l.status === "nuevo");
  const projectName = (id: number | null) => projects.data?.find((p) => p.id === id)?.name ?? "";

  return (
    <div className="page">
      <header className="page-head">
        <h1>Hola, {personName(me.id)}</h1>
        <p className="muted">{new Date().toLocaleDateString("es-UY", { weekday: "long", day: "numeric", month: "long" })}</p>
      </header>

      <section className="stats">
        <Stat to="/tareas" value={mine.length} label="Tareas tuyas abiertas" />
        <Stat to="/tareas" value={unassigned.length} label="Tareas sin asignar" />
        <Stat to="/respuestas" value={newLeads.length} label="Respuestas nuevas del form" accent={newLeads.length > 0} />
        <Stat to="/respuestas" value={leads.data?.length ?? 0} label="Presupuestos en total" />
      </section>

      <div className="grid-2">
        <section className="card">
          <h2>Cotizador / form</h2>
          {FORM_URL ? (
            <p>
              Link público: <a href={FORM_URL} target="_blank" rel="noreferrer">{FORM_URL}</a>{" "}
              <button className="link" onClick={() => navigator.clipboard.writeText(FORM_URL)}>Copiar</button>
            </p>
          ) : (
            <p className="alert">
              Todavía no hay un link público actualizado. Cuando esté, cargalo en <code>VITE_FORM_URL</code> y aparece acá.
            </p>
          )}
          <p className="muted small">
            Configuración del form (precios, textos) desde el dashboard: próxima versión. La tabla <code>settings</code> ya está creada.
          </p>
        </section>

        <section className="card">
          <h2>Accesos</h2>
          <ul className="links">
            {LINKS.map((l) => (
              <li key={l.url}>
                <a href={l.url} target="_blank" rel="noreferrer">{l.label}</a>
                <span className="pill">{l.hint}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <h2 className="section-title">Lo último de los contextos</h2>
      <div className="grid-2">
        <ContextSummaries />
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h2>Tus tareas</h2>
            <Link to="/tareas">Ver todas</Link>
          </div>
          {tasks.loading && <p className="muted">Cargando…</p>}
          {tasks.error && <p className="alert">{tasks.error}</p>}
          {!tasks.loading && mine.length === 0 && <p className="muted">No tenés tareas abiertas.</p>}
          <ul className="list">
            {mine.slice(0, 8).map((t) => (
              <li key={t.id}>
                <span className={`dot p${t.priority}`} title={`Prioridad ${PRIORITY[t.priority]}`} />
                <span className="grow">{t.title}</span>
                <span className="muted small">{projectName(t.project_id)}</span>
                {t.due_date && <span className="pill">{shortDate(t.due_date)}</span>}
              </li>
            ))}
          </ul>
        </section>

        <RecentDrive />
      </div>
    </div>
  );
}

function Stat({ to, value, label, accent }: { to: string; value: number; label: string; accent?: boolean }) {
  return (
    <Link to={to} className={`stat ${accent ? "accent" : ""}`}>
      <strong>{value}</strong>
      <span>{label}</span>
    </Link>
  );
}

function ContextSummaries() {
  const { data, loading, error } = useContexts();
  if (loading) return <section className="card muted">Leyendo Drive…</section>;
  if (error) return <section className="card"><DriveError error={error} /></section>;
  if (!data?.length) return <section className="card muted">No hay ningún CONTEXTO-….md en «ideas».</section>;
  return <>{data.map((c) => <ContextSummary key={c.key} ctx={c} />)}</>;
}

function ContextSummary({ ctx }: { ctx: ProjectContext }) {
  const drive = useDrive();
  const state = useAsync(async () => ({ decisions: latestEntries(await drive.text(ctx.fileId), 4) }), [ctx.fileId, drive]);

  return (
    <section className="card">
      <div className="card-head">
        <h2>{ctx.label}</h2>
        <Link to={`/contexto/${ctx.key}`}>Leer completo</Link>
      </div>
      {state.loading && <p className="muted">Leyendo Drive…</p>}
      <DriveError error={state.error} />
      {state.data && (
        <>
          <p className="muted small">
            Actualizado {ago(ctx.modifiedTime)}
            {ctx.lastModifiedBy && ` por ${ctx.lastModifiedBy}`}
          </p>
          {ctx.duplicates && <p className="alert">Hay más de un {ctx.name} en Drive: se muestra el más reciente.</p>}
          {state.data.decisions.length ? (
            <ul className="decisions">
              {state.data.decisions.map((d, i) => (
                <li key={i}>
                  <span className="muted small">{d.date}{d.who && ` · ${d.who}`}{d.section && ` · ${plain(d.section)}`}</span>
                  <p>{plain(d.decision)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No encontré entradas con fecha.</p>
          )}
        </>
      )}
    </section>
  );
}

function RecentDrive() {
  const drive = useDrive();
  const contexts = useContexts();
  const folders = [...new Set([DRIVE.ideas, ...(contexts.data ?? []).map((c) => c.folder).filter((f): f is string => Boolean(f))])];
  const state = useAsync(async () => {
    const lists = await Promise.all(folders.map((f) => drive.list(f, undefined, 15)));
    const byId = new Map<string, DriveFile>();
    for (const f of lists.flat()) byId.set(f.id, f);
    return [...byId.values()].sort((a, b) => b.modifiedTime.localeCompare(a.modifiedTime)).slice(0, 10);
  }, [drive, folders.join()]);

  return (
    <section className="card">
      <div className="card-head">
        <h2>Último movimiento en Drive</h2>
        <a href={folderUrl(DRIVE.ideas)} target="_blank" rel="noreferrer">Abrir «ideas»</a>
      </div>
      {state.loading && <p className="muted">Leyendo Drive…</p>}
      <DriveError error={state.error} />
      <ul className="list">
        {state.data?.map((f) => (
          <li key={f.id}>
            {f.iconLink && <img src={f.iconLink} alt="" width={16} height={16} />}
            <a className="grow" href={f.webViewLink} target="_blank" rel="noreferrer">{f.name}</a>
            <span className="muted small">
              {ago(f.modifiedTime)}
              {f.lastModifyingUser?.displayName && ` · ${f.lastModifyingUser.displayName.split(" ")[0]}`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
