import { Loading } from "../components/Loading";
import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useMe } from "../App";
import { useApi, useResource } from "../api";
import { NEW_PROJECT, NewProjectDialog } from "../components/NewProject";
import { useContexts } from "../contexts";
import { ago, isOverdue, shortDate } from "../format";
import { byOrder, Priority } from "../components/Priority";
import { personName, PRIORITY, TASK_STATUS, type Project, type Task, type TaskStatus, BOTH, isFor } from "../types";

type Filter = { project: number | "all"; person: string | "all" | "none" };

/** Dónde se va a soltar la tarea que se arrastra: columna y lugar dentro de ella. */
type Drop = { status: TaskStatus; index: number };

function ArchiveIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="5" rx="1.5" />
      <path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4" />
    </svg>
  );
}

export default function Tasks() {
  const { me, team } = useMe();
  const api = useApi();
  const tasks = useResource<Task[]>("tasks");
  const projects = useResource<Project[]>("projects");
  const { slug } = useParams();
  const scope = projects.data?.find((p) => p.slug === slug);
  const [selection, setFilter] = useState<Filter>({ project: "all", person: "all" });
  const filter = scope ? { ...selection, project: scope.id } : selection;
  const [editing, setEditing] = useState<Task | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Al crear un proyecto desde un selector, a quién avisarle el id nuevo.
  const [newProjectFor, setNewProjectFor] = useState<((id: number) => void) | null>(null);
  const contexts = useContexts();
  const [dragId, setDragId] = useState<number | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const matches = (t: Task) =>
      (filter.project === "all" || t.project_id === filter.project) &&
      (filter.person === "all" || (filter.person === "none" ? !t.assignee : filter.person === BOTH ? t.assignee === BOTH : isFor(t.assignee, filter.person)));
  const visible = (tasks.data ?? []).filter(matches);
  if (slug && !scope) return <div className="page">{projects.loading ? <Loading /> : projects.error || "Proyecto no encontrado"}</div>;
  const project = (id: number | null) => projects.data?.find((p) => p.id === id);
  const askNewProject = (then: (id: number) => void) => setNewProjectFor(() => then);
  const filtered = filter.project === "all" ? undefined : project(filter.project);
  const filteredContext = filtered?.context_file_name ? contexts.data?.find((c) => c.name === filtered.context_file_name) : undefined;

  async function save(id: number, changes: Partial<Task>) {
    // Cambio optimista: se ve al instante y se revierte si falla.
    const before = tasks.data;
    tasks.setData((list) => list?.map((t) => (t.id === id ? { ...t, ...changes } : t)) ?? null);
    try {
      const updated = await api<Task>("tasks", { method: "PATCH", body: { id, ...changes } });
      tasks.setData((list) => list?.map((t) => (t.id === id ? updated : t)) ?? null);
      setError(null);
    } catch (e) {
      tasks.setData(before);
      setError((e as Error).message);
    }
  }

  async function create(task: Partial<Task>) {
    try {
      const created = await api<Task>("tasks", { method: "POST", body: task });
      tasks.setData((list) => [created, ...(list ?? [])]);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  /** Suelta la tarea en una columna y lugar: guarda el estado y una posición entre las vecinas. */
  function dropAt(id: number, to: Drop) {
    const items = visible.filter((t) => t.status === to.status).sort(byOrder);
    // El lugar se contó con la tarea arrastrada adentro: se descuenta si estaba antes.
    const others = items.filter((t) => t.id !== id);
    const index = to.index - items.slice(0, to.index).filter((t) => t.id === id).length;
    const before = others[index - 1]?.position ?? null;
    const after = others[index]?.position ?? null;
    const position =
      before !== null && after !== null ? (before + after) / 2
      : before !== null ? before + 1000
      : after !== null ? after - 1000
      : 0;
    const t = tasks.data?.find((x) => x.id === id);
    // Si se soltó en el mismo lugar (ej. justo debajo de sí misma), no se guarda nada.
    if (!t || (t.status === to.status && index === items.indexOf(t))) return;
    void save(id, { status: to.status, position });
  }

  async function archive(ids: number[], archived = true) {
    const before = tasks.data;
    if (archived) tasks.setData((list) => list?.filter((t) => !ids.includes(t.id)) ?? null);
    try {
      await api("tasks", { method: "PATCH", body: { ids, archived } });
      if (!archived) tasks.reload();
      setError(null);
    } catch (e) {
      tasks.setData(before);
      setError((e as Error).message);
    }
  }

  async function remove(id: number) {
    if (!confirm("¿Borrar esta tarea? No se puede deshacer.")) return;
    try {
      await api(`tasks?id=${id}`, { method: "DELETE" });
      tasks.setData((list) => list?.filter((t) => t.id !== id) ?? null);
      setEditing(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="page wide">
      <header className="page-head row">
        <h1>{scope ? "Tareas del proyecto" : "Tareas"}</h1>
        <div className="filters">
          {!scope && <select value={filter.project} onChange={(e) => setFilter({ ...filter, project: e.target.value === "all" ? "all" : Number(e.target.value) })} aria-label="Proyecto">
            <option value="all">Todos los proyectos</option>
            {projects.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>}
          {!scope && filteredContext && <Link to={`/contexto/${filteredContext.key}`} className="small">Ver contexto</Link>}
          <button className={`btn small-btn archive-toggle ${showArchived ? "primary" : ""}`} onClick={() => setShowArchived(!showArchived)} title="Ver las tareas archivadas">
            <ArchiveIcon /> {showArchived ? "Volver al tablero" : "Archivadas"}
          </button>
          <div className="segmented" role="group" aria-label="Persona">
            {[{ id: "all", label: "Todos" }, ...team.map((m) => ({ id: m.id, label: personName(m.id) })), { id: BOTH, label: "Ambos" }, { id: "none", label: "Sin asignar" }].map((o) => (
              <button key={o.id} className={filter.person === o.id ? "on" : ""} onClick={() => setFilter({ ...filter, person: o.id })}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {!showArchived && <QuickAdd
        locked={filter.project !== "all"}
        projects={projects.data ?? []}
        defaultProject={filter.project === "all" ? projects.data?.[0]?.id ?? null : filter.project}
        defaultAssignee={filter.person === "all" ? me.id : filter.person === "none" ? null : filter.person}
        onAdd={create}
        onNewProject={askNewProject}
      />}

      {(error || tasks.error) && <p className="alert">{error || tasks.error}</p>}
      {tasks.loading && !tasks.data && <Loading />}

      {showArchived ? (
        <Archived matches={matches} project={project} onRestore={(id) => archive([id], false)} />
      ) : (
      <div className="board">
        {TASK_STATUS.map((col) => {
          const items = visible.filter((t) => t.status === col.id).sort(byOrder);
          const line = (i: number) => dragId !== null && drop?.status === col.id && drop.index === i && <div className="drop-line" aria-hidden />;
          return (
            <section
              key={col.id}
              className={`column ${dragId !== null && drop?.status === col.id ? "drag-over" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                // Sobre la columna pero no sobre una tarea: al final.
                if (drop?.status !== col.id || drop.index !== items.length) setDrop({ status: col.id, index: items.length });
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = Number(e.dataTransfer.getData("text/plain")) || dragId;
                if (id) dropAt(id, drop?.status === col.id ? drop : { status: col.id, index: items.length });
                setDragId(null);
                setDrop(null);
              }}
            >
              <h2>
                {col.label} <span className="count">{items.length}</span>
                {col.id === "hecha" && items.length > 0 && (
                  <button
                    className="link col-action"
                    title="Archivar todas las hechas que se ven"
                    onClick={() => confirm(`¿Archivar ${items.length === 1 ? "la tarea hecha" : `las ${items.length} tareas hechas`}? Se pueden ver y desarchivar en «Archivadas».`) && void archive(items.map((t) => t.id))}
                  >
                    Archivar {items.length === 1 ? "" : "todas"}
                  </button>
                )}
              </h2>
              {items.map((t, i) => (
                <div
                  key={t.id}
                  className="task-slot"
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const r = e.currentTarget.getBoundingClientRect();
                    const index = i + (e.clientY > r.top + r.height / 2 ? 1 : 0);
                    if (drop?.status !== col.id || drop.index !== index) setDrop({ status: col.id, index });
                  }}
                >
                  {line(i)}
                  <TaskCard
                    task={t}
                    project={project(t.project_id)}
                    dragging={dragId === t.id}
                    onDragStart={() => setDragId(t.id)}
                    onDragEnd={() => { setDragId(null); setDrop(null); }}
                    onOpen={() => setEditing(t)}
                    onMove={(status) => save(t.id, { status })}
                    onArchive={() => archive([t.id])}
                  />
                </div>
              ))}
              {line(items.length)}
              {!items.length && dragId === null && <p className="muted small empty">Nada por acá</p>}
            </section>
          );
        })}
      </div>
      )}

      {editing && (
        <TaskEditor
          task={editing}
          projects={projects.data ?? []}
          team={team.map((m) => m.id)}
          onClose={() => setEditing(null)}
          onSave={async (changes) => {
            await save(editing.id, changes);
            setEditing(null);
          }}
          onDelete={() => remove(editing.id)}
          onArchive={() => { void archive([editing.id]); setEditing(null); }}
          onNewProject={askNewProject}
        />
      )}

      {newProjectFor && (
        <NewProjectDialog
          projects={projects.data ?? []}
          onClose={() => setNewProjectFor(null)}
          onCreated={(p) => {
            projects.setData((list) => [...(list ?? []), p]);
            newProjectFor(p.id);
            setNewProjectFor(null);
          }}
        />
      )}
    </div>
  );
}

function TaskCard({ task, project, dragging, onDragStart, onDragEnd, onOpen, onMove, onArchive }: {
  task: Task; project?: Project; dragging: boolean; onDragStart: () => void; onDragEnd: () => void;
  onOpen: () => void; onMove: (s: TaskStatus) => void; onArchive: () => void;
}) {
  const idx = TASK_STATUS.findIndex((s) => s.id === task.status);
  return (
    <article
      className={`task prio-${task.priority} ${task.status === "hecha" ? "done" : ""} ${dragging ? "dragging" : ""}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", String(task.id));
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragEnd={onDragEnd}
    >
      <button className="task-main" onClick={onOpen}>
        {project && <span className="tag" style={{ ["--c" as string]: project.color }}>{project.name}</span>}
        <span className="task-title">{task.title}</span>
        <span className="task-meta">
          <Priority p={task.priority} />
          <span className={`avatar ${task.assignee ?? "none"}`}>{personName(task.assignee)}</span>
          {task.due_date && (
            <span className={`pill ${task.status !== "hecha" && isOverdue(task.due_date) ? "danger" : ""}`}>{shortDate(task.due_date)}</span>
          )}
        </span>
      </button>
      <div className="task-moves">
        {idx > 0 && <button className="link" onClick={() => onMove(TASK_STATUS[idx - 1].id)} aria-label="Mover a la izquierda">←</button>}
        {idx < TASK_STATUS.length - 1 && <button className="link" onClick={() => onMove(TASK_STATUS[idx + 1].id)} aria-label="Mover a la derecha">→</button>}
        {task.status === "hecha" && <button className="link icon-link" onClick={onArchive} title="Archivar" aria-label="Archivar"><ArchiveIcon /></button>}
      </div>
    </article>
  );
}

/** Las archivadas: no están en el tablero ni en Inicio. Se pueden desarchivar. */
function Archived({ matches, project, onRestore }: { matches: (t: Task) => boolean; project: (id: number | null) => Project | undefined; onRestore: (id: number) => Promise<void> }) {
  const archived = useResource<Task[]>("tasks?archived=1");
  const list = (archived.data ?? []).filter(matches);
  return (
    <section className="card archived">
      <div className="card-head">
        <h2>Archivadas <span className="count">{list.length}</span></h2>
        <span className="muted small">No aparecen en el tablero ni en Inicio.</span>
      </div>
      {archived.loading && !archived.data && <Loading />}
      {archived.error && <p className="alert">{archived.error}</p>}
      {archived.data && !list.length && <p className="muted">No hay tareas archivadas para esta selección.</p>}
      <ul className="archived-list">
        {list.map((t) => {
          const p = project(t.project_id);
          return (
            <li key={t.id}>
              <div className="grow">
                {p && <span className="tag" style={{ ["--c" as string]: p.color }}>{p.name}</span>}
                <span className={`archived-title ${t.status === "hecha" ? "done" : ""}`}>{t.title}</span>
                <span className="muted small">
                  {TASK_STATUS.find((x) => x.id === t.status)?.label} · {personName(t.assignee)}{t.archived_at && ` · archivada ${ago(t.archived_at)}`}
                </span>
              </div>
              <button
                className="btn small-btn"
                onClick={async () => {
                  archived.setData((xs) => xs?.filter((x) => x.id !== t.id) ?? null);
                  await onRestore(t.id);
                }}
              >
                Desarchivar
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function QuickAdd({ locked, projects, defaultProject, defaultAssignee, onAdd, onNewProject }: {
  locked: boolean; projects: Project[]; defaultProject: number | null; defaultAssignee: string | null; onAdd: (t: Partial<Task>) => Promise<void>;
  onNewProject: (then: (id: number) => void) => void;
}) {
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState<number | null>(null);
  const pid = locked ? defaultProject : projectId ?? defaultProject;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await onAdd({ title: title.trim(), project_id: pid, assignee: defaultAssignee });
    setTitle("");
  }

  return (
    <form className="quick-add card" onSubmit={submit}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nueva tarea… (Enter para agregar)" aria-label="Nueva tarea" maxLength={200} />
      <select disabled={locked}
        value={pid ?? ""}
        onChange={(e) => {
          if (e.target.value === NEW_PROJECT) onNewProject(setProjectId);
          else setProjectId(e.target.value ? Number(e.target.value) : null);
        }}
        aria-label="Proyecto de la nueva tarea"
      >
        {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        <option value={NEW_PROJECT}>+ Nuevo proyecto…</option>
      </select>
      <button className="btn primary" disabled={!title.trim()}>Agregar</button>
    </form>
  );
}

function TaskEditor({ task, projects, team, onClose, onSave, onDelete, onArchive, onNewProject }: {
  task: Task; projects: Project[]; team: string[]; onClose: () => void; onSave: (c: Partial<Task>) => Promise<void>; onDelete: () => void; onArchive: () => void;
  onNewProject: (then: (id: number) => void) => void;
}) {
  const [draft, setDraft] = useState(task);
  const set = <K extends keyof Task>(k: K, v: Task[K]) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <div className="overlay" onClick={onClose}>
      <form
        className="panel"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          const { title, notes, status, assignee, priority, due_date, project_id } = draft;
          void onSave({ title, notes, status, assignee, priority, due_date: due_date ? due_date.slice(0, 10) : null, project_id });
        }}
      >
        <div className="card-head">
          <h2>Editar tarea</h2>
          <button type="button" className="link" onClick={onClose}>Cerrar</button>
        </div>
        <label>Título<input value={draft.title} onChange={(e) => set("title", e.target.value)} required maxLength={200} /></label>
        <label>Notas<textarea rows={5} value={draft.notes} onChange={(e) => set("notes", e.target.value)} maxLength={4000} /></label>
        <div className="fields">
          <label>Proyecto
            <select
              value={draft.project_id ?? ""}
              onChange={(e) => {
                if (e.target.value === NEW_PROJECT) onNewProject((id) => set("project_id", id));
                else set("project_id", e.target.value ? Number(e.target.value) : null);
              }}
            >
              <option value="">Sin proyecto</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              <option value={NEW_PROJECT}>+ Nuevo proyecto…</option>
            </select>
          </label>
          <label>Responsable
            <select value={draft.assignee ?? ""} onChange={(e) => set("assignee", e.target.value || null)}>
              <option value="">Sin asignar</option>
              {team.map((id) => <option key={id} value={id}>{personName(id)}</option>)}
              <option value={BOTH}>Ambos</option>
            </select>
          </label>
          <label>Estado
            <select value={draft.status} onChange={(e) => set("status", e.target.value as TaskStatus)}>
              {TASK_STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          <div className="field-like">
            <span>Prioridad</span>
            <div className="prio-pick" role="radiogroup" aria-label="Prioridad">
              {([1, 2, 3] as const).map((p) => (
                <button key={p} type="button" role="radio" aria-checked={draft.priority === p} className={`prio p${p} ${draft.priority === p ? "on" : ""}`} onClick={() => set("priority", p)}>
                  <span className="prio-bars" aria-hidden><i /><i /><i /></span>
                  {PRIORITY[p]}
                </button>
              ))}
            </div>
          </div>
          <label>Fecha límite
            <input type="date" value={draft.due_date?.slice(0, 10) ?? ""} onChange={(e) => set("due_date", e.target.value || null)} />
          </label>
        </div>
        <p className="muted small">Creada por {personName(task.created_by)}.</p>
        <div className="panel-actions">
          <div className="row-gap">
            <button type="button" className="btn danger-text" onClick={onDelete}>Borrar</button>
            <button type="button" className="btn" onClick={onArchive} title="Sale del tablero; se ve en «Archivadas»">Archivar</button>
          </div>
          <button className="btn primary">Guardar</button>
        </div>
      </form>
    </div>
  );
}
