import type { VercelRequest, VercelResponse } from "@vercel/node";
import { requireMember, team } from "./_lib/auth.js";
import { query } from "./_lib/db.js";
import { body, HttpError, intId, oneOf, route, str } from "./_lib/http.js";

const STATUS = ["nuevo", "contactado", "en_conversacion", "ganado", "perdido", "descartado"] as const;

function allowedOrigins() {
  return (process.env.LEADS_ALLOWED_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean);
}

function strList(v: unknown, field: string): string[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 40) throw new HttpError(400, `${field} no es válido`);
  return v.map((item) => str(item, 300, field));
}

const handle = route({
  // Público: lo llama el cotizador cuando alguien llega al presupuesto.
  POST: async (req) => {
    const origin = req.headers.origin;
    if (!origin || !allowedOrigins().includes(origin)) throw new HttpError(403, "Origen no permitido");

    const b = body(req);
    if (b.website) return { ok: true }; // Campo trampa para bots: se ignora sin avisar.

    const answers = b.answers ?? {};
    if (typeof answers !== "object" || Array.isArray(answers) || JSON.stringify(answers).length > 8000) {
      throw new HttpError(400, "Respuestas no válidas");
    }
    const total = b.total_usd;
    if (total !== undefined && total !== null && (typeof total !== "number" || !Number.isFinite(total) || total < 0 || total > 100000)) {
      throw new HttpError(400, "Total no válido");
    }

    await query(
      `insert into leads (business_name, trade, lang, package_name, total_usd, needs_quote, included, pending,
                          answers, visitor_id, fingerprint, source_url)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       on conflict (visitor_id, fingerprint) do nothing`,
      [
        str(b.business_name, 120, "Nombre"),
        str(b.trade, 60, "Rubro"),
        b.lang === "en" ? "en" : "es",
        str(b.package_name, 80, "Paquete"),
        total ?? null,
        b.needs_quote === true,
        JSON.stringify(strList(b.included, "Incluido")),
        JSON.stringify(strList(b.pending, "Pendiente")),
        JSON.stringify(answers),
        str(b.visitor_id, 64, "Visitante") || null,
        str(b.fingerprint, 128, "Huella") || null,
        str(b.source_url, 300, "URL"),
      ]
    );
    return { ok: true };
  },

  GET: async (req) => {
    await requireMember(req);
    return query(
      `select l.*,
              (select count(*)::int from leads o where o.visitor_id = l.visitor_id and l.visitor_id is not null) as visits
         from leads l order by created_at desc limit 500`
    );
  },

  PATCH: async (req) => {
    await requireMember(req);
    const b = body(req);
    const id = intId(b.id);
    let assignee: string | null | undefined;
    if ("assignee" in b) {
      assignee = b.assignee === null || b.assignee === "" ? null : String(b.assignee);
      if (assignee && !team().some((m) => m.id === assignee)) throw new HttpError(400, "Persona no válida");
    }
    const [row] = await query(
      `update leads set
         status     = coalesce($2, status),
         notes      = coalesce($3, notes),
         assignee   = case when $4 then $5 else assignee end,
         updated_at = now()
       where id = $1 returning *`,
      [id,
       b.status === undefined ? null : oneOf(b.status, STATUS, "Estado"),
       b.notes === undefined ? null : str(b.notes, 4000, "Notas"),
       assignee !== undefined, assignee ?? null]
    );
    if (!row) throw new HttpError(404, "Respuesta no encontrada");
    return row;
  },
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const origin = req.headers.origin;
  if (origin && allowedOrigins().includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
  if (req.method === "OPTIONS") return res.status(204).end();
  return handle(req, res);
}
