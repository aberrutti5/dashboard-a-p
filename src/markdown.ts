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

/**
 * Lo más nuevo de todo el contexto: filas de tabla que empiezan con fecha y viñetas que llevan una fecha,
 * en cualquier sección. De la más nueva a la más vieja; con la misma fecha, gana la que está más abajo.
 */
export function latestEntries(md: string, count = 4, today = new Date()): Entry[] {
  const limit = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
  const found: (Entry & { i: number })[] = [];
  let section = "";
  let inCode = false;
  let lastLine = -2;
  md.split(/\r?\n/).forEach((line, i) => {
    if (line.startsWith("```")) inCode = !inCode;
    if (inCode) return;
    const h = line.match(/^#{2,4}\s+(.*)$/);
    if (h) {
      section = h[1].replace(/\s*[—(].*$/, "").trim();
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
    let entry: Entry | null = null;
    if (t.startsWith("|")) {
      const [date, decision, who] = t.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      if (date && decision && /^\d{2}\/\d{2}\/\d{4}$/.test(date)) entry = { date, decision, who: who ?? "", section };
    } else if (/^[-*]\s+/.test(t)) {
      const date = t.match(DATE)?.[0];
      if (date) {
        // «(11/12/2026, Francisco)» o «08/12/2026:» al principio.
        // «(11/12/2026, Francisco)» o «(Agustín, 12/12/2026)».
        const who =
          t.match(new RegExp(`${date},\\s*([A-ZÁÉÍÓÚÑ][\\wáéíóúñ]+)`))?.[1] ??
          t.match(new RegExp(`\\(([A-ZÁÉÍÓÚÑ][\\wáéíóúñ]+),\\s*${date}\\)`))?.[1] ??
          "";
        const decision = t
          .replace(new RegExp(IMAGE.source, "g"), "")
          .replace(/^[-*]\s+/, "")
          .replace(new RegExp(`\\s*\\(${date}(,[^)]*)?\\)`), "")
          .replace(new RegExp(`\\s*\\([^()]*,\\s*${date}\\)`), "")
          .replace(new RegExp(`(\\*\\*)?${date}:?\\s*`), "$1");
        entry = { date, decision: decision.trim(), who, section, image: imageIn(t) };
      }
    }
    // Las fechas futuras son plazos, no novedades.
    if (entry && sortKey(entry.date) <= limit) {
      found.push({ ...entry, i });
      lastLine = i;
    }
  });
  return found
    .sort((a, b) => sortKey(b.date).localeCompare(sortKey(a.date)) || b.i - a.i)
    .slice(0, count)
    .map(({ i: _i, ...e }) => e);
}

/** Texto plano sin marcas de markdown, para resúmenes cortos. */
export function plain(md: string): string {
  return md
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/«|»/g, "\"");
}
