import { requireMember } from "./_lib/auth.js";
import { query } from "./_lib/db.js";
import { body, HttpError, intId, oneOf, route, str } from "./_lib/http.js";

const STATUS = ["activo", "pausado", "terminado"] as const;

export default route({
  GET: async (req) => {
    await requireMember(req);
    return query(
      `select p.*,
              count(t.id) filter (where t.status <> 'hecha')::int as open_tasks,
              count(t.id) filter (where t.status = 'hecha')::int  as done_tasks
         from projects p left join tasks t on t.project_id = p.id
        group by p.id
        order by p.status = 'activo' desc, p.id`
    );
  },

  POST: async (req) => {
    await requireMember(req);
    const b = body(req);
    const name = str(b.name, 80, "Nombre");
    if (!name) throw new HttpError(400, "El proyecto necesita un nombre");
    const slug = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const [row] = await query(
      `insert into projects (slug, name, description, color) values ($1, $2, $3, $4) returning *`,
      [`${slug}-${Date.now().toString(36)}`, name, str(b.description, 500, "Descripción"), str(b.color, 20, "Color") || "#173f5f"]
    );
    return row;
  },

  PATCH: async (req) => {
    await requireMember(req);
    const b = body(req);
    const id = intId(b.id);
    const [row] = await query(
      `update projects set
         name        = coalesce($2, name),
         description = coalesce($3, description),
         status      = coalesce($4, status)
       where id = $1 returning *`,
      [id, b.name === undefined ? null : str(b.name, 80, "Nombre") || null,
       b.description === undefined ? null : str(b.description, 500, "Descripción"),
       b.status === undefined ? null : oneOf(b.status, STATUS, "Estado")]
    );
    if (!row) throw new HttpError(404, "Proyecto no encontrado");
    return row;
  },
});
