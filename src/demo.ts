// Datos de ejemplo para ver la interfaz sin Google ni base de datos (npm run dev → /?demo).
// Nada de esto se usa en producción.
import type { Goal, Lead, MessageTemplate, Project, Prospect, Task } from "./types";

const now = Date.now();
const iso = (hoursAgo: number) => new Date(now - hoursAgo * 3600_000).toISOString();

const projects: Project[] = [
  { id: 1, slug: "paginas-web", name: "Páginas web", description: "Venta de páginas web a comercios locales.", status: "activo", color: "#0b7a85", drive_folder_id: "pw", context_file_name: "CONTEXTO-proyecto-paginas-web.md", open_tasks: 0, done_tasks: 0 },
  { id: 2, slug: "roblox", name: "Juego de Roblox", description: "Ragdoll Bowling y flujo semanal de ideas.", status: "activo", color: "#6a3fb5", drive_folder_id: "ideas", context_file_name: "CONTEXTO-proyecto-roblox.md", open_tasks: 0, done_tasks: 0 },
  { id: 3, slug: "dashboard", name: "Dashboard", description: "Este tablero.", status: "activo", color: "#173f5f", drive_folder_id: null, context_file_name: null, open_tasks: 0, done_tasks: 0 },
];

let nextId = 100;
const task = (id: number, project_id: number, title: string, status: Task["status"], assignee: string | null, priority: 1 | 2 | 3, due_date: string | null = null): Task =>
  ({ id, project_id, title, notes: "", status, assignee, priority, due_date, position: id * 1000, archived_at: null, created_by: "agustin", created_at: iso(30), updated_at: iso(2) });

let tasks: Task[] = [
  task(1, 1, "Decidir el número de WhatsApp del proyecto", "pendiente", null, 1),
  task(9, 1, "ELEGIR NOMBRE", "en_curso", "ambos", 1),
  task(2, 1, "Crear el correo del proyecto", "en_curso", "pancho", 1, "2026-12-12"),
  task(3, 1, "Publicar el cotizador con un link público", "pendiente", "agustin", 1, "2026-12-11"),
  task(4, 1, "Contactar las 8 peluquerías de Pocitos", "pendiente", "agustin", 2),
  task(5, 2, "Probar Ragdoll Bowling en Studio", "en_curso", "pancho", 2),
  task(6, 3, "Configurar Neon, Google y Vercel", "hecha", "agustin", 1),
  task(7, 1, "Armar la lista de rubros", "hecha", "pancho", 3),
  { ...task(8, 2, "Primer prototipo del juego", "hecha", "pancho", 2), archived_at: iso(4) },
];

let leads: Lead[] = [
  { id: 1, created_at: iso(1), business_name: "Bendito Peluquería", trade: "Belleza y estética", lang: "es", package_name: "Página web", total_usd: 500, needs_quote: false, included: ["Inicio y hasta cuatro bloques", "Agenda online nueva"], pending: [], answers: { Negocio: "Bendito Peluquería", Rubro: "Belleza y estética", Contenido: "Servicios, Galería", Acciones: "Reservar un turno", Reservas: "Nuevo sistema", Estructura: "Una página", Estilo: "Elegante" }, contact: null, visitor_id: "v1", source_url: "https://cotizador.example/", status: "nuevo", assignee: null, notes: "", visits: 2 },
  { id: 2, created_at: iso(26), business_name: "Kiosco Ana", trade: "Tienda", lang: "es", package_name: "Tienda online", total_usd: 950, needs_quote: true, included: ["Tienda con carrito"], pending: ["Más de 60 productos"], answers: { Negocio: "Kiosco Ana", Productos: "Más de 60" }, contact: null, visitor_id: "v2", source_url: "", status: "contactado", assignee: "pancho", notes: "Le escribimos por Instagram.", visits: 1 },
];

const prospect = (id: number, o: Partial<Prospect>): Prospect => ({
  id, project_id: 1, name: "", category: "Peluquería", zone: "Pocitos", phone: "", instagram: "", email: "", channel: "whatsapp",
  angle: "", message: "", status: "por_contactar", assignee: null, next_followup: null, notes: "", rating: null, reviews: null,
  address: "", maps_url: "", website: "", web_status: "sin_web", lang: "es", contacted_at: null, followed_up_at: null, lead_id: null,
  source: "importado", source_detail: "prospectos/peluquerias-pocitos-2026-12-10.md", created_by: "agustin",
  details: {}, place_id: "", mockup_code: `demo${id}`, mockup_views: 0, mockup_last_view: null, boceto_url: "", boceto_at: null, offers: [], bocetos: [], message_ready_at: null, review: "", review_at: null,
  created_at: iso(48), updated_at: iso(48), ...o,
});
const ymd = (daysFromNow: number) => new Date(now + daysFromNow * 86_400_000).toISOString().slice(0, 10);

let prospects: Prospect[] = [
  prospect(1, { name: "Verlet", phone: "098 840 034", boceto_url: "https://example.com/verlet", bocetos: ["https://example.com/verlet", "https://example.com/verlet/opcion-2/"], offers: ["Página web"], rating: 4.9, reviews: 53, place_id: "demo", review_at: iso(3),
    review: "# Revisión: Verlet (verlet)\n15/12/2026 · revisó Agustín · boceto de Francisco\n\n**Veredicto: Mandable con ajustes.** La portada se reconoce al instante; falta aliviar el peso.\n\n## Arreglar antes de mandar\n1. **La página pesa 1,7 MB** (todo el index.html). Pasar las fotos a archivos.\n\n## Notas\n| Criterio | Nota | Por qué |\n|---|---|---|\n| Primer vistazo en el celular | 5 | Nombre, rubro y botón a la vista. |\n", maps_url: "https://maps.google.com/?cid=1",
    details: {
      type: "Peluquería", hours: ["lunes a viernes: 10:00–19:00", "sábado: 9:00–14:00"],
      photos: ["https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=800&q=70", "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=600&q=70", "https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=600&q=70"],
      reviews: [
        { author: "Lucía M.", rating: 5, text: "Excelente atención, me encantó el color. Súper recomendable.", when: "hace 2 semanas" },
        { author: "Sofía", rating: 5, text: "Las chicas son divinas y la atención es de primera.", when: "hace un mes" },
      ],
    } }),
  prospect(2, { name: "Lehiner´s", phone: "094 482 455", boceto_url: "https://example.com/lehiners", bocetos: ["https://example.com/lehiners", "https://example.com/lehiners/opcion-2/", "https://example.com/lehiners/opcion-3/"], rating: 5, reviews: 118, status: "contactado", contacted_at: iso(80), next_followup: ymd(0), mockup_views: 2, mockup_last_view: iso(3), angle: "Vi que Lehiner´s tiene 5 estrellas con más de 100 reseñas en Google, pero no tiene página web." }),
  prospect(3, { name: "KADIN Peluquería", boceto_url: "https://example.com/kadin", offers: ["Página web", "Chatbot de WhatsApp"], message_ready_at: iso(2), phone: "2706 8004", instagram: "kadinuruguay", channel: "instagram", rating: 4.7, reviews: 647, web_status: "solo_redes", angle: "Vi que KADIN tiene casi 650 reseñas en Google, y quien los busca ahí termina solo en Instagram." }),
  prospect(4, { name: "Freak Estilistas", phone: "2624 3874", boceto_url: "https://example.com/freak", channel: "en_persona", rating: 4.8, reviews: 128, web_status: "web_rota", website: "freakestilistas.wixsite.com", status: "contactado", contacted_at: iso(200), followed_up_at: iso(100), next_followup: ymd(-1) }),
  ...([
    [6, "Barbería Lagomar", "Av. Giannattasio km 20, Lagomar", -34.8312, -55.9705],
    [7, "Estética Solymar", "Av. Gral. Rivera, Solymar", -34.8236, -55.9450],
    [8, "Peluquería El Pinar", "Av. Pérez Butler, El Pinar", -34.7945, -55.8890],
    [9, "Nails Shangrilá", "Calle Racine, Shangrilá", -34.8551, -56.0160],
  ] as const).map(([id, name, address, lat, lng]) =>
    prospect(id, { name, address, zone: "Ciudad de la Costa", channel: "en_persona", boceto_url: `https://example.com/${id}`, offers: ["Página web"], message_ready_at: iso(1),
      review: "**Veredicto: Mandable.**", review_at: iso(1),
      // 8: solo la zona (aproximado). 9: sin ubicar, para probar «Marcar en el mapa».
      details: id === 9 ? {} : { location: { lat, lng, by: id === 8 ? "zona" : "direccion", for: "" } } })),
  prospect(5, { name: "Café Rambla", category: "Café", zone: "Punta Carretas", phone: "099 111 222", rating: 4.6, reviews: 310, status: "interesado", source: "ia", source_detail: "Claude en Chrome · cafés en Punta Carretas", created_at: iso(5) }),
];
let demoOffers = ["Página web", "Herramienta para organizarse", "Automatización", "Chatbot de WhatsApp"];
let demoChecklist: Record<string, boolean> = { portfolio: true };
// Objetivos: el de contactar va de lunes a viernes de esta semana y se cuenta con los prospectos contactados.
const weekDay = (n: number) => { const d = new Date(now); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const goal = (g: Partial<Goal> & Pick<Goal, "id" | "title">): Goal => ({
  project_id: 1, notes: "", target: null, progress: 0, metric: "", start_date: weekDay(0), due_date: null, assignee: "ambos",
  status: "activo", current: 0, created_by: "agustin", created_at: iso(5), updated_at: iso(1), ...g,
});
let goals: Goal[] = [
  goal({ id: 1, title: "Contactar 10 personas esta semana", target: 10, metric: "contactados", start_date: weekDay(0), due_date: weekDay(4) }),
  goal({ id: 2, title: "Hacer 5 bocetos", target: 5, progress: 3, due_date: weekDay(4), assignee: "pancho" }),
  goal({ id: 3, title: "Elegir el nombre del estudio", status: "cumplido", due_date: weekDay(1) }),
];
const withCurrent = (g: Goal): Goal => ({
  ...g,
  current: g.metric === "contactados"
    ? prospects.filter((p) => p.contacted_at && p.contacted_at.slice(0, 10) >= g.start_date && p.contacted_at.slice(0, 10) <= (g.due_date ?? "9999")).length
    : g.progress,
});

let demoTemplates: MessageTemplate[] = [
  { id: "primero-es", label: "Primer mensaje", kind: "primero", lang: "es", text: "Hola, ¿qué tal? Soy {firma}, hago páginas web para comercios de Montevideo. {angulo} Les armé un boceto de cómo podría verse la suya: {boceto} ¿Qué te parece? Si no te interesa, decime y no te escribo más." },
  { id: "seguimiento-es", label: "Seguimiento", kind: "seguimiento", lang: "es", text: "Hola de nuevo, te escribo una sola vez más por si se te pasó el mensaje. Si te interesa ver el precio de una página para {negocio}, te paso el formulario. Si no, no te molesto más. ¡Gracias!" },
  { id: "cotizador-es", label: "Mandar el cotizador", kind: "cotizador", lang: "es", text: "¡Genial! Acá está el formulario: {link} Son unas pocas preguntas y al final ves el precio." },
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
    if (method === "PATCH" || method === "DELETE") {
      const index = projects.findIndex((p) => p.id === b.id);
      if (index < 0) throw new Error("Proyecto no encontrado");
      if (method === "PATCH") return Object.assign(projects[index], b);
      for (const item of [...tasks, ...goals]) if (item.project_id === b.id) item.project_id = null;
      return projects.splice(index, 1)[0];
    }
    return projects.map((p) => ({
      ...p,
      open_tasks: tasks.filter((t) => t.project_id === p.id && t.status !== "hecha").length,
      done_tasks: tasks.filter((t) => t.project_id === p.id && t.status === "hecha").length,
    }));
  }
  if (resource === "goals") {
    if (method === "GET") return goals.map(withCurrent);
    if (method === "POST") {
      const g = goal({ ...(b as Partial<Goal>), id: ++nextId, title: String(b.title) });
      goals = [g, ...goals];
      return withCurrent(g);
    }
    if (method === "PATCH") {
      const { add, ...changes } = b as Partial<Goal> & { add?: number };
      goals = goals.map((g) => (g.id === b.id ? { ...g, ...changes, progress: Math.max(0, (changes.progress ?? g.progress) + (add ?? 0)), updated_at: new Date().toISOString() } : g));
      return withCurrent(goals.find((g) => g.id === b.id)!);
    }
    if (method === "DELETE") {
      const id = Number(new URLSearchParams(qs).get("id"));
      goals = goals.filter((g) => g.id !== id);
      return { ok: true };
    }
  }
  if (resource === "products") return DEMO_PRODUCTS;
  if (resource === "tasks") {
    const byOrder = (a: Task, c: Task) => (a.position ?? 0) - (c.position ?? 0) || c.id - a.id;
    if (method === "GET")
      return new URLSearchParams(qs).get("archived") ? tasks.filter((t) => t.archived_at) : tasks.filter((t) => !t.archived_at).sort(byOrder);
    if (method === "PATCH" && Array.isArray(b.ids)) {
      const ids = b.ids as number[];
      tasks = tasks.map((t) => (ids.includes(t.id) ? { ...t, archived_at: b.archived ? new Date().toISOString() : null } : t));
      return tasks.filter((t) => ids.includes(t.id));
    }
    if (method === "PATCH" && typeof b.archived === "boolean") {
      const { archived, ...rest } = b;
      Object.assign(b, rest, { archived_at: archived ? new Date().toISOString() : null });
      delete (b as Record<string, unknown>).archived;
    }
    if (method === "POST") {
      const top = Math.min(0, ...tasks.map((t) => t.position ?? 0)) - 1000;
      const t = { ...task(++nextId, (b.project_id as number) ?? null, String(b.title), "pendiente", null, 2), position: top, ...b } as Task;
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
  if (resource === "prospects") {
    const q = new URLSearchParams(qs);
    if (method === "GET" && q.get("locate"))
      return q.get("locate")!.split(",").map(Number).map((id) => ({ id, location: prospects.find((p) => p.id === id)?.details.location ?? null }));
    if (method === "GET") return q.get("checklist") ? demoChecklist : q.get("offers") ? demoOffers : q.get("templates") ? demoTemplates : prospects;
    if (method === "PUT" && b.offers) return (demoOffers = b.offers as string[]);
    if (method === "PUT" && b.checklist) return (demoChecklist = b.checklist as Record<string, boolean>);
    if (method === "PUT") return (demoTemplates = b.templates as MessageTemplate[]);
    if (method === "POST") {
      const p = prospect(++nextId, { ...(b as Partial<Prospect>), source: "manual", source_detail: "", created_at: new Date().toISOString() });
      prospects = [p, ...prospects];
      return p;
    }
    if (method === "PATCH") {
      if (b.action === "ubicar") {
        const location = { lat: Number(b.lat), lng: Number(b.lng), by: "mano" as const };
        prospects = prospects.map((p) => (p.id === b.id ? { ...p, details: { ...p.details, location } } : p));
        return { id: b.id, location };
      }
      if (b.action === "google") throw new Error("Falta configurar GOOGLE_PLACES_KEY en Vercel para completar datos desde Google");
      const { action, message_ready, ...changes } = b as Partial<Prospect> & { action?: string; message_ready?: boolean };
      if (message_ready !== undefined) Object.assign(changes, { message_ready_at: message_ready ? new Date().toISOString() : null });
      if (action === "contactado") Object.assign(changes, { status: "contactado", contacted_at: new Date().toISOString(), next_followup: ymd(3) });
      if (action === "seguimiento") Object.assign(changes, { followed_up_at: new Date().toISOString(), next_followup: ymd(4) });
      prospects = prospects.map((p) => (p.id === b.id ? { ...p, ...changes, updated_at: new Date().toISOString() } : p));
      return prospects.find((p) => p.id === b.id);
    }
    if (method === "DELETE") {
      prospects = prospects.filter((p) => p.id !== Number(q.get("id")));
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

/** Productos de ejemplo: los reales son de uso interno y solo los entrega el servidor. */
const DEMO_PRODUCTS = [
  {
    slug: "ejemplo", title: "Producto de ejemplo", tagline: "En modo demo no se muestran los productos reales.",
    status: { label: "Demo", tone: "warn" }, art: "web", priceShort: "USD 000",
    summary: "Los productos reales son de **uso interno** y llegan del servidor con la sesión iniciada.",
    prices: { title: "Precios", rows: [{ label: "Base", value: "USD 000" }] },
    sections: [{ title: "Pasos", ordered: true, items: ["**Uno.** Texto de ejemplo.", "**Dos.** Más texto."] }],
    updated: "01/01/2026",
  },
];
