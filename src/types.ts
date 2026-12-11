export type Project = {
  id: number;
  slug: string;
  name: string;
  description: string;
  status: "activo" | "pausado" | "terminado";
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
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type LeadStatus = "nuevo" | "contactado" | "en_conversacion" | "ganado" | "perdido" | "descartado";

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

const NAMES: Record<string, string> = { agustin: "Agustín", pancho: "Pancho" };

export const personName = (id: string | null | undefined) =>
  !id ? "Sin asignar" : NAMES[id] ?? id.charAt(0).toUpperCase() + id.slice(1);
