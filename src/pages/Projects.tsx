import { useState, type ReactNode } from "react";
import { NewProjectDialog } from "../components/NewProject";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useResource } from "../api";
import { Loading } from "../components/Loading";
import { DRIVE, folderUrl } from "../config";
import { useContexts } from "../contexts";
import type { Project } from "../types";

const web = "paginas-web";
const names: Record<string, string> = { [web]: "Páginas web", roblox: "Juegos Roblox" };
const sections = [
  ["/prospectos", "Prospectos"],
  ["/productos", "Productos"],
  ["/respuestas", "Respuestas del form"],
];

// Conservamos las direcciones originales para favoritos y enlaces de los trabajos.
export function ProjectNav({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [, root, key] = pathname.split("/");
  const contexts = useContexts();
  const file = root === "contexto" ? contexts.data?.find((c) => c.key === key)?.name : undefined;
  const slug = root === "proyectos" ? key : sections.some(([url]) => url === "/" + root) ? web : undefined;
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
        <strong className="project-name">{names[project.slug] ?? project.name}</strong>
        <NavLink to={base + "/tareas"}>Tareas</NavLink>
        <NavLink to={base + "/objetivos"}>Objetivos</NavLink>
        {project.slug === web && sections.map(([url, label]) => <NavLink key={url} to={url}>{label}</NavLink>)}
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
      <div className="project-grid">
        {list.map((p) => (
          <Link className="project-tile" key={p.id} to={"/proyectos/" + p.slug + "/tareas"} data-project={p.slug}>
            <svg viewBox="0 0 48 48" width="54" height="54" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" aria-hidden>
              {p.slug === "roblox" ? <path d="M24 3 43 13v22L24 45 5 35V13zM5 13l19 11 19-11M24 24v21M14 8l19 11v10" /> :
                <><rect x="3" y="6" width="42" height="36" rx="5"/><path d="M3 16h42M9 11h3m3 0h3m0 11-7 7 7 7m12-14 7 7-7 7"/></>}
            </svg>
            <h2>{names[p.slug] ?? p.name}</h2>
            <span>{p.open_tasks === 1 ? "1 tarea abierta" : p.open_tasks + " tareas abiertas"}</span>
            <span className="project-arrow" aria-hidden>↗</span>
          </Link>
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
