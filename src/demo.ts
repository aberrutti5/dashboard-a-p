// Datos de ejemplo para ver la interfaz sin Google ni base de datos (npm run dev → /?demo).
// Nada de esto se usa en producción.
import type { Lead, Project, Task } from "./types";

const now = Date.now();
const iso = (hoursAgo: number) => new Date(now - hoursAgo * 3600_000).toISOString();

const projects: Project[] = [
  { id: 1, slug: "paginas-web", name: "Páginas web", description: "Venta de páginas web a comercios locales.", status: "activo", color: "#0b7a85", drive_folder_id: "pw", context_file_name: "CONTEXTO-proyecto-paginas-web.md", open_tasks: 0, done_tasks: 0 },
  { id: 2, slug: "roblox", name: "Juego de Roblox", description: "Ragdoll Bowling y flujo semanal de ideas.", status: "activo", color: "#6a3fb5", drive_folder_id: "ideas", context_file_name: "CONTEXTO-proyecto-roblox.md", open_tasks: 0, done_tasks: 0 },
  { id: 3, slug: "dashboard", name: "Dashboard", description: "Este tablero.", status: "activo", color: "#173f5f", drive_folder_id: null, context_file_name: null, open_tasks: 0, done_tasks: 0 },
];

let nextId = 100;
const task = (id: number, project_id: number, title: string, status: Task["status"], assignee: string | null, priority: 1 | 2 | 3, due_date: string | null = null): Task =>
  ({ id, project_id, title, notes: "", status, assignee, priority, due_date, created_by: "agustin", created_at: iso(30), updated_at: iso(2) });

let tasks: Task[] = [
  task(1, 1, "Decidir el número de WhatsApp del proyecto", "pendiente", null, 1),
  task(2, 1, "Crear el correo del proyecto", "en_curso", "pancho", 1, "2026-12-12"),
  task(3, 1, "Publicar el cotizador con un link público", "pendiente", "agustin", 1, "2026-12-11"),
  task(4, 1, "Contactar las 8 peluquerías de Pocitos", "pendiente", "agustin", 2),
  task(5, 2, "Probar Ragdoll Bowling en Studio", "en_curso", "pancho", 2),
  task(6, 3, "Configurar Neon, Google y Vercel", "hecha", "agustin", 1),
];

let leads: Lead[] = [
  { id: 1, created_at: iso(1), business_name: "Bendito Peluquería", trade: "Belleza y estética", lang: "es", package_name: "Página web", total_usd: 500, needs_quote: false, included: ["Inicio y hasta cuatro bloques", "Agenda online nueva"], pending: [], answers: { Negocio: "Bendito Peluquería", Rubro: "Belleza y estética", Contenido: "Servicios, Galería", Acciones: "Reservar un turno", Reservas: "Nuevo sistema", Estructura: "Una página", Estilo: "Elegante" }, contact: null, visitor_id: "v1", source_url: "https://cotizador.example/", status: "nuevo", assignee: null, notes: "", visits: 2 },
  { id: 2, created_at: iso(26), business_name: "Kiosco Ana", trade: "Tienda", lang: "es", package_name: "Tienda online", total_usd: 950, needs_quote: true, included: ["Tienda con carrito"], pending: ["Más de 60 productos"], answers: { Negocio: "Kiosco Ana", Productos: "Más de 60" }, contact: null, visitor_id: "v2", source_url: "", status: "contactado", assignee: "pancho", notes: "Le escribimos por Instagram.", visits: 1 },
];

const demoTokens: { id: number; name: string; hint: string; created_at: string; last_used_at: string | null }[] = [
  { id: 1, name: "Claude Code", hint: "…a1b2", created_at: new Date(Date.now() - 86400000).toISOString(), last_used_at: new Date(Date.now() - 3600000).toISOString() },
];

export function demoApi(path: string, init: { method?: string; body?: unknown }): unknown {
  const method = init.method ?? "GET";
  const b = (init.body ?? {}) as Record<string, unknown>;
  const [resource, qs] = path.split("?");
  if (resource === "me") return { me: { id: "agustin", initialPassword: true }, team: [{ id: "agustin" }, { id: "pancho" }] };
  if (resource === "password") return { ok: true };
  if (resource === "tokens") {
    if (method === "POST") {
      const t = { id: Date.now(), name: String(b.name || "IA"), hint: "…demo", created_at: new Date().toISOString(), last_used_at: null };
      demoTokens.unshift(t);
      return { ...t, token: "dap_demo-esta-clave-no-sirve-de-verdad" };
    }
    if (method === "DELETE") {
      const id = Number(new URLSearchParams(qs).get("id"));
      demoTokens.splice(demoTokens.findIndex((t) => t.id === id), 1);
      return { ok: true };
    }
    return demoTokens;
  }
  if (resource === "projects") {
    if (method === "POST") {
      const p: Project = {
        id: Math.max(...projects.map((x) => x.id)) + 1, slug: `demo-${Date.now()}`, name: String(b.name), description: "",
        status: "activo", color: String(b.color || "#173f5f"), drive_folder_id: (b.drive_folder_id as string) ?? null,
        context_file_name: (b.context_file_name as string) ?? null, open_tasks: 0, done_tasks: 0,
      };
      projects.push(p);
      return p;
    }
    return projects.map((p) => ({
      ...p,
      open_tasks: tasks.filter((t) => t.project_id === p.id && t.status !== "hecha").length,
      done_tasks: tasks.filter((t) => t.project_id === p.id && t.status === "hecha").length,
    }));
  }
  if (resource === "tasks") {
    if (method === "GET") return tasks;
    if (method === "POST") {
      const t = { ...task(++nextId, (b.project_id as number) ?? null, String(b.title), "pendiente", null, 2), ...b } as Task;
      tasks = [t, ...tasks];
      return t;
    }
    if (method === "PATCH") {
      tasks = tasks.map((t) => (t.id === b.id ? { ...t, ...b, updated_at: new Date().toISOString() } : t));
      return tasks.find((t) => t.id === b.id);
    }
    if (method === "DELETE") {
      const id = Number(new URLSearchParams(qs).get("id"));
      tasks = tasks.filter((t) => t.id !== id);
      return { ok: true };
    }
  }
  if (resource === "leads") {
    if (method === "GET") return leads;
    if (method === "PATCH") {
      leads = leads.map((l) => (l.id === b.id ? { ...l, ...b } : l));
      return leads.find((l) => l.id === b.id);
    }
  }
  throw new Error(`Demo: ${method} ${path} no implementado`);
}

/** Fecha dd/mm/aaaa de hace n días, para que la demo tenga novedades de hoy y de ayer. */
const day = (n: number) => new Date(now - n * 86_400_000).toLocaleDateString("es-UY", { day: "2-digit", month: "2-digit", year: "numeric" });

const DEMO_CONTEXT = `# Proyecto: venta de páginas web — contexto

## 6. Decisiones tomadas

| Fecha | Decisión | Quién |
|---|---|---|
| 09/12/2026 | Se abre como proyecto separado | Agustín |
| 10/12/2026 | Precios aprobados: USD 350 de base como pago único | Francisco |
| 10/12/2026 | «Iniciar contacto» abre una ventana sobre el presupuesto | Francisco |
| ${day(1)} | Se suma la pregunta frecuente «¿La página web es mía?» | Francisco |
| ${day(0)} | El cotizador muestra cinco etapas fijas en la barra de avance | Agustín |

## 12. Nombre de la marca

- **Logo propuesto (12/12/2026, Agustín):** primera versión del logo de Estudio Orilla, hecha con Flow.
  ![Logo Estudio Orilla v1](https://drive.google.com/file/d/demo-logo-0001/view)

## 7. Pendientes y próximos pasos

1. Decidir el número de WhatsApp.
2. Publicar el cotizador con link público.
`;

export function demoDrive({ file, name, contexts }: { file?: string; name?: string; contexts?: boolean }): unknown {
  if (file) return DEMO_CONTEXT;
  if (contexts)
    return [
      { key: "paginas-web", label: "Páginas web", name: "CONTEXTO-proyecto-paginas-web.md", fileId: "c1", folder: "pw", modifiedTime: iso(1), webViewLink: "#", lastModifiedBy: "Agustín Berrutti", duplicates: false },
      { key: "roblox", label: "Roblox", name: "CONTEXTO-proyecto-roblox.md", fileId: "c3", folder: "ideas", modifiedTime: iso(34), webViewLink: "#", lastModifiedBy: "Francisco Cancela", duplicates: false },
      { key: "app-turnos", label: "App turnos", name: "CONTEXTO-proyecto-app-turnos.md", fileId: "c5", folder: "turnos", modifiedTime: iso(50), webViewLink: "#", lastModifiedBy: "Agustín Berrutti", duplicates: true },
    ];
  const files = [
    { id: "c1", name: "CONTEXTO-proyecto-paginas-web.md", mimeType: "text/markdown", modifiedTime: iso(1), webViewLink: "#", lastModifyingUser: { displayName: "Agustín Berrutti" } },
    { id: "c2", name: "cotizador-pagina-web.html", mimeType: "text/html", modifiedTime: iso(2), webViewLink: "#", lastModifyingUser: { displayName: "Agustín Berrutti" } },
    { id: "c3", name: "CONTEXTO-proyecto-roblox.md", mimeType: "text/markdown", modifiedTime: iso(34), webViewLink: "#", lastModifyingUser: { displayName: "Francisco Cancela" } },
    { id: "c4", name: "ragdoll-bowling", mimeType: "application/vnd.google-apps.folder", modifiedTime: iso(40), webViewLink: "#" },
  ];
  return { files: name ? files.filter((f) => f.name === name) : files };
}

/** Logo de ejemplo para el modo demo (bandas de olas en los colores del logo). */
export function demoImage(): string {
  const band = (y: number, c: string) => `<path d="M0 ${y} q25 -14 50 0 t50 0 t50 0 t50 0 V200 H0 Z" fill="${c}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#fff"/>${band(40, "#00AEEF")}${band(80, "#EC008C")}${band(120, "#FFF200")}${band(160, "#1A1A1A")}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
