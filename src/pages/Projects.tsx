import { useState, type CSSProperties, useRef, useEffect, type ReactNode } from "react";
import { NewProjectDialog } from "../components/NewProject";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useApi, useResource } from "../api";
import { Loading } from "../components/Loading";
import { DRIVE, folderUrl } from "../config";
import { useContexts } from "../contexts";
import type { Project } from "../types";

const web = "paginas-web";

const prospects = "/prospectos";
const otherSections = [
  ["/productos", "Productos"],
  ["/respuestas", "Respuestas del form"],
];

// Conservamos las direcciones originales para favoritos y enlaces de los trabajos.
export function ProjectNav({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [, root, key] = pathname.split("/");
  const contexts = useContexts();
  const file = root === "contexto" ? contexts.data?.find((c) => c.key === key)?.name : undefined;
  const webSection = "/" + root === prospects || otherSections.some(([url]) => url === "/" + root);
  const slug = root === "proyectos" ? key : webSection ? web : undefined;
  if (!slug && !file) return children;
  return <ProjectMenu slug={slug} file={file}>{children}</ProjectMenu>;
}

function ProjectMenu({ slug, file, children }: { slug?: string; file?: string; children: ReactNode }) {
  const projects = useResource<Project[]>("projects");
  const contexts = useContexts();
  const project = projects.data?.find((p) => slug ? p.slug === slug : p.context_file_name === file);
  if (!project && file && projects.data) return children;
  const context = contexts.data?.find((c) => c.name === project?.context_file_name);
  const folder = project?.slug === "roblox" ? DRIVE.ragdollBowling
    : project?.drive_folder_id ?? context?.folder ?? (slug === web ? DRIVE.paginasWeb : null);
  const base = "/proyectos/" + project?.slug;
  return (
    <nav aria-label="Menú del proyecto">
      <Link className="back-projects" to="/proyectos">← Volver a Proyectos</Link>
      {project ? <>
        <strong className="project-name">{project.name}</strong>
        {project.slug === web && <NavLink to={prospects}>Prospectos</NavLink>}
        <NavLink to={base + "/tareas"}>Tareas</NavLink>
        <NavLink to={base + "/objetivos"}>Objetivos</NavLink>
        {project.slug === web && otherSections.map(([url, label]) => <NavLink key={url} to={url}>{label}</NavLink>)}
        {context && <NavLink to={"/contexto/" + context.key}>Contexto</NavLink>}
        {folder && <a href={folderUrl(folder)} target="_blank" rel="noreferrer">Carpeta en Drive ↗</a>}
      </> : <span className="nav-hint">{projects.loading ? "Cargando…" : projects.error || "Proyecto no encontrado"}</span>}
    </nav>
  );
}

export default function Projects() {
  const projects = useResource<Project[]>("projects");
  const contexts = useContexts();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  if (!projects.data) return <div className="page">{projects.error || <Loading />}</div>;
  const list = projects.data.filter((p) => p.slug !== "dashboard");
  const otherContexts = contexts.data?.filter((c) => !list.some((p) => p.context_file_name === c.name)) ?? [];
  return (
    <div className="page projects-page">
      <header className="page-head row">
        <h1>Proyectos</h1>
        <button className="btn primary" onClick={() => setCreating(true)}>+ Añadir proyecto</button>
      </header>
      {creating && <NewProjectDialog projects={projects.data} onClose={() => setCreating(false)}
        onCreated={(p) => {
          projects.setData((items) => [...(items ?? []).filter((item) => item.id !== p.id), p]);
          setCreating(false);
        }} />}
      {editing && <ProjectOptions project={editing} close={() => setEditing(null)} done={(updated) => {
        projects.setData((items) => (items ?? []).flatMap((item) =>
          item.id !== editing.id ? [item] : updated ? [{ ...item, ...updated }] : []));
        setEditing(null);
      }} />}
      <div className="project-grid">
        {list.map((p) => (
          <div className="project-wrap" key={p.id}>
          <Link className="project-tile" style={{ "--tint": p.color } as CSSProperties} to={p.slug === web ? "/prospectos" : "/proyectos/" + p.slug + "/tareas"} data-project={p.slug}>
            <svg viewBox="0 0 48 48" width="54" height="54" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" aria-hidden>
              {p.slug === "roblox" ? <path d="M24 3 43 13v22L24 45 5 35V13zM5 13l19 11 19-11M24 24v21M14 8l19 11v10" /> :
                <><rect x="3" y="6" width="42" height="36" rx="5"/><path d="M3 16h42M9 11h3m3 0h3m0 11-7 7 7 7m12-14 7 7-7 7"/></>}
            </svg>
            <h2>{p.name}</h2>
            <span>{p.open_tasks === 1 ? "1 tarea abierta" : p.open_tasks + " tareas abiertas"}</span>
          </Link>
          <button className="project-options" aria-label={"Opciones de " + p.name} aria-haspopup="dialog"
            onClick={() => setEditing(p)}>•••</button>
          </div>
        ))}
      </div>
      {otherContexts.length > 0 &&
        <section className="card"><h2>Otros contextos</h2>
          {otherContexts.map((c) =>
            <p key={c.key}><Link to={"/contexto/" + c.key}>{c.label}</Link></p>)}
        </section>}
    </div>
  );
}

const paths: Record<string, string> = {
  star: "M24 3 30 17 45 19 34 29 37 44 24 36 11 44 14 29 3 19 18 17Z",
  folder: "M4 10H19L24 16H44V40H4ZM4 21H44",
  heart: "M24 42 6 24C-5 9 15 0 24 13C33 0 53 9 42 24Z",
  bolt: "M28 3 7 28H21L19 45 41 19H26Z",
};
const icons = { web: "Página web", cube: "Cubo", star: "Estrella", folder: "Carpeta", heart: "Corazón", bolt: "Rayo" };
const defaultIcon = (p: Project) => p.icon ?? (p.slug === "roblox" ? "cube" : "web");

function ProjectIcon({ icon }: { icon: string }) {
  return (
            <svg viewBox="0 0 48 48" width="54" height="54" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" aria-hidden>
              {icon in paths ? <path d={paths[icon]} /> : icon === "cube" ? <path d="M24 3 43 13v22L24 45 5 35V13zM5 13l19 11 19-11M24 24v21M14 8l19 11v10" /> :
                <><rect x="3" y="6" width="42" height="36" rx="5"/><path d="M3 16h42M9 11h3m3 0h3m0 11-7 7 7 7m12-14 7 7-7 7"/></>}
            </svg>
  );
}

function ProjectOptions({ project, close, done }: {
  project: Project;
  close: () => void;
  done: (updated: Project | null) => void;
}) {
  const api = useApi();
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(project.name);
  const [color, setColor] = useState(project.color);
  const [icon, setIcon] = useState(defaultIcon(project));
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  async function save(remove: boolean) {
    setBusy(true);
    setError("");
    try {
      const result = await api<Project>("projects", {
        method: remove ? "DELETE" : "PATCH",
        body: remove ? { id: project.id } : { id: project.id, name: name.trim(), color, icon },
      });
      done(remove ? null : result);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} className="panel project-dialog" aria-labelledby="options-title"
      onCancel={(e) => { e.preventDefault(); if (!busy) close(); }}>
      <h2 id="options-title">{deleting ? "¿Eliminar «" + project.name + "»?" : "Editar proyecto"}</h2>
      {error && <p role="alert" className="alert">{error}</p>}
      {deleting ? <>
        <p>Esta acción no se puede deshacer. Las tareas y los objetivos quedarán sin proyecto. Los archivos de Drive se conservarán.</p>
        <div className="panel-actions">
          <button className="btn" disabled={busy} onClick={close}>Cancelar</button>
          <button className="btn remove-project" disabled={busy} onClick={() => save(true)}>Confirmar eliminación</button>
        </div>
      </> : <form onSubmit={(e) => { e.preventDefault(); if (name.trim() && !busy) save(false); }}>
        <label>Nombre<input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Color<input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></label>
        <strong>Ícono</strong>
        <div className="project-icons">
          {Object.entries(icons).map(([key, label]) =>
            <button type="button" className="btn" key={key} aria-label={label} title={label}
              aria-pressed={icon === key} style={{ color }} onClick={() => setIcon(key)}>
              <ProjectIcon icon={key} />
            </button>)}
        </div>
        <div className="panel-actions">
          <button type="button" className="btn remove-project" disabled={busy} onClick={() => setDeleting(true)}>Eliminar proyecto</button>
          <button type="button" className="btn" disabled={busy} onClick={close}>Cancelar</button>
          <button className="btn primary" disabled={busy || !name.trim()}>Guardar</button>
        </div>
      </form>}
    </dialog>
  );
}
