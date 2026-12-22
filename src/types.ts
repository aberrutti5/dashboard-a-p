export type Project = {
  id: number;
  slug: string;
  name: string;
  description: string;
  status: "activo" | "pausado" | "terminado";
  icon?: string | null;
  color: string;
  drive_folder_id: string | null;
  context_file_name: string | null;
  open_tasks: number;
  done_tasks: number;
};

export type TaskStatus = "pendiente" | "en_curso" | "hecha";

export type Task = {
  id: number;
  project_id: number | null;
  title: string;
  notes: string;
  status: TaskStatus;
  assignee: string | null;
  priority: 1 | 2 | 3;
  due_date: string | null;
  /** Orden a mano dentro de la columna (menor = más arriba). Compartido entre los dos. */
  position: number | null;
  /** Archivada: no aparece en el tablero ni en Inicio. */
  archived_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type GoalStatus = "activo" | "cumplido" | "no_cumplido";
/** Cómo se mide: "" = a mano; "contactados" = negocios marcados como contactados en Prospectos entre las dos fechas. */
export type GoalMetric = "" | "contactados";

export type Goal = {
  id: number;
  project_id: number | null;
  title: string;
  notes: string;
  /** Meta numérica (ej. 10). Null = objetivo sin número: se cumple o no. */
  target: number | null;
  /** Avance cargado a mano (solo cuenta si metric es ""). */
  progress: number;
  metric: GoalMetric;
  start_date: string;
  due_date: string | null;
  assignee: string | null;
  status: GoalStatus;
  /** Avance real: el contado solo o el cargado a mano. Lo calcula la API. */
  current: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export const GOAL_STATUS: { id: GoalStatus; label: string }[] = [
  { id: "activo", label: "En curso" },
  { id: "cumplido", label: "Cumplido" },
  { id: "no_cumplido", label: "No llegamos" },
];

export const GOAL_METRICS: { id: GoalMetric; label: string }[] = [
  { id: "", label: "Lo cargo a mano" },
  { id: "contactados", label: "Solo: negocios contactados en Prospectos" },
];

export type LeadStatus ="nuevo" | "contactado" | "en_conversacion" | "ganado" | "perdido" | "descartado";

export type Lead = {
  id: number;
  created_at: string;
  business_name: string;
  trade: string;
  lang: string;
  package_name: string;
  total_usd: string | number | null;
  needs_quote: boolean;
  included: string[];
  pending: string[];
  answers: Record<string, unknown>;
  contact: Record<string, unknown> | null;
  visitor_id: string | null;
  source_url: string;
  status: LeadStatus;
  assignee: string | null;
  notes: string;
  visits: number;
};

export type Me = { me: { id: string; initialPassword: boolean }; team: { id: string }[] };

export const TASK_STATUS: { id: TaskStatus; label: string }[] = [
  { id: "pendiente", label: "Pendiente" },
  { id: "en_curso", label: "En curso" },
  { id: "hecha", label: "Hecha" },
];

export const LEAD_STATUS: { id: LeadStatus; label: string }[] = [
  { id: "nuevo", label: "Nuevo" },
  { id: "contactado", label: "Contactado" },
  { id: "en_conversacion", label: "En conversación" },
  { id: "ganado", label: "Ganado" },
  { id: "perdido", label: "Perdido" },
  { id: "descartado", label: "Descartado" },
];

export const PRIORITY = { 1: "Alta", 2: "Media", 3: "Baja" } as const;

const NAMES: Record<string, string> = { agustin: "Agustín", pancho: "Pancho", ambos: "Ambos" };

/** Valor de `assignee` para una tarea de los dos (solo en tareas). */
export const BOTH = "ambos";

/** Si la tarea le toca a esa persona: es suya o es de los dos. */
export const isFor = (assignee: string | null, person: string) => assignee === person || assignee === BOTH;

export const personName = (id: string | null | undefined) =>
  !id ? "Sin asignar" : NAMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1);

export type ProspectStatus = "por_contactar" | "contactado" | "respondio" | "interesado" | "cliente" | "descartado";
export type Channel = "" | "whatsapp" | "email" | "instagram" | "en_persona";
export type WebStatus = "" | "sin_web" | "web_rota" | "solo_redes" | "link_whatsapp" | "web_floja" | "tiene_web";

export type Prospect = {
  id: number;
  project_id: number | null;
  name: string;
  category: string;
  zone: string;
  phone: string;
  instagram: string;
  email: string;
  channel: Channel;
  angle: string;
  message: string;
  status: ProspectStatus;
  assignee: string | null;
  next_followup: string | null;
  notes: string;
  rating: string | number | null;
  reviews: number | null;
  address: string;
  maps_url: string;
  website: string;
  web_status: WebStatus;
  lang: "es" | "en";
  contacted_at: string | null;
  followed_up_at: string | null;
  lead_id: number | null;
  source: ProspectSource;
  source_detail: string;
  details: ProspectDetails;
  place_id: string;
  mockup_code: string;
  mockup_views: number;
  mockup_last_view: string | null;
  /** Boceto propio hecho a mano (fase 2). Vacío = fase 1, todavía sin boceto. */
  boceto_url: string;
  boceto_at: string | null;
  offers: string[];
  bocetos: string[];
  boceto_engines?: Record<string, "codex" | "claude">;
  /** Última revisión del boceto (markdown de /revisar). Vacío = sin revisar. */
  review: string;
  review_at: string | null;
  message_ready_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ProspectSource = "manual" | "ia" | "places_api" | "importado" | "cotizador" | "otro";

export const SOURCE_LABEL: Record<ProspectSource, string> = {
  manual: "A mano",
  ia: "IA / API",
  places_api: "Google Places",
  importado: "Importado",
  cotizador: "Cotizador",
  otro: "Otro",
};

export type TemplateKind = "primero" | "seguimiento" | "cotizador";
export type MessageTemplate = { id: string; label: string; kind: TemplateKind; lang: "es" | "en"; text: string };

export const PROSPECT_STATUS: { id: ProspectStatus; label: string }[] = [
  { id: "por_contactar", label: "Por contactar" },
  { id: "contactado", label: "Contactado" },
  { id: "respondio", label: "Respondió" },
  { id: "interesado", label: "Interesado" },
  { id: "cliente", label: "Cliente" },
  { id: "descartado", label: "Descartado" },
];

export const CHANNELS: { id: Channel; label: string }[] = [
  { id: "whatsapp", label: "WhatsApp" },
  { id: "instagram", label: "Instagram" },
  { id: "email", label: "Email" },
  { id: "en_persona", label: "En persona" },
  { id: "", label: "Sin definir" },
];

export const WEB_STATUS: { id: WebStatus; label: string }[] = [
  { id: "sin_web", label: "Sin web" },
  { id: "web_rota", label: "Web rota" },
  { id: "solo_redes", label: "Solo redes" },
  { id: "link_whatsapp", label: "Solo link de WhatsApp" },
  { id: "web_floja", label: "Web floja" },
  { id: "tiene_web", label: "Tiene web" },
  { id: "", label: "Sin revisar" },
];

export type ProspectReview = { author: string; rating: number | null; text: string; when: string };

/** Datos ampliados del negocio (de Google o cargados a mano), para personalizar el mensaje y el boceto. */
export type ProspectDetails = {
  photos?: string[];
  services?: string[];
  hours?: string[];
  reviews?: ProspectReview[];
  description?: string;
  summary?: string;
  type?: string;
  /** Guion propio para ir en persona (si está vacío se arma uno con sus datos). */
  script?: string;
  /** Pasada a «Lista para entregar» a mano, sin esperar la revisión ni el guion (necesita boceto). */
  ready_by_hand?: boolean;
  /** Barra «Conocenos» y cierre de Onda estudio en el boceto (apagados por defecto, para visitas en persona). */
  conocenos?: boolean;
  /** Precio final que muestra el cierre del boceto, sin cotizador (necesita conocenos). Sin precio = no se muestra. */
  precio?: number;
  moneda?: "USD" | "UYU";
  /** Dónde está (lo completa la ruta de la fase 2: link de Maps, OpenStreetMap o a mano). */
  location?: { lat: number; lng: number; by?: "maps" | "direccion" | "zona" | "mano"; for?: string };
};
