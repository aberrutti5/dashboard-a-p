import { requireMember, team } from "./_lib/auth.js";
import { query } from "./_lib/db.js";
import { body, HttpError, intId, oneOf, route, str } from "./_lib/http.js";

const STATUS = ["pendiente", "en_curso", "hecha"] as const;

/** Una tarea puede ser de una persona, de las dos («ambos») o de nadie. */
const BOTH = "ambos";

function assignee(v: unknown): string | null {
  if (v === null || v === "") return null;
  if (v === BOTH) return BOTH;
  if (typeof v !== "string" || !team().some((m) => m.id === v)) throw new HttpError(400, "Persona no válida");
  return v;
}

function priority(v: unknown): number {
  if (v !== 1 && v !== 2 && v !== 3) throw new HttpError(400, "Prioridad no válida");
  return v;
}

function date(v: unknown): string | null {
  if (v === null || v === "") return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new HttpError(400, "Fecha no válida");
  return v;
}

export default route({
  // Filtros opcionales: ?assignee=pancho (incluye las de «ambos»; "none" = sin asignar), ?status=pendiente, ?project_id=1.
  // Sin ?archived=1 no trae las archivadas; con ?archived=1 trae solo esas.
  GET: async (req) => {
    await requireMember(req);
    const where: string[] = [];
    const params: unknown[] = [];
    const add = (sql: string, value: unknown) => {
      params.push(value);
      where.push(sql.replace("?", `$${params.length}`));
    };
    const q = req.query;
    if (q.assignee === "none") where.push("assignee is null");
    else if (q.assignee === BOTH) where.push(`assignee = '${BOTH}'`);
    else if (typeof q.assignee === "string" && q.assignee) add(`(assignee = ? or assignee = '${BOTH}')`, assignee(q.assignee));
    if (typeof q.status === "string" && q.status) add("status = ?", oneOf(q.status, STATUS, "Estado"));
    if (typeof q.project_id === "string" && q.project_id) add("project_id = ?", intId(q.project_id, "Proyecto"));
    const archived = q.archived === "1";
    where.push(archived ? "archived_at is not null" : "archived_at is null");
    return query(
      `select * from tasks where ${where.join(" and ")}
       order by ${archived ? "archived_at desc" : "status = 'hecha', position nulls last, id desc"}`,
      params
    );
  },

  POST: async (req) => {
    const me = await requireMember(req);
    const b = body(req);
    const title = str(b.title, 200, "Título");
    if (!title) throw new HttpError(400, "La tarea necesita un título");
    // Las nuevas van arriba de todo.
    const [row] = await query(
      `insert into tasks (project_id, title, notes, status, assignee, priority, due_date, created_by, position)
       values ($1, $2, $3, $4, $5, $6, $7, $8, (select coalesce(min(position), 0) - 1000 from tasks)) returning *`,
      [
        b.project_id ? intId(b.project_id, "Proyecto") : null,
        title,
        str(b.notes, 4000, "Notas"),
        b.status === undefined ? "pendiente" : oneOf(b.status, STATUS, "Estado"),
        b.assignee === undefined ? null : assignee(b.assignee),
        b.priority === undefined ? 2 : priority(b.priority),
        b.due_date === undefined ? null : date(b.due_date),
        me.id,
      ]
    );
    return row;
  },

  // Solo cambia los campos que vienen en el cuerpo.
  // Varias a la vez, solo para archivar o desarchivar: { ids: [1, 2], archived: true }.
  PATCH: async (req) => {
    await requireMember(req);
    const b = body(req);
    if (Array.isArray(b.ids)) {
      if (typeof b.archived !== "boolean") throw new HttpError(400, "Con ids solo se puede cambiar archived");
      const ids = b.ids.slice(0, 500).map((x) => intId(x));
      return query(
        `update tasks set archived_at = ${b.archived ? "coalesce(archived_at, now())" : "null"}, updated_at = now() where id = any($1::int[]) returning *`,
        [ids]
      );
    }
    const id = intId(b.id);
    const sets: string[] = [];
    const params: unknown[] = [id];
    const set = (column: string, value: unknown) => {
      params.push(value);
      sets.push(`${column} = $${params.length}`);
    };
    if ("title" in b) {
      const title = str(b.title, 200, "Título");
      if (!title) throw new HttpError(400, "La tarea necesita un título");
      set("title", title);
    }
    if ("notes" in b) set("notes", str(b.notes, 4000, "Notas"));
    if ("status" in b) set("status", oneOf(b.status, STATUS, "Estado"));
    if ("assignee" in b) set("assignee", assignee(b.assignee));
    if ("priority" in b) set("priority", priority(b.priority));
    if ("due_date" in b) set("due_date", date(b.due_date));
    if ("project_id" in b) set("project_id", b.project_id ? intId(b.project_id, "Proyecto") : null);
    if ("position" in b) {
      if (typeof b.position !== "number" || !Number.isFinite(b.position)) throw new HttpError(400, "Posición no válida");
      set("position", b.position);
    }
    if (typeof b.archived === "boolean") sets.push(`archived_at = ${b.archived ? "coalesce(archived_at, now())" : "null"}`);
    if (!sets.length) throw new HttpError(400, "No hay nada para cambiar");

    const [row] = await query(`update tasks set ${sets.join(", ")}, updated_at = now() where id = $1 returning *`, params);
    if (!row) throw new HttpError(404, "Tarea no encontrada");
    return row;
  },

  DELETE: async (req) => {
    await requireMember(req);
    const id = intId(req.query.id);
    const rows = await query(`delete from tasks where id = $1 returning id`, [id]);
    if (!rows.length) throw new HttpError(404, "Tarea no encontrada");
    return { ok: true };
  },
});
