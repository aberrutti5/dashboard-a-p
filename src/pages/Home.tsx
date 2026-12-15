import { Loading } from "../components/Loading";
import ContextFeed from "../components/ContextFeed";
import DriveError from "../components/DriveError";
import { GoalItem } from "../components/GoalItem";
import { GoalPanel, useGoalActions } from "./Goals";
import { Link } from "react-router-dom";
import { useMe } from "../App";
import { useResource } from "../api";
import { DRIVE, FORM_URL, LINKS, folderUrl } from "../config";
import { useContexts } from "../contexts";
import { useAsync, useDrive, type DriveFile } from "../drive";
import { ago, shortDate } from "../format";
import { BOTH, isFor, personName, PRIORITY, type Goal, type Lead, type Project, type Task } from "../types";

export default function Home() {
  const { me } = useMe();
  const tasks = useResource<Task[]>("tasks");
  const leads = useResource<Lead[]>("leads");
  const projects = useResource<Project[]>("projects");
  const goals = useResource<Goal[]>("goals");
  const ga = useGoalActions(goals);
  const activeGoals = (goals.data ?? []).filter((g) => g.status === "activo");

  // Las tuyas y las de los dos. Orden: prioridad, primero las de los dos, después las que vencen antes.
  const mine = (tasks.data ?? [])
    .filter((t) => isFor(t.assignee, me.id) && t.status !== "hecha")
    .sort(
      (a, b) =>
        a.priority - b.priority ||
        Number(b.assignee === BOTH) - Number(a.assignee === BOTH) ||
        (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") ||
        a.id - b.id
    );
  const unassigned = (tasks.data ?? []).filter((t) => !t.assignee && t.status !== "hecha");
  const newLeads = (leads.data ?? []).filter((l) => l.status === "nuevo");
  const projectName = (id: number | null) => projects.data?.find((p) => p.id === id)?.name ?? "";

  return (
    <div className="page">
      <header className="page-head row home-head">
        <div>
          <h1>Hola, {personName(me.id)}</h1>
          <p className="muted">{new Date().toLocaleDateString("es-UY", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        {/* El nombre del estudio, con la tipografía del logo. */}
        <span className="wordmark">onda estudio</span>
      </header>

      <section className="card">
        <div className="card-head">
          <h2>Objetivos</h2>
          <span className="row-gap">
            <Link to="/objetivos">Ver todos</Link>
            <button className="btn small-btn" onClick={() => ga.setPanel("new")} aria-label="Nuevo objetivo">+</button>
          </span>
        </div>
        {goals.loading && !goals.data && <Loading />}
        {(ga.error || goals.error) && <p className="alert">{ga.error || goals.error}</p>}
        {goals.data && !activeGoals.length && <p className="muted">No hay objetivos en curso. Agregá uno con +.</p>}
        <div className="goals">
          {activeGoals.map((g) => <GoalItem key={g.id} goal={g} onAdd={(n) => ga.step(g, n)} onOpen={() => ga.setPanel(g)} />)}
        </div>
        <GoalPanel state={ga.panel} onClose={() => ga.setPanel(null)} onSubmit={ga.submit} onDelete={ga.remove} />
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Tus tareas</h2>
          <Link to="/tareas">Ver todas</Link>
        </div>
        {tasks.loading && !tasks.data && <Loading />}
        {tasks.error && <p className="alert">{tasks.error}</p>}
        {!tasks.loading && mine.length === 0 && <p className="muted">No tenés tareas abiertas.</p>}
        <ul className="list">
          {mine.slice(0, 8).map((t) => (
            <li key={t.id}>
              <span className={`dot p${t.priority}`} title={`Prioridad ${PRIORITY[t.priority]}`} />
              <span className="grow">{t.title}</span>
              {t.assignee === BOTH && <span className="avatar ambos">Ambos</span>}
              <span className="muted small">{projectName(t.project_id)}</span>
              {t.due_date && <span className="pill">{shortDate(t.due_date)}</span>}
            </li>
          ))}
        </ul>
      </section>

      <section className="stats">
        <Stat to="/tareas" value={mine.length} label="Tareas tuyas abiertas" />
        <Stat to="/tareas" value={unassigned.length} label="Tareas sin asignar" />
        <Stat to="/respuestas" value={newLeads.length} label="Respuestas nuevas del form" accent={newLeads.length > 0} />
        <Stat to="/respuestas" value={leads.data?.length ?? 0} label="Presupuestos en total" />
      </section>

      <ContextFeed projects={projects.data ?? null} />

      <RecentDrive />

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
      {state.loading && <Loading label="Leyendo Drive…" />}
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
