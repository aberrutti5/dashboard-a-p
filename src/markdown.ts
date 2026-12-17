import DOMPurify from "dompurify";
import { marked } from "marked";

/** Convierte markdown en HTML seguro (los contextos los edita más de una persona y herramienta). */
export function renderMarkdown(md: string): string {
  const html = marked.parse(md, { async: false, gfm: true }) as string;
  const clean = DOMPurify.sanitize(html);
  // Los enlaces se abren en otra pestaña.
  return clean
    .replace(/<a href=/g, '<a target="_blank" rel="noopener noreferrer" href=')
    // Las imágenes de Drive no se pueden mostrar directo (son privadas): la página las carga por el servidor.
    .replace(/<img([^>]*?)src="([^"]+)"/g, (all, before: string, src: string) => {
      const id = driveFileId(src);
      return id ? `<img${before}data-drive-image="${id}"` : all;
    });
}

export type Section = { level: number; title: string; body: string };

/** Divide el markdown en secciones por encabezado (##, ###…). */
export function sections(md: string): Section[] {
  const out: Section[] = [];
  let current: Section | null = null;
  let inCode = false;
  for (const line of md.split(/\r?\n/)) {
    if (line.startsWith("```")) inCode = !inCode;
    const h = !inCode && line.match(/^(#{2,4})\s+(.*)$/);
    if (h) {
      current = { level: h[1].length, title: h[2].trim(), body: "" };
      out.push(current);
    } else if (current) {
      current.body += line + "\n";
    }
  }
  return out;
}

/** Sección cuyo título contiene el texto (sin distinguir mayúsculas). Incluye sus subsecciones. */
export function sectionText(md: string, match: RegExp): string | null {
  const all = sections(md);
  const i = all.findIndex((s) => match.test(s.title));
  if (i < 0) return null;
  let text = all[i].body;
  for (let j = i + 1; j < all.length && all[j].level > all[i].level; j++) {
    text += `${"#".repeat(all[j].level)} ${all[j].title}\n${all[j].body}`;
  }
  return text.trim();
}

/** Filas de la primera tabla markdown de un texto (sin encabezado ni separador). */
export function tableRows(text: string): string[][] {
  const lines = text.split("\n").filter((l) => l.trim().startsWith("|"));
  return lines
    .slice(2)
    .map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
}

/** Las últimas decisiones de la tabla de «Decisiones tomadas», de la más nueva a la más vieja. */
export function latestDecisions(md: string, count = 5) {
  const text = sectionText(md, /decisiones/i);
  if (!text) return [];
  const rows = tableRows(text).filter((r) => r.length >= 2);
  const items = rows.length
    ? rows.map(([date, decision, who]) => ({ date, decision, who: who ?? "" }))
    : // Sin tabla: lista con viñetas, con la fecha opcional al principio («**08/12/2026: …**»).
      text
        .split("\n")
        .filter((l) => /^\s*[-*]\s+/.test(l))
        .map((l) => {
          const item = l.replace(/^\s*[-*]\s+/, "");
          const date = item.match(/\b(\d{2}\/\d{2}\/\d{4})\b/)?.[1] ?? "";
          const decision = date ? item.replace(new RegExp(`(\\*\\*)?${date}:?\\s*`), "$1") : item;
          return { date, decision, who: "" };
        });
  return items.slice(-count).reverse();
}

export type Entry = {
  date: string;
  decision: string;
  who: string;
  section: string;
  /** Línea del documento (desde 0) donde está la entrada: para abrir el contexto en esa parte. */
  line?: number;
  /** Imagen de Drive que acompaña la entrada (por ejemplo, un logo): `![texto](link de Drive)`. */
  image?: { id: string; alt: string };
};

const IMAGE = /!\[([^\]]*)\]\(([^)\s]+)\)/;

/** Id de un archivo de Drive a partir de su link (…/file/d/ID/… o …?id=ID). */
export function driveFileId(url: string): string | null {
  return url.match(/\/d\/([A-Za-z0-9_-]{10,})/)?.[1] ?? url.match(/[?&]id=([A-Za-z0-9_-]{10,})/)?.[1] ?? null;
}

function imageIn(text: string): Entry["image"] {
  const m = text.match(IMAGE);
  const id = m && driveFileId(m[2]);
  return id ? { id, alt: m[1] } : undefined;
}

const DATE = /\b(\d{2})\/(\d{2})\/(\d{4})\b/;
const sortKey = (date: string) => date.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3$2$1");
const NAME = "[A-ZÁÉÍÓÚÑ][\\wáéíóúñ]+";
/** Párrafo que empieza en negrita con la fecha adentro: «**Idea nueva: Cima (14/12/2026, Agustín).** …». */
const BOLD_LEAD = /^\*\*[^*]*\b\d{2}\/\d{2}\/\d{4}\b[^*]*\*\*/;

/** Quién lo escribió: «(11/12/2026, Francisco)», «(Agustín, 12/12/2026)» o «14/12/2026 (Francisco)». */
function whoOf(t: string, date: string): string {
  return (
    t.match(new RegExp(`${date},\\s*(${NAME})`))?.[1] ??
    t.match(new RegExp(`\\((${NAME}),\\s*${date}\\)`))?.[1] ??
    t.match(new RegExp(`${date}\\s*\\((${NAME})\\)`))?.[1] ??
    ""
  );
}

/**
 * Saca la fecha y el autor que ya se muestran aparte. Del paréntesis que los tiene se quitan solo esas partes:
 * «Mush (id 19, 14/12/2026, Francisco)» → «Mush (id 19)». Una fecha dentro de una frase («revisado el 14/12/2026») queda.
 */
function cleanDecision(t: string, date: string, who: string): string {
  return t
    .replace(new RegExp(IMAGE.source, "g"), "")
    .replace(/^[-*]\s+/, "")
    .replace(/\s*\(([^()]*)\)/, (all, inner: string) => {
      const parts = inner.split(/,\s*/);
      if (!parts.includes(date)) return all;
      const rest = parts.filter((p) => p !== date && p !== who);
      return rest.length ? ` (${rest.join(", ")})` : "";
    })
    .replace(new RegExp(`^(\\*\\*)?${date}:?\\s*`), "$1")
    .trim();
}

/**
 * Lo más nuevo de todo el contexto, en cualquier sección: filas de tabla que empiezan con fecha, viñetas y
 * párrafos en negrita que llevan una fecha, y secciones nuevas con fecha en el título («## 17. … — 14/12/2026»).
 * De la más nueva a la más vieja; con la misma fecha, gana la que está más abajo (el feed después pone primero
 * lo que apareció más recién, aunque esté más arriba en el documento).
 */
export function latestEntries(md: string, count = 4, today = new Date()): Entry[] {
  const limit = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
  // w = 1: la fecha solo aparece al pasar («revisado el 14/12/2026»), sin autor. Con la misma fecha va después.
  const found: (Entry & { i: number; w?: number })[] = [];
  let section = "";
  let inCode = false;
  let lastLine = -2;
  md.split(/\r?\n/).forEach((line, i) => {
    if (line.startsWith("```")) inCode = !inCode;
    if (inCode) return;
    const h = line.match(/^(#{2,4})\s+(.*)$/);
    if (h) {
      const title = h[2].replace(/\s*[—(].*$/, "").trim();
      // Sección nueva con fecha en el título: también es una novedad.
      const dated = h[2].match(new RegExp(`\\s+—\\s+(${DATE.source})\\s*$`));
      const parent = section;
      if (h[1].length === 2) section = title;
      if (dated && sortKey(dated[1]) <= limit) {
        found.push({ date: dated[1], decision: `Sección nueva: ${title}`, who: "", section: h[1].length === 2 ? title : parent, i });
        lastLine = i;
      }
      return;
    }
    const t = line.trim();
    // Una imagen sola en la línea siguiente a una entrada es parte de esa entrada.
    if (i === lastLine + 1 && IMAGE.test(t) && t.replace(IMAGE, "").trim() === "") {
      const last = found[found.length - 1];
      if (last && !last.image) last.image = imageIn(t);
      lastLine = i;
      return;
    }
    let entry: (Entry & { w?: number }) | null = null;
    if (t.startsWith("|")) {
      const [date, decision, who] = t.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      if (date && decision && /^\d{2}\/\d{2}\/\d{4}$/.test(date)) entry = { date, decision, who: who ?? "", section };
    } else if (/^[-*]\s+/.test(t) || BOLD_LEAD.test(t)) {
      // En un párrafo en negrita, la fecha tiene que estar en la parte en negrita del principio.
      const date = (BOLD_LEAD.test(t) && !/^[-*]\s+/.test(t) ? t.match(BOLD_LEAD)![0] : t).match(DATE)?.[0];
      if (date) {
        const who = whoOf(t, date);
        const atStart = new RegExp(`^([-*]\\s+)?(\\*\\*)?${date}`).test(t);
        entry = { date, decision: cleanDecision(t, date, who), who, section, image: imageIn(t), w: who || atStart ? 0 : 1 };
      }
    }
    // Las fechas futuras son plazos, no novedades.
    if (entry && sortKey(entry.date) <= limit) {
      found.push({ ...entry, i });
      lastLine = i;
    }
  });
  return found
    .sort((a, b) => sortKey(b.date).localeCompare(sortKey(a.date)) || (a.w ?? 0) - (b.w ?? 0) || b.i - a.i)
    .slice(0, count)
    .map(({ i, w: _w, ...e }) => ({ ...e, line: i }));
}

/**
 * Comienzo del texto visible de una línea del markdown, pasado por `squash`: sirve para encontrar esa parte en
 * el HTML ya armado (comparando con `squash(textContent)`). En una fila de tabla se usa la celda más larga; en
 * un encabezado, su título.
 */
export function lineSnippet(md: string, line: number, length = 40): string {
  let t = (md.split(/\r?\n/)[line] ?? "").trim();
  if (t.startsWith("|")) {
    const cells = t.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    t = cells.reduce((a, b) => (b.length > a.length ? b : a), "");
  }
  t = t
    .replace(/^#{1,6}\s+/, "")
    .replace(/^([-*+]|\d+\.)\s+/, "")
    .replace(/^>\s*/, "")
    .replace(new RegExp(IMAGE.source, "g"), "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "");
  return squash(t).slice(0, length);
}

/** Texto sin espacios ni caracteres que el markdown usa como marcas, para comparar markdown con HTML. */
export const squash = (text: string) => text.replace(/[\s*_`~\\]/g, "");

/** Texto plano sin marcas de markdown, para resúmenes cortos. */
export function plain(md: string): string {
  return md
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/«|»/g, "\"");
}
