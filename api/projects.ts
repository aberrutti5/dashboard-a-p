import { requireMember } from "./_lib/auth.js";
import { query } from "./_lib/db.js";
import { body, HttpError, intId, oneOf, route, str } from "./_lib/http.js";

const STATUS = ["activo", "pausado", "terminado"] as const;
const DRIVE_ID = /^[A-Za-z0-9_-]{10,100}$/;

/** Contexto opcional: nombre de un CONTEXTO-….md de Drive y su carpeta. Vacío o null = sin contexto. */
function context(b: Record<string, unknown>) {
  const file = str(b.context_file_name, 200, "Contexto");
  if (!file) return { file: null, folder: null };
  if (!/^CONTEXTO-.+\.md$/i.test(file)) throw new HttpError(400, "El contexto tiene que ser un archivo CONTEXTO-….md");
  const folder = str(b.drive_folder_id, 100, "Carpeta");
  if (folder && !DRIVE_ID.test(folder)) throw new HttpError(400, "La carpeta no es válida");
  return { file, folder: folder || null };
}

export default route({
  GET: async (req) => {
    await requireMember(req);
    return query(
      `select p.*,
              count(t.id) filter (where t.status <> 'hecha' and t.archived_at is null)::int as open_tasks,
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
    const ctx = context(b);
    const [row] = await query(
      `insert into projects (slug, name, description, color, context_file_name, drive_folder_id)
       values ($1, $2, $3, $4, $5, $6) returning *, 0 as open_tasks, 0 as done_tasks`,
      [`${slug}-${Date.now().toString(36)}`, name, str(b.description, 500, "Descripción"), str(b.color, 20, "Color") || "#173f5f",
       ctx.file, ctx.folder]
    );
    return row;
  },

  PATCH: async (req) => {
    await requireMember(req);
    const b = body(req);
    const id = intId(b.id);
    const color = b.color === undefined ? null : str(b.color, 7, "Color");
    if (color !== null && !/^#[0-9a-f]{6}$/i.test(color)) throw new HttpError(400, "Color inválido");
    const icon = b.icon === undefined ? null : oneOf(b.icon, ["web", "cube", "star", "folder", "heart", "bolt"], "Ícono");
    // Mandar context_file_name cambia el contexto; null o "" lo quita.
    const setContext = b.context_file_name !== undefined;
    const ctx = setContext ? context(b) : { file: null, folder: null };
    const [row] = await query(
      `update projects set
         name        = coalesce($2, name),
         description = coalesce($3, description),
         status      = coalesce($4, status),
         context_file_name = case when $5 then $6 else context_file_name end,
         drive_folder_id   = case when $5 then $7 else drive_folder_id end,
         color = coalesce($8, color), icon = coalesce($9, icon)
       where id = $1 returning *`,
      [id, b.name === undefined ? null : str(b.name, 80, "Nombre") || null,
       b.description === undefined ? null : str(b.description, 500, "Descripción"),
       b.status === undefined ? null : oneOf(b.status, STATUS, "Estado"),
       setContext, ctx.file, ctx.folder, color, icon]
    );
    if (!row) throw new HttpError(404, "Proyecto no encontrado");
    return row;
  },
  DELETE: async (req) => {
    await requireMember(req);
    const id = intId(body(req).id);
    const [row] = await query("delete from projects where id = $1 and slug <> 'dashboard' returning id", [id]);
    if (!row) throw new HttpError(404, "Proyecto no encontrado");
    return row;
  },
});
