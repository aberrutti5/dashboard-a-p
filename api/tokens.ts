import { createApiToken, requireMember } from "./_lib/auth.js";
import { query } from "./_lib/db.js";
import { body, HttpError, intId, route, str } from "./_lib/http.js";

// Claves de API de la persona que llama (se manejan desde Ajustes).
export default route({
  GET: async (req) => {
    const me = await requireMember(req);
    return query(`select id, name, hint, created_at, last_used_at from api_tokens where member = $1 order by id desc`, [me.id]);
  },

  POST: async (req) => {
    const me = await requireMember(req);
    const name = str(body(req).name, 60, "Nombre") || "IA";
    const [{ n }] = await query<{ n: number }>(`select count(*)::int as n from api_tokens where member = $1`, [me.id]);
    if (n >= 10) throw new HttpError(400, "Tenés 10 claves: revocá alguna antes de crear otra");
    return createApiToken(me.id, name);
  },

  // Revocar: solo las propias.
  DELETE: async (req) => {
    const me = await requireMember(req);
    const rows = await query(`delete from api_tokens where id = $1 and member = $2 returning id`, [intId(req.query.id), me.id]);
    if (!rows.length) throw new HttpError(404, "Clave no encontrada");
    return { ok: true };
  },
});
