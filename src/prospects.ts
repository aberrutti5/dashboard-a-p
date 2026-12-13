// Lógica de prospectos que no depende de la interfaz: puntaje, número de WhatsApp, mensajes y qué toca hoy.
import { FORM_URL } from "./config";
import type { MessageTemplate, Prospect, TemplateKind, WebStatus } from "./types";

/** Fecha de hoy (AAAA-MM-DD) en la hora local. */
export function todayYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const WEB_POINTS: Record<WebStatus, number> = {
  sin_web: 40, web_rota: 40, link_whatsapp: 32, solo_redes: 30, web_floja: 15, tiene_web: 0, "": 10,
};

/**
 * Puntaje de 0 a 100: cuánto vale escribirle primero.
 * Pesa más un negocio activo (muchas reseñas, buena nota) al que le falta la web.
 */
export function score(p: Prospect): number {
  const reviews = p.reviews ?? 0;
  const rating = p.rating === null || p.rating === "" ? 0 : Number(p.rating);
  const activity = Math.min(35, Math.log10(reviews + 1) * 13); // 10 reseñas ≈ 13, 100 ≈ 26, 500 ≈ 35
  const quality = rating ? Math.max(0, (rating - 3.5) / 1.5) * 25 : 0; // 3,5 o menos = 0; 5 = 25
  return Math.round(activity + quality + WEB_POINTS[p.web_status]);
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
