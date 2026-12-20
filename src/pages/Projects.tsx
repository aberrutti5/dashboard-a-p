import { Link, NavLink, useLocation, useParams } from "react-router-dom";
import { useResource } from "../api";
import { Loading } from "../components/Loading";
import { DRIVE, FORM_URL, folderUrl } from "../config";
import { useContexts } from "../contexts";
import type { Lead, Project } from "../types";

const web = "paginas-web";
const names: Record<string, string> = { [web]: "Páginas web", roblox: "Juegos Roblox" };
const sections = [
  ["/prospectos", "Prospectos"],
  ["/productos", "Productos"],
  ["/respuestas", "Respuestas del form"],
];

// Conservamos las direcciones originales para favoritos y enlaces de los trabajos.
export function ProjectNav() {
  const { pathname } = useLocation();
  const [, root, key] = pathname.split("/");
  const contexts = useContexts();
  const slug = root === "proyectos" ? key : root === "contexto" ? key
    : sections.some(([url]) => url === "/" + root) ? web : undefined;
  if (root === "proyectos" && key && !pathname.endsWith("/tareas")) return <nav className="project-nav"><Link to="/proyectos">‹ Proyectos</Link></nav>;
  if (!slug || !Object.hasOwn(names, slug)) return null;
  const base = "/proyectos/" + slug;
  const context = contexts.data?.find((c) => c.key === slug);
  return (
    <nav className="project-nav" aria-label="Secciones del proyecto">
      <Link to="/proyectos">‹ Proyectos</Link>
      <NavLink end to={base}>{names[slug]}</NavLink>
      <NavLink to={base + "/tareas"}>Tareas</NavLink>
      {slug === web && sections.map(([url, label]) => <NavLink key={url} to={url}>{label}</NavLink>)}
      {context && <NavLink to={"/contexto/" + context.key}>Contexto</NavLink>}
    </nav>
  );
}

function WebSummary() {
  const leads = useResource<Lead[]>("leads");
  return (
    <section className="card">
      <div className="card-head">
        <h2>Cotizador</h2>
        {FORM_URL && <a href={FORM_URL} target="_blank" rel="noreferrer">Abrir formulario ↗</a>}
      </div>
      {leads.error && <p className="alert">{leads.error}</p>}
      {leads.data && <Link to="/respuestas">{leads.data.filter((l) => l.status === "nuevo").length} respuestas nuevas · {leads.data.length} presupuestos en total</Link>}
      {FORM_URL && <p><button className="link" onClick={() => navigator.clipboard.writeText(FORM_URL)}>Copiar enlace del formulario</button></p>}
    </section>
  );
}

export default function Projects() {
  const { slug } = useParams();
  const projects = useResource<Project[]>("projects");
  const contexts = useContexts();
  const list = projects.data?.filter((p) => p.slug !== "dashboard") ?? [];
  const project = list.find((p) => p.slug === slug);
  const context = contexts.data?.find((c) => c.name === project?.context_file_name);
  const otherContexts = contexts.data?.filter((c) => !list.some((p) => p.context_file_name === c.name)) ?? [];
  const folder = slug === "roblox" ? DRIVE.ragdollBowling : project?.drive_folder_id;
  if (!projects.data) return <div className="page">{projects.error || <Loading />}</div>;
  if (slug && !project) return <div className="page"><Link to="/proyectos">Volver a Proyectos</Link>Proyecto no encontrado.</div>;
  if (!project) return (
    <div className="page">
      <h1>Proyectos</h1>
      <div className="project-grid">
        {list.map((p) => (
          <Link className="project-tile" key={p.id} to={"/proyectos/" + p.slug} data-project={p.slug}>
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
  return (
    <div className="page">
      <h1>{names[project.slug] ?? project.name}</h1>
      <div className="project-tools">
        <Link to={`/proyectos/${slug}/tareas`}>Tareas <span className="pill">{project.open_tasks === 1 ? "1 abierta" : project.open_tasks + " abiertas"}</span></Link>
        {slug === web && sections.map(([url, label]) => <Link key={url} to={url}>{label}</Link>)}
        {context && <Link to={"/contexto/" + context.key}>Contexto</Link>}
        {folder && <a href={folderUrl(folder)} target="_blank" rel="noreferrer">Carpeta en Drive</a>}
      </div>
      {contexts.error && <p className="muted">No se pudo cargar el contexto de Drive.</p>}
      {slug === web && <WebSummary />}
    </div>
  );
}
