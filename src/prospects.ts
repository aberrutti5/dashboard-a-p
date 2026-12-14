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

/** Link público del boceto del negocio. */
export const mockupUrl = (p: Prospect) => `${location.origin}/m/${p.mockup_code}`;

/** Fase 2: ya tiene su boceto propio, hecho a mano. Recién ahí se le escribe. */
export const hasBoceto = (p: Prospect) => /^https:\/\//.test(p.boceto_url ?? "");

/** Comando para hacer el boceto en la compu (Claude Code, carpeta clips). */
export const bocetoCommand = (p: Prospect) => `/boceto ${p.id} ${p.name}`;

/** ¿Toca hacer algo hoy con este prospecto? */
export function dueToday(p: Prospect, today = todayYmd()): "contactar" | "vio_boceto" | "seguimiento" | "sin_respuesta" | "recordatorio" | null {
  // Sin boceto propio todavía no se le escribe (fase 1).
  if (p.status === "por_contactar") return hasBoceto(p) ? "contactar" : null;
  // Abrió el boceto después de que le escribimos: conviene escribirle ya.
  if (p.status === "contactado" && p.mockup_last_view && (!p.contacted_at || p.mockup_last_view > p.contacted_at)) return "vio_boceto";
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
/**
 * Ángulo armado con los datos del negocio, para cuando no se escribió uno a mano.
 * Va en la voz de quien escribe y termina con punto.
 */
export function suggestAngle(p: Prospect): string {
  const rating = p.rating === null || p.rating === "" ? null : Number(p.rating);
  const proof = rating && p.reviews
    ? `tiene ${rating.toLocaleString("es-UY")} estrellas con ${p.reviews} reseñas en Google`
    : p.reviews ? `tiene ${p.reviews} reseñas en Google` : rating ? `tiene ${rating.toLocaleString("es-UY")} estrellas en Google` : "";
  const praise = topPraise(p);
  const lead = proof ? `Vi que ${p.name} ${proof}${praise ? ` y que sus clientes destacan ${praise}` : ""}` : `Vi ${p.name} en Google Maps`;
  switch (p.web_status) {
    case "sin_web": return `${lead}, pero quien los busca no encuentra una página web.`;
    case "web_rota": return `${lead}, pero el link a su web que aparece en Google${p.website ? ` (${p.website})` : ""} no funciona.`;
    case "solo_redes": return `${lead}, pero quien los busca termina solo en Instagram.`;
    case "link_whatsapp": return `${lead}, y que desde ahí les escriben directo por WhatsApp, sin ver antes sus servicios.`;
    case "web_floja": return `${lead}, y que su web no muestra todo lo que hacen.`;
    default: return `${lead}.`;
  }
}

/** Lo que más elogian las reseñas, si alguna palabra se repite (ej. «la atención»). */
function topPraise(p: Prospect): string {
  const texts = (p.details?.reviews ?? []).filter((r) => (r.rating ?? 5) >= 4).map((r) => r.text.toLowerCase());
  if (texts.length < 2) return "";
  const topics: [RegExp, string][] = [
    [/atenci[oó]n|atienden|amabl|divin|c[aá]lid/, "la atención"],
    [/profesional/, "lo profesionales que son"],
    [/precio|barat|accesible/, "los precios"],
    [/limpi|higien/, "lo limpio del lugar"],
    [/r[aá]pid|puntual/, "la rapidez"],
    [/rico|delicios|sabros/, "lo rica que es la comida"],
    [/ambiente|lugar|lindo|hermos/, "el lugar"],
    [/corte|color|peinad|manos/, "el trabajo"],
  ];
  const hits = topics.map(([re, label]) => [label, texts.filter((t) => re.test(t)).length] as const).sort((a, b) => b[1] - a[1]);
  return hits[0][1] >= 2 ? hits[0][0] : "";
}

export function buildMessage(p: Prospect, kind: TemplateKind, templates: MessageTemplate[], signer: string): string {
  // El primer mensaje propio (ej. el que deja /boceto) también lleva sus {variables}, como {boceto}.
  const own = kind === "primero" ? p.message.trim() : "";
  const t = own ? { text: own } : templates.find((x) => x.kind === kind && x.lang === p.lang) ?? templates.find((x) => x.kind === kind);
  if (!t) return "";
  const vars: Record<string, string> = {
    negocio: p.name,
    angulo: p.angle.trim() || suggestAngle(p),
    boceto: mockupUrl(p),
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
