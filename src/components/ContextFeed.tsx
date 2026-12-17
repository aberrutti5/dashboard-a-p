import { Loading } from "./Loading";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import DriveError from "./DriveError";
import DriveImage from "./DriveImage";
import { useContexts, type ProjectContext } from "../contexts";
import { useAsync, useDrive } from "../drive";
import { latestEntries, plain, type Entry } from "../markdown";
import { ago } from "../format";
import type { Project } from "../types";

/** «Lo último de los contextos» en Inicio: una línea de tiempo animada por proyecto. */
export default function ContextFeed({ projects }: { projects: Project[] | null }) {
  const { data, loading, error } = useContexts();
  const newest = data?.reduce<string | null>((m, c) => (!m || c.modifiedTime > m ? c.modifiedTime : m), null);
  const colorOf = (ctx: ProjectContext) =>
    projects?.find((p) => p.context_file_name === ctx.name || p.slug === ctx.key)?.color ?? "var(--accent)";

  return (
    <section className="feed">
      <div className="feed-head">
        <h2>
          <span className="live-dot" aria-hidden="true" />
          Lo último de los contextos
        </h2>
        {newest && <span className="muted small">Último cambio {ago(newest)}</span>}
      </div>
      {loading && <div className="card"><Loading label="Leyendo Drive…" /></div>}
      {error && <div className="card"><DriveError error={error} /></div>}
      {!loading && !error && !data?.length && <div className="card muted">No hay ningún CONTEXTO-….md en «ideas».</div>}
      <div className="feed-grid">
        {data?.map((c, i) => <ContextCard key={c.key} ctx={c} index={i} color={colorOf(c)} />)}
      </div>
    </section>
  );
}

function ContextCard({ ctx, index, color }: { ctx: ProjectContext; index: number; color: string }) {
  const drive = useDrive();
  // Se traen más de las que se muestran: lo agregado más arriba en el documento puede ser lo más nuevo.
  const state = useAsync(async () => latestEntries(await drive.text(ctx.fileId), 40), [ctx.fileId, drive]);
  const { seen, firstSeen } = useSeen(ctx.key, state.data);
  const shown = useMemo(() => {
    if (!state.data) return null;
    // Mismo día: primero lo que apareció más recién; si apareció a la vez, lo que está más abajo.
    const day = (d: Entry) => d.date.split("/").reverse().join("");
    const sorted = [...state.data].sort(
      (a, b) => day(b).localeCompare(day(a)) || (firstSeen[signature(b)] ?? 0) - (firstSeen[signature(a)] ?? 0)
    );
    return pickVaried(sorted, 5);
  }, [state.data, firstSeen]);

  return (
    <article className="ctx-card" style={{ "--c": color, "--i": index } as CSSProperties}>
      <header className="ctx-band">
        <div>
          <h3>{ctx.label}</h3>
          <p>
            Actualizado {ago(ctx.modifiedTime)}
            {ctx.lastModifiedBy && ` por ${ctx.lastModifiedBy.split(" ")[0]}`}
          </p>
        </div>
        <Link to={`/contexto/${ctx.key}`} className="ctx-open">Leer completo →</Link>
      </header>
      <div className="ctx-body">
        {state.loading && !state.data && <SkeletonList />}
        <DriveError error={state.error} />
        {ctx.duplicates && <p className="alert">Hay más de un {ctx.name} en Drive: se muestra el más reciente.</p>}
        {shown &&
          (shown.length ? (
            <ol className="timeline">
              {shown.map((d, j) => {
                const isNew = seen !== null && !(signature(d) in seen);
                return (
                  <li key={signature(d)} className={isNew ? "is-new" : ""} style={{ "--j": j } as CSSProperties}>
                    <span className="tl-node" aria-hidden="true" />
                    <Link
                      className="tl-link"
                      to={`/contexto/${ctx.key}${d.line != null ? `?linea=${d.line}` : ""}`}
                      title="Abrir esta parte del contexto"
                    >
                    <div className="tl-meta">
                      <span className="tl-when" title={d.date}>{relativeDay(d.date)}</span>
                      {d.who && (
                        <span className="tl-who">
                          <span className="tl-avatar" style={{ "--h": hue(d.who) } as CSSProperties} aria-hidden="true">
                            {d.who.charAt(0)}
                          </span>
                          {d.who}
                        </span>
                      )}
                      {d.section && <span className="tl-section">{plain(d.section)}</span>}
                      {isNew && <span className="tl-new">Nuevo</span>}
                    </div>
                    <p>{plain(d.decision)}</p>
                    </Link>
                    {/* Fuera del link: la imagen ya abre Drive al tocarla. */}
                    {d.image && <DriveImage id={d.image.id} alt={d.image.alt || "Imagen"} className="tl-image" />}
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="muted">No encontré entradas con fecha.</p>
          ))}
      </div>
    </article>
  );
}

function SkeletonList() {
  return (
    <div className="skeleton" aria-label="Cargando">
      {[0, 1, 2].map((i) => <span key={i} />)}
    </div>
  );
}

const signature = (d: Entry) => `${d.date}|${d.decision.slice(0, 80)}`;

/**
 * Las primeras `count`, pero una por sección: si una sección tiene muchos cambios, no tapa lo que se agregó
 * en otras. Si no alcanza, se completa con las que quedaron afuera, sin cambiar el orden.
 */
export function pickVaried(sorted: Entry[], count: number): Entry[] {
  const used = new Set<string>();
  const picked = new Set<Entry>();
  for (const d of sorted) {
    if (picked.size >= count) break;
    if (used.has(d.section)) continue;
    used.add(d.section);
    picked.add(d);
  }
  for (const d of sorted) {
    if (picked.size >= count) break;
    picked.add(d);
  }
  return sorted.filter((d) => picked.has(d));
}

type SeenMap = Record<string, number>;

/**
 * Cuándo apareció cada entrada por primera vez (por proyecto, en este navegador).
 * - `seen`: foto tomada al abrir la página, así lo «Nuevo» no desaparece con la actualización automática.
 *   La primera vez es null: no se marca nada como nuevo.
 * - `firstSeen`: se actualiza en cada lectura; ordena las entradas del mismo día.
 */
function useSeen(key: string, entries: Entry[] | null): { seen: SeenMap | null; firstSeen: SeenMap } {
  const storageKey = `dap.ctxSeen.${key}`;
  const [seen] = useState<SeenMap | null>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SeenMap | string[];
      // Formato anterior (lista de firmas): se toman como vistas desde siempre.
      return Array.isArray(parsed) ? Object.fromEntries(parsed.map((s) => [s, 0])) : parsed;
    } catch {
      return null;
    }
  });
  const stored = useRef<SeenMap>(seen ?? {});
  const firstSeen = useMemo(() => {
    if (!entries?.length) return stored.current;
    const now = Date.now();
    const next = { ...stored.current };
    for (const e of entries) if (!(signature(e) in next)) next[signature(e)] = now;
    stored.current = next;
    return next;
  }, [entries]);
  useEffect(() => {
    if (!entries?.length) return;
    try {
      const kept = Object.entries(firstSeen).sort((a, b) => b[1] - a[1]).slice(0, 300);
      localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(kept)));
    } catch {
      /* sin almacenamiento: no pasa nada */
    }
  }, [entries, firstSeen, storageKey]);
  return { seen, firstSeen };
}

/** «11/12/2026» → «Hoy», «Ayer», «Hace 3 días» o «2 dic.». */
function relativeDay(ddmmyyyy: string): string {
  const [d, m, y] = ddmmyyyy.split("/").map(Number);
  const then = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((today.getTime() - then.getTime()) / 86_400_000);
  if (days <= 0) return "Hoy";
  if (days === 1) return "Ayer";
  if (days < 7) return `Hace ${days} días`;
  return then.toLocaleDateString("es-UY", { day: "numeric", month: "short" });
}

/** Un tono fijo por persona para su avatar. */
function hue(name: string): number {
  const known: Record<string, number> = { agustín: 190, agustin: 190, francisco: 265, pancho: 265, claude: 25, codex: 140 };
  const k = name.trim().toLowerCase().split(" ")[0];
  if (k in known) return known[k];
  let h = 0;
  for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}
