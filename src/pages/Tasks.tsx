import { Loading } from "../components/Loading";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useMe } from "../App";
import { useApi, useResource } from "../api";
import { NEW_PROJECT, NewProjectDialog } from "../components/NewProject";
import { useContexts } from "../contexts";
import { isOverdue, shortDate } from "../format";
import { personName, PRIORITY, TASK_STATUS, type Project, type Task, type TaskStatus, BOTH, isFor } from "../types";

type Filter = { project: number | "all"; person: string | "all" | "none" };

export default function Tasks() {
  const { me, team } = useMe();
  const api = useApi();
  const tasks = useResource<Task[]>("tasks");
  const projects = useResource<Project[]>("projects");
  const [filter, setFilter] = useState<Filter>({ project: "all", person: "all" });
  const [editing, setEditing] = useState<Task | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Al crear un proyecto desde un selector, a quién avisarle el id nuevo.
  const [newProjectFor, setNewProjectFor] = useState<((id: number) => void) | null>(null);
  const contexts = useContexts();

  const visible = (tasks.data ?? []).filter(
    (t) =>
      (filter.project === "all" || t.project_id === filter.project) &&
      (filter.person === "all" || (filter.person === "none" ? !t.assignee : filter.person === BOTH ? t.assignee === BOTH : isFor(t.assignee, filter.person)))
  );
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
        <h1>Tareas</h1>
        <div className="filters">
          <select value={filter.project} onChange={(e) => setFilter({ ...filter, project: e.target.value === "all" ? "all" : Number(e.target.value) })} aria-label="Proyecto">
            <option value="all">Todos los proyectos</option>
            {projects.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {filteredContext && <Link to={`/contexto/${filteredContext.key}`} className="small">Ver contexto</Link>}
          <div className="segmented" role="group" aria-label="Persona">
            {[{ id: "all", label: "Todos" }, ...team.map((m) => ({ id: m.id, label: personName(m.id) })), { id: BOTH, label: "Ambos" }, { id: "none", label: "Sin asignar" }].map((o) => (
              <button key={o.id} className={filter.person === o.id ? "on" : ""} onClick={() => setFilter({ ...filter, person: o.id })}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <QuickAdd
        projects={projects.data ?? []}
        defaultProject={filter.project === "all" ? projects.data?.[0]?.id ?? null : filter.project}
        defaultAssignee={filter.person === "all" ? me.id : filter.person === "none" ? null : filter.person}
        onAdd={create}
        onNewProject={askNewProject}
      />

      {(error || tasks.error) && <p className="alert">{error || tasks.error}</p>}
      {tasks.loading && !tasks.data && <Loading />}

      <div className="board">
        {TASK_STATUS.map((col) => {
          const items = visible.filter((t) => t.status === col.id);
          return (
            <section
              key={col.id}
              className="column"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const id = Number(e.dataTransfer.getData("text/plain"));
                if (id) void save(id, { status: col.id });
              }}
            >
              <h2>{col.label} <span className="count">{items.length}</span></h2>
              {items.map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  project={project(t.project_id)}
                  onOpen={() => setEditing(t)}
                  onMove={(status) => save(t.id, { status })}
                />
              ))}
              {!items.length && <p className="muted small empty">Nada por acá</p>}
            </section>
          );
        })}
      </div>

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

function TaskCard({ task, project, onOpen, onMove }: { task: Task; project?: Project; onOpen: () => void; onMove: (s: TaskStatus) => void }) {
  const idx = TASK_STATUS.findIndex((s) => s.id === task.status);
  return (
    <article
      className={`task ${task.status === "hecha" ? "done" : ""}`}
      draggable
      onDragStart={(e) => e.dataTransfer.setData("text/plain", String(task.id))}
    >
      <button className="task-main" onClick={onOpen}>
        {project && <span className="tag" style={{ ["--c" as string]: project.color }}>{project.name}</span>}
        <span className="task-title">{task.title}</span>
        <span className="task-meta">
          <span className={`dot p${task.priority}`} title={`Prioridad ${PRIORITY[task.priority]}`} />
          <span className={`avatar ${task.assignee ?? "none"}`}>{personName(task.assignee)}</span>
          {task.due_date && (
            <span className={`pill ${task.status !== "hecha" && isOverdue(task.due_date) ? "danger" : ""}`}>{shortDate(task.due_date)}</span>
          )}
        </span>
      </button>
      <div className="task-moves">
        {idx > 0 && <button className="link" onClick={() => onMove(TASK_STATUS[idx - 1].id)} aria-label="Mover a la izquierda">←</button>}
        {idx < TASK_STATUS.length - 1 && <button className="link" onClick={() => onMove(TASK_STATUS[idx + 1].id)} aria-label="Mover a la derecha">→</button>}
      </div>
    </article>
  );
}

function QuickAdd({ projects, defaultProject, defaultAssignee, onAdd, onNewProject }: {
  projects: Project[]; defaultProject: number | null; defaultAssignee: string | null; onAdd: (t: Partial<Task>) => Promise<void>;
  onNewProject: (then: (id: number) => void) => void;
}) {
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState<number | null>(null);
  const pid = projectId ?? defaultProject;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await onAdd({ title: title.trim(), project_id: pid, assignee: defaultAssignee });
    setTitle("");
  }

  return (
    <form className="quick-add card" onSubmit={submit}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nueva tarea… (Enter para agregar)" aria-label="Nueva tarea" maxLength={200} />
      <select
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

function TaskEditor({ task, projects, team, onClose, onSave, onDelete, onNewProject }: {
  task: Task; projects: Project[]; team: string[]; onClose: () => void; onSave: (c: Partial<Task>) => Promise<void>; onDelete: () => void;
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
          <label>Prioridad
            <select value={draft.priority} onChange={(e) => set("priority", Number(e.target.value) as 1 | 2 | 3)}>
              {([1, 2, 3] as const).map((p) => <option key={p} value={p}>{PRIORITY[p]}</option>)}
            </select>
          </label>
          <label>Fecha límite
            <input type="date" value={draft.due_date?.slice(0, 10) ?? ""} onChange={(e) => set("due_date", e.target.value || null)} />
          </label>
        </div>
        <p className="muted small">Creada por {personName(task.created_by)}.</p>
        <div className="panel-actions">
          <button type="button" className="btn danger-text" onClick={onDelete}>Borrar</button>
          <button className="btn primary">Guardar</button>
        </div>
      </form>
    </div>
  );
}
