// Lógica de prospectos que no depende de la interfaz: puntaje, número de WhatsApp, mensajes y qué toca hoy.
import { FORM_URL } from "./config";
import type { MessageTemplate, Prospect, TemplateKind, WebStatus } from "./types";

/** Fecha de hoy (AAAA-MM-DD) en la hora local. */
export function todayYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const WEB_POINTS: Record<WebStatus, [number, string]> = {
  sin_web: [35, "No tiene web"],
  web_rota: [35, "Su web no funciona"],
  link_whatsapp: [28, "Su «web» es un link de WhatsApp"],
  solo_redes: [28, "Solo tiene redes"],
  web_floja: [12, "Su web es floja"],
  tiene_web: [0, "Ya tiene una web que funciona"],
  "": [8, "Web sin revisar"],
};

export type ScoreDetail = { total: number; reasons: { points: number; text: string }[] };

/**
 * Puntaje de 0 a 100: cuánto vale escribirle primero. Criterios (investigación del 13/12/2026, ver contexto sección 13):
 * - Negocio activo y con clientes: reseñas (lo ideal, de 20 en adelante) y nota de 4 o más.
 * - Le falta la web, o la que tiene no sirve.
 * - Se le puede escribir: un celular (WhatsApp) vale más que un fijo, que no sirve para mensajes.
 * - Invierte en su imagen: Instagram activo.
 */
export function scoreDetail(p: Prospect): ScoreDetail {
  const reasons: ScoreDetail["reasons"] = [];
  const add = (points: number, text: string) => reasons.push({ points: Math.round(points), text });
  const reviews = p.reviews ?? null;
  const rating = p.rating === null || p.rating === "" ? null : Number(p.rating);

  if (reviews === null) add(5, "Reseñas sin cargar");
  else if (reviews < 10) add(0, `Pocas reseñas (${reviews}): puede ser nuevo o poco activo`);
  else add(Math.min(25, 8 + Math.log10(reviews) * 7), `${reviews} reseñas: negocio con clientes`);

  if (rating === null) add(5, "Nota sin cargar");
  else if (rating >= 4.5) add(15, `Nota ${rating.toLocaleString("es-UY")}: los clientes lo quieren`);
  else if (rating >= 4) add(10, `Nota ${rating.toLocaleString("es-UY")}`);
  else add(0, `Nota ${rating.toLocaleString("es-UY")}: por debajo de 4`);

  const [webPoints, webText] = WEB_POINTS[p.web_status];
  add(webPoints, webText);

  if (waNumber(p.phone)) add(15, "Celular: se le puede escribir por WhatsApp");
  else if (p.instagram || p.email) add(8, p.instagram ? "Sin celular, pero con Instagram" : "Sin celular, pero con email");
  else if (p.phone) add(0, "Solo teléfono fijo: hay que ir en persona o llamar");
  else add(0, "Sin forma de contacto cargada");

  if (p.instagram) add(10, "Tiene Instagram: invierte en su imagen");

  return { total: Math.max(0, Math.min(100, reasons.reduce((n, r) => n + r.points, 0))), reasons };
}

export const score = (p: Prospect) => scoreDetail(p).total;

/** ¿Es horario razonable para escribirle a un comercio? Lunes a viernes de 9 a 19, sábado de 10 a 13. */
export function goodTimeToWrite(d = new Date()): boolean {
  const h = d.getHours() + d.getMinutes() / 60;
  const day = d.getDay();
  if (day >= 1 && day <= 5) return h >= 9 && h < 19;
  if (day === 6) return h >= 10 && h < 13;
  return false;
}

/**
 * Número para wa.me (solo dígitos, con código de país), o null si no parece tener WhatsApp.
 * En Uruguay los celulares empiezan con 09; los fijos (2…, 4…) no tienen WhatsApp.
 */
export function waNumber(phone: string): string | null {
  const raw = phone.trim();
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  if (raw.startsWith("+") || digits.startsWith("00")) {
    const n = digits.replace(/^00/, "");
    if (n.startsWith("598")) return /^5989\d{7}$/.test(n) ? n : null;
    return n.length >= 8 ? n : null;
  }
  if (/^09\d{7}$/.test(digits)) return `598${digits.slice(1)}`;
  if (/^5989\d{7}$/.test(digits)) return digits;
  return null;
}

/** ¿Toca hacer algo hoy con este prospecto? */
export function dueToday(p: Prospect, today = todayYmd()): "contactar" | "seguimiento" | "sin_respuesta" | "recordatorio" | null {
  if (p.status === "por_contactar") return "contactar";
  if (!p.next_followup || p.next_followup.slice(0, 10) > today) return null;
  if (p.status === "contactado") return p.followed_up_at ? "sin_respuesta" : "seguimiento";
  if (p.status === "respondio" || p.status === "interesado") return "recordatorio";
  return null;
}

/** Qué mensaje corresponde mandar ahora. */
export function nextKind(p: Prospect): TemplateKind {
  if (p.status === "por_contactar") return "primero";
  if (p.status === "contactado") return "seguimiento";
  return "cotizador";
}

/** Arma el mensaje: el escrito a mano para el primer contacto, o la plantilla con los datos del negocio. */
export function buildMessage(p: Prospect, kind: TemplateKind, templates: MessageTemplate[], signer: string): string {
  if (kind === "primero" && p.message.trim()) return p.message.trim();
  const t = templates.find((x) => x.kind === kind && x.lang === p.lang) ?? templates.find((x) => x.kind === kind);
  if (!t) return "";
  const vars: Record<string, string> = {
    negocio: p.name,
    angulo: p.angle.trim(),
    firma: signer,
    zona: p.zone,
    rubro: p.category,
    link: FORM_URL || "[link del cotizador]",
  };
  return t.text
    .replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m))
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function waLink(number: string, text: string) {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

export function instagramLink(handle: string) {
  return `https://instagram.com/${handle.replace(/^@/, "")}`;
}
