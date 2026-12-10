import DOMPurify from "dompurify";
import { marked } from "marked";

/** Convierte markdown en HTML seguro (los contextos los edita más de una persona y herramienta). */
export function renderMarkdown(md: string): string {
  const html = marked.parse(md, { async: false, gfm: true }) as string;
  const clean = DOMPurify.sanitize(html);
  // Los enlaces se abren en otra pestaña.
  return clean.replace(/<a href=/g, '<a target="_blank" rel="noopener noreferrer" href=');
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

/** Texto plano sin marcas de markdown, para resúmenes cortos. */
export function plain(md: string): string {
  return md
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/«|»/g, "\"");
}
