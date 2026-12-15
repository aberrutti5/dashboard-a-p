import { requireMember, team } from "./_lib/auth.js";
import { query } from "./_lib/db.js";
import { body, HttpError, intId, oneOf, route, str } from "./_lib/http.js";

const STATUS = ["activo", "cumplido", "no_cumplido"] as const;
const METRICS = ["", "contactados"] as const;
const BOTH = "ambos";

function assignee(v: unknown): string | null {
  if (v === null || v === "") return null;
  if (v === BOTH) return BOTH;
  if (typeof v !== "string" || !team().some((m) => m.id === v)) throw new HttpError(400, "Persona no válida");
  return v;
}

function date(v: unknown, field: string): string | null {
  if (v === null || v === "") return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new HttpError(400, `${field}: fecha no válida`);
  return v;
}

function count(v: unknown, field: string, nullable: boolean): number | null {
  if (nullable && (v === null || v === "")) return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < (nullable ? 1 : 0) || n > 100000) throw new HttpError(400, `${field} no válido`);
  return n;
}

/**
 * Cada objetivo con `current`, el avance de verdad. Si se mide solo («contactados»), cuenta los prospectos
 * marcados como contactados desde start_date hasta due_date (inclusive, hora de Uruguay); si no, es `progress`.
 */
const SELECT = `
  select g.*, case when g.metric = 'contactados' then (
    select count(*)::int from prospects p
    where p.contacted_at is not null
      and (p.contacted_at at time zone 'America/Montevideo')::date between g.start_date and coalesce(g.due_date, '9999-12-31')
  ) else g.progress end as current
  from goals g`;

async function one(id: number) {
  const [row] = await query(`${SELECT} where g.id = $1`, [id]);
  if (!row) throw new HttpError(404, "Objetivo no encontrado");
  return row;
}

export default route({
  // Primero los activos (los que vencen antes, arriba), después los cerrados. ?status=activo filtra.
  GET: async (req) => {
    await requireMember(req);
    const status = typeof req.query.status === "string" && req.query.status ? oneOf(req.query.status, STATUS, "Estado") : null;
    return query(
      `${SELECT} ${status ? "where g.status = $1" : ""}
       order by g.status <> 'activo', g.due_date nulls last, g.id desc`,
      status ? [status] : []
    );
  },

  POST: async (req) => {
    const me = await requireMember(req);
    const b = body(req);
    const title = str(b.title, 200, "Título");
    if (!title) throw new HttpError(400, "El objetivo necesita un título");
    const [row] = await query<{ id: number }>(
      `insert into goals (project_id, title, notes, target, progress, metric, start_date, due_date, assignee, created_by)
       values ($1, $2, $3, $4, $5, $6, coalesce($7::date, (now() at time zone 'America/Montevideo')::date), $8, $9, $10) returning id`,
      [
        b.project_id ? intId(b.project_id, "Proyecto") : null,
        title,
        str(b.notes, 4000, "Notas"),
        b.target === undefined ? null : count(b.target, "Meta", true),
        b.progress === undefined ? 0 : count(b.progress, "Avance", false),
        b.metric === undefined ? "" : oneOf(b.metric, METRICS, "Medición"),
        b.start_date === undefined ? null : date(b.start_date, "Desde"),
        b.due_date === undefined ? null : date(b.due_date, "Fecha límite"),
        b.assignee === undefined ? null : assignee(b.assignee),
        me.id,
      ]
    );
    return one(row.id);
  },

  // Solo cambia los campos que vienen en el cuerpo. `add: 1` o `add: -1` suma o resta al avance manual.
  PATCH: async (req) => {
    await requireMember(req);
    const b = body(req);
    const id = intId(b.id);
    const sets: string[] = [];
    const params: unknown[] = [id];
    const set = (column: string, value: unknown) => {
      params.push(value);
      sets.push(`${column} = $${params.length}`);
    };
    if ("title" in b) {
      const title = str(b.title, 200, "Título");
      if (!title) throw new HttpError(400, "El objetivo necesita un título");
      set("title", title);
    }
    if ("notes" in b) set("notes", str(b.notes, 4000, "Notas"));
    if ("target" in b) set("target", count(b.target, "Meta", true));
    if ("progress" in b) set("progress", count(b.progress, "Avance", false));
    if ("add" in b) {
      if (b.add !== 1 && b.add !== -1) throw new HttpError(400, "add tiene que ser 1 o -1");
      params.push(b.add);
      sets.push(`progress = greatest(0, progress + $${params.length})`);
    }
    if ("metric" in b) set("metric", oneOf(b.metric, METRICS, "Medición"));
    if ("start_date" in b) {
      const d = date(b.start_date, "Desde");
      if (!d) throw new HttpError(400, "El objetivo necesita una fecha de inicio");
      set("start_date", d);
    }
    if ("due_date" in b) set("due_date", date(b.due_date, "Fecha límite"));
    if ("assignee" in b) set("assignee", assignee(b.assignee));
    if ("status" in b) set("status", oneOf(b.status, STATUS, "Estado"));
    if ("project_id" in b) set("project_id", b.project_id ? intId(b.project_id, "Proyecto") : null);
    if (!sets.length) throw new HttpError(400, "No hay nada para cambiar");

    const rows = await query(`update goals set ${sets.join(", ")}, updated_at = now() where id = $1 returning id`, params);
    if (!rows.length) throw new HttpError(404, "Objetivo no encontrado");
    return one(id);
  },

  DELETE: async (req) => {
    await requireMember(req);
    const id = intId(req.query.id);
    const rows = await query(`delete from goals where id = $1 returning id`, [id]);
    if (!rows.length) throw new HttpError(404, "Objetivo no encontrado");
    return { ok: true };
  },
});
