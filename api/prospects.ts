import type { VercelRequest } from "@vercel/node";
import { bearer, requireMember, team } from "./_lib/auth.js";
import { query } from "./_lib/db.js";
import { body, HttpError, intId, oneOf, route, str } from "./_lib/http.js";
import { fromAddress, fromMapsUrl, type Found } from "./_lib/geo.js";
import { findPlace, placeDetails } from "./_lib/places.js";

const STATUS = ["por_contactar", "contactado", "respondio", "interesado", "cliente", "descartado"] as const;
const CHANNEL = ["", "whatsapp", "email", "instagram", "en_persona"] as const;
const WEB = ["", "sin_web", "web_rota", "solo_redes", "link_whatsapp", "web_floja", "tiene_web"] as const;
// Cómo llegó el prospecto. "ia": lo cargó una IA o un script con una clave de API (Claude en Chrome, Claude Code, Codex…).
const SOURCES = ["manual", "ia", "places_api", "importado", "cotizador", "otro"] as const;
const KINDS = ["primero", "seguimiento", "cotizador"] as const;
const TEMPLATES_KEY = "prospect_templates";
const CHECKLIST_KEY = "prospect_checklist";
const OFFERS_KEY = "prospect_offers";
/** Qué se le puede ofrecer a un negocio. La lista es compartida y se le pueden agregar opciones desde el dashboard. */
const DEFAULT_OFFERS = ["Página web", "Herramienta para organizarse", "Automatización", "Chatbot de WhatsApp"];
const bocetoUrl = (v: unknown) => {
  const s = str(v, 500, "Link del boceto");
  if (s && !/^https:\/\/\S+$/.test(s)) throw new HttpError(400, "El link del boceto tiene que empezar con https://");
  return s;
};
/** Suma un link a las opciones de boceto (bocetos). Si la lista estaba vacía, primero guarda el boceto elegido que ya tenía. */
const addBocetoSql = (n: number) =>
  `bocetos = case when $${n}::text = '' or bocetos ? $${n}::text then bocetos
     when jsonb_array_length(bocetos) = 0 and boceto_url <> '' and boceto_url <> $${n}::text then jsonb_build_array(boceto_url, $${n}::text)
     else bocetos || jsonb_build_array($${n}::text) end`;
const offerList = (v: unknown, max: number) => {
  if (!Array.isArray(v) || v.length > max) throw new HttpError(400, "Lista de ofertas no válida");
  return [...new Set(v.map((x) => str(x, 60, "Oferta")).filter(Boolean))];
};
// Fecha de hoy en Uruguay (el servidor corre en UTC).
const TODAY = `(now() at time zone 'America/Montevideo')::date`;

type Template = { id: string; label: string; kind: (typeof KINDS)[number]; lang: "es" | "en"; text: string };

/** Plantillas iniciales. Se usan hasta que alguien las edita desde el dashboard. */
const DEFAULT_TEMPLATES: Template[] = [
  {
    id: "primero-es", label: "Primer mensaje", kind: "primero", lang: "es",
    text: "Hola, ¿qué tal? Soy {firma}, hago páginas web para comercios de Montevideo. {angulo} Les armé un boceto de cómo podría verse la suya, con sus fotos y reseñas: {boceto} ¿Qué te parece? Si no te interesa, decime y no te escribo más.",
  },
  {
    id: "seguimiento-es", label: "Seguimiento", kind: "seguimiento", lang: "es",
    text: "Hola de nuevo, te escribo una sola vez más por si se te pasó el mensaje. Si te interesa ver el precio de una página para {negocio}, te paso el formulario. Si no, no te molesto más. ¡Gracias!",
  },
  {
    id: "cotizador-es", label: "Mandar el cotizador", kind: "cotizador", lang: "es",
    text: "¡Genial! Acá está el formulario: {link} Son unas pocas preguntas y al final ves el precio, sin dejar tus datos. Cualquier duda me escribís por acá.",
  },
  {
    id: "primero-en", label: "First message", kind: "primero", lang: "en",
    text: "Hi! I'm {firma}, I build websites for local businesses. {angulo} I made you a quick mockup of how yours could look: {boceto} What do you think? If you're not interested, just tell me and I won't write again.",
  },
  {
    id: "seguimiento-en", label: "Follow-up", kind: "seguimiento", lang: "en",
    text: "Hi again, just one more message in case you missed mine. If you'd like to see the price of a website for {negocio}, I'll send you the form. If not, I won't bother you again. Thanks!",
  },
  {
    id: "cotizador-en", label: "Send the quote form", kind: "cotizador", lang: "en",
    text: "Great! Here's the form: {link} It's a few questions and you'll see the price at the end, no contact details needed. Any questions, just write me here.",
  },
];

function assignee(v: unknown): string | null {
  if (v === null || v === "" || v === undefined) return null;
  if (typeof v !== "string" || !team().some((m) => m.id === v)) throw new HttpError(400, "Persona no válida");
  return v;
}

function date(v: unknown): string | null {
  if (v === null || v === "" || v === undefined) return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new HttpError(400, "Fecha no válida");
  return v;
}

function num(v: unknown, field: string, min: number, max: number, int = false): number | null {
  if (v === null || v === "" || v === undefined) return null;
  const n = typeof v === "string" ? Number(v.replace(",", ".")) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n < min || n > max || (int && !Number.isInteger(n))) {
    throw new HttpError(400, `${field} no es válido`);
  }
  return n;
}

const strList = (v: unknown, field: string, maxItems: number, maxLen: number) => {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new HttpError(400, `${field} tiene que ser una lista`);
  return v.slice(0, maxItems).map((x) => str(x, maxLen, field)).filter(Boolean);
};

/**
 * Datos ampliados del negocio, para personalizar el mensaje y el boceto:
 * photos (links), services, hours (líneas de horario), reviews ({author, rating, text, when}), description, summary (resumen propio).
 */
function details(v: unknown): Record<string, unknown> {
  if (v === null || v === undefined) return {};
  if (typeof v !== "object" || Array.isArray(v)) throw new HttpError(400, "details tiene que ser un objeto");
  const d = v as Record<string, unknown>;
  const photos = strList(d.photos, "Fotos", 12, 2000).filter((u) => /^https:\/\//.test(u));
  const reviews = Array.isArray(d.reviews)
    ? d.reviews.slice(0, 8).map((r) => {
        const o = (r ?? {}) as Record<string, unknown>;
        return {
          author: str(o.author, 80, "Autor"),
          rating: num(o.rating, "Nota de la reseña", 0, 5),
          text: str(o.text, 800, "Reseña"),
          when: str(o.when, 60, "Fecha de la reseña"),
        };
      }).filter((r) => r.text)
    : [];
  return {
    photos,
    services: strList(d.services, "Servicios", 12, 80),
    hours: strList(d.hours, "Horarios", 8, 120),
    reviews,
    description: str(d.description, 600, "Descripción"),
    summary: str(d.summary, 1000, "Resumen"),
    type: str(d.type, 80, "Tipo"),
    script: str(d.script, 15000, "Guion"),
    location: latLng(d.location),
    ...(d.ready_by_hand === true ? { ready_by_hand: true } : {}),
    ...(d.conocenos === true ? { conocenos: true } : {}),
    ...cierrePrice(d),
  };
}

/** Precio final del cierre del boceto: un número entero y la moneda (USD por defecto). Vacío = sin precio. */
function cierrePrice(d: Record<string, unknown>) {
  const precio = num(d.precio, "Precio del cierre", 1, 9_999_999, true);
  return precio === null ? {} : { precio, moneda: d.moneda === "UYU" ? "UYU" : "USD" };
}

/** Coordenadas guardadas del negocio (las completa la ruta de la fase 2). */
// "for" son los datos con que se ubicó (link de Maps, dirección y zona): si cambian, se vuelve a ubicar.
const BY = ["maps", "direccion", "zona", "mano"] as const;
function latLng(v: unknown): (Found & { for: string }) | undefined {
  const o = (v ?? {}) as Record<string, unknown>;
  const lat = Number(o.lat), lng = Number(o.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    ? { lat, lng, by: BY.includes(o.by as Found["by"]) ? (o.by as Found["by"]) : "direccion", for: str(o.for, 1000, "Ubicación") }
    : undefined;
}
type Where = { maps_url: string; address: string; zone: string };
const whereKey = (p: Where) => [p.maps_url, p.address, p.zone].join(" | ");

/** Cuántos se buscan en OpenStreetMap por pedido (va de a uno por segundo); el resto, en el próximo. */
const MAX_LOOKUPS = 6;

/**
 * Coordenadas de varios prospectos, para la ruta de la fase 2, sin Google: las guardadas en details.location,
 * o las del link de Maps, o la dirección en OpenStreetMap. Las que encuentra las guarda.
 */
async function locate(ids: number[]) {
  const rows = await query<Where & { id: number; details: Record<string, unknown> }>(
    `select id, maps_url, address, zone, details from prospects where id = any($1::int[])`,
    [ids]
  );
  let lookups = 0;
  let lastError: unknown = null;
  const out: { id: number; location: Found | null; later?: boolean }[] = [];
  // De a uno: OpenStreetMap no acepta más de un pedido por segundo.
  for (const p of rows) {
    const key = whereKey(p);
    const saved = latLng(p.details?.location);
    if (saved && saved.for === key) {
      out.push({ id: p.id, location: { lat: saved.lat, lng: saved.lng, by: saved.by } });
      continue;
    }
    try {
      let found: Found | null = null;
      const fromUrl = await fromMapsUrl(p.maps_url);
      if (fromUrl) found = { ...fromUrl, by: "maps" };
      else if (p.address || p.zone) {
        if (lookups >= MAX_LOOKUPS) {
          out.push({ id: p.id, location: null, later: true });
          continue;
        }
        lookups++;
        found = await fromAddress(p.address, p.zone);
      }
      if (found) await saveLocation(p.id, found, key);
      out.push({ id: p.id, location: found });
    } catch (e) {
      lastError = e;
      out.push({ id: p.id, location: null });
    }
  }
  if (lastError && out.every((x) => !x.location)) throw lastError;
  return out;
}

async function saveLocation(id: number, at: Found, key: string) {
  await query(`update prospects set details = details || jsonb_build_object('location', $2::jsonb) where id = $1`, [
    id,
    JSON.stringify({ lat: at.lat, lng: at.lng, by: at.by, for: key }),
  ]);
}

/** Ubicación marcada a mano en el mapa de la ruta. */
async function placeByHand(id: number, lat: unknown, lng: unknown) {
  const at = latLng({ lat, lng });
  if (!at) throw new HttpError(400, "Coordenadas no válidas");
  const [p] = await query<Where>(`select maps_url, address, zone from prospects where id = $1`, [id]);
  if (!p) throw new HttpError(404, "Prospecto no encontrado");
  await saveLocation(id, { lat: at.lat, lng: at.lng, by: "mano" }, whereKey(p));
  return { id, location: { lat: at.lat, lng: at.lng, by: "mano" } };
}

/** Campos editables: columna → cómo se valida. */
const FIELDS: Record<string, (v: unknown) => unknown> = {
  name: (v) => {
    const s = str(v, 160, "Nombre");
    if (!s) throw new HttpError(400, "El prospecto necesita un nombre");
    return s;
  },
  category: (v) => str(v, 80, "Rubro"),
  zone: (v) => str(v, 80, "Zona"),
  phone: (v) => str(v, 40, "Teléfono"),
  instagram: (v) => str(v, 80, "Instagram").replace(/^@/, ""),
  email: (v) => str(v, 160, "Email"),
  channel: (v) => oneOf(v ?? "", CHANNEL, "Canal"),
  angle: (v) => str(v, 600, "Ángulo"),
  message: (v) => str(v, 2000, "Mensaje"),
  status: (v) => oneOf(v, STATUS, "Estado"),
  assignee,
  next_followup: date,
  notes: (v) => str(v, 4000, "Notas"),
  rating: (v) => num(v, "Calificación", 0, 5),
  reviews: (v) => num(v, "Reseñas", 0, 1_000_000, true),
  address: (v) => str(v, 200, "Dirección"),
  maps_url: (v) => str(v, 500, "Link de Maps"),
  website: (v) => str(v, 300, "Web"),
  web_status: (v) => oneOf(v ?? "", WEB, "Estado de la web"),
  lang: (v) => (v === "en" ? "en" : "es"),
  project_id: (v) => (v ? intId(v, "Proyecto") : null),
  source: (v) => oneOf(v, SOURCES, "Origen"),
  details: (v) => JSON.stringify(details(v)),
  offers: (v) => JSON.stringify(offerList(v, 12)),
  // Todas las opciones de boceto (links https). Para sumar una sin elegirla: add_boceto.
  bocetos: (v) => {
    if (!Array.isArray(v) || v.length > 10) throw new HttpError(400, "Opciones de boceto no válidas");
    return JSON.stringify([...new Set(v.map(bocetoUrl).filter(Boolean))]);
  },
  // Última revisión del boceto (markdown del revision.md que deja /revisar). Vacío = sin revisar.
  review: (v) => str(v, 30000, "Revisión"),
  place_id: (v) => str(v, 300, "Id de Google"),
  source_detail: (v) => str(v, 200, "Detalle del origen"),
  // Boceto propio (fase 2): link a la página hecha a mano para este negocio. Vacío = fase 1.
  boceto_url: (v) => {
    const s = str(v, 500, "Link del boceto");
    if (s && !/^https:\/\/\S+$/.test(s)) throw new HttpError(400, "El link del boceto tiene que empezar con https://");
    return s;
  },
};

/** Origen por defecto: con clave de API es una IA o un script; desde el navegador, manual. */
const defaultSource = (req: VercelRequest) => (bearer(req)?.startsWith("dap_") ? "ia" : "manual");

async function insert(raw: Record<string, unknown>, defaults: { source: string; source_detail: string; created_by: string }) {
  const item: Record<string, unknown> = { source: defaults.source, ...(defaults.source_detail ? { source_detail: defaults.source_detail } : {}), ...raw };
  const cols: string[] = ["created_by"];
  const values: unknown[] = [defaults.created_by];
  for (const [col, check] of Object.entries(FIELDS)) {
    if (col in item) {
      cols.push(col);
      values.push(check(item[col]));
    }
  }
  if (!cols.includes("name")) throw new HttpError(400, "El prospecto necesita un nombre");
  if (cols.includes("boceto_url") && values[cols.indexOf("boceto_url")]) {
    cols.push("boceto_at");
    values.push(new Date().toISOString());
  }
  // Evita cargar dos veces el mismo negocio: mismo link de Maps, mismo teléfono, o mismo nombre y zona.
  const val = (c: string) => (cols.includes(c) ? String(values[cols.indexOf(c)] ?? "") : "");
  const phoneDigits = val("phone").replace(/\D/g, "");
  const [dup] = await query(
    `select id from prospects
      where (lower(name) = lower($1::text) and lower(zone) = lower($2::text))
         or ($3::text <> '' and maps_url = $3::text)
         or (length($4::text) >= 7 and regexp_replace(phone, '\\D', '', 'g') = $4::text)
      limit 1`,
    [val("name"), val("zone"), val("maps_url"), phoneDigits]
  );
  if (dup) return null;
  const [row] = await query(
    `insert into prospects (${cols.join(", ")}) values (${cols.map((_, i) => `$${i + 1}`).join(", ")}) returning *`,
    values
  );
  return row;
}

function templates(v: unknown): Template[] {
  if (!Array.isArray(v) || v.length > 40) throw new HttpError(400, "Plantillas no válidas");
  return v.map((t, i) => {
    if (!t || typeof t !== "object") throw new HttpError(400, "Plantilla no válida");
    const o = t as Record<string, unknown>;
    const text = str(o.text, 2000, "Texto");
    if (!text) throw new HttpError(400, "Una plantilla está vacía");
    return {
      id: str(o.id, 60, "Id") || `t${i}`,
      label: str(o.label, 80, "Nombre") || "Plantilla",
      kind: oneOf(o.kind, KINDS, "Tipo"),
      lang: o.lang === "en" ? "en" : "es",
      text,
    };
  });
}

export default route({
  // ?templates=1 → plantillas de mensaje. Sin parámetros → todos los prospectos.
  GET: async (req) => {
    await requireMember(req);
    if (typeof req.query.locate === "string") {
      const ids = [...new Set(req.query.locate.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 60);
      return ids.length ? locate(ids) : [];
    }
    if (req.query.checklist) {
      const [row] = await query<{ value: Record<string, boolean> }>(`select value from settings where key = $1`, [CHECKLIST_KEY]);
      return row?.value ?? {};
    }
    if (req.query.offers) {
      const [row] = await query<{ value: string[] }>(`select value from settings where key = $1`, [OFFERS_KEY]);
      return row?.value ?? DEFAULT_OFFERS;
    }
    if (req.query.templates) {
      const [row] = await query<{ value: Template[] }>(`select value from settings where key = $1`, [TEMPLATES_KEY]);
      return row?.value ?? DEFAULT_TEMPLATES;
    }
    const where: string[] = [];
    const params: unknown[] = [];
    if (typeof req.query.status === "string" && req.query.status) {
      params.push(oneOf(req.query.status, STATUS, "Estado"));
      where.push(`status = $${params.length}`);
    }
    if (req.query.due === "1") where.push(`next_followup <= ${TODAY} and status not in ('cliente', 'descartado')`);
    return query(
      `select * from prospects ${where.length ? `where ${where.join(" and ")}` : ""} order by updated_at desc limit 2000`,
      params
    );
  },

  // Uno (objeto) o varios ({ items: [...] }). Los repetidos (mismo nombre y zona) se saltean.
  // source_detail en el cuerpo (afuera de items) vale para todos, ej. "Claude en Chrome · peluquerías en Pocitos".
  POST: async (req) => {
    const me = await requireMember(req);
    const b = body(req);
    const defaults = {
      source: b.source === undefined ? defaultSource(req) : oneOf(b.source, SOURCES, "Origen"),
      source_detail: str(b.source_detail, 200, "Detalle del origen"),
      created_by: me.id,
    };
    if (Array.isArray(b.items)) {
      if (b.items.length > 200) throw new HttpError(400, "Máximo 200 por vez");
      const created = [];
      let skipped = 0;
      for (const item of b.items) {
        if (!item || typeof item !== "object") throw new HttpError(400, "Prospecto no válido");
        const row = await insert(item as Record<string, unknown>, defaults);
        if (row) created.push(row);
        else skipped++;
      }
      return { created, skipped };
    }
    const { source: _s, source_detail: _d, ...single } = b;
    const row = await insert(single, defaults);
    if (!row) throw new HttpError(409, "Ya hay un prospecto con ese nombre en esa zona");
    return row;
  },

  // Cambia solo los campos que vienen. action: "contactado" (primer mensaje enviado) o "seguimiento" (seguimiento enviado).
  PATCH: async (req) => {
    await requireMember(req);
    const b = body(req);
    const id = intId(b.id);
    const sets: string[] = [];
    const params: unknown[] = [id];
    for (const [col, check] of Object.entries(FIELDS)) {
      // Con una acción, el estado y la fecha los decide la acción.
      if (b.action !== undefined && (col === "status" || col === "next_followup")) continue;
      if (col in b) {
        params.push(check(b[col]));
        sets.push(`${col} = $${params.length}`);
        if (col === "review") sets.push(`review_at = case when $${params.length} = '' then null else now() end`);
        // Fecha en que pasó a fase 2 (se mantiene si solo cambia el link; se borra si se quita).
        if (col === "boceto_url") {
          sets.push(`boceto_at = case when $${params.length} = '' then null else coalesce(boceto_at, now()) end`);
          if (!("review" in b)) {
            const url = "$" + params.length + "::text";
            sets.push(
              "variant_reviews = case when boceto_url <> '' and boceto_url <> "+url+" then variant_reviews || jsonb_build_object(boceto_url,jsonb_build_object('text',review,'at',review_at)) else variant_reviews end",
              "review = case when boceto_url = "+url+" then review else coalesce(variant_reviews -> ("+url+") ->> 'text','') end",
              "review_at = case when boceto_url = "+url+" then review_at else (variant_reviews -> ("+url+") ->> 'at')::timestamptz end"
            );
          }
          // El elegido también queda entre las opciones (salvo que en el mismo pedido venga la lista entera).
          if (!("bocetos" in b)) sets.push(addBocetoSql(params.length));
        }
      }
    }
    // Otra opción de boceto, sin cambiar la elegida (si no había ninguna elegida, queda esa).
    if (b.add_boceto !== undefined && !("bocetos" in b) && !("boceto_url" in b)) {
      const link = bocetoUrl(b.add_boceto);
      if (!link) throw new HttpError(400, "Falta el link del boceto");
      params.push(link);
      const n = params.length;
      sets.push(addBocetoSql(n), `boceto_url = case when boceto_url = '' then $${n}::text else boceto_url end`, `boceto_at = coalesce(boceto_at, now())`);
    }
    // Check «Mensaje listo» de la entrega: true lo marca, false lo desmarca.
    if (typeof b.message_ready === "boolean") sets.push(`message_ready_at = ${b.message_ready ? "coalesce(message_ready_at, now())" : "null"}`);
    if (b.action === "google") return completeFromGoogle(id);
    if (b.action === "ubicar") return placeByHand(id, b.lat, b.lng);
    if (b.action === "contactado") {
      sets.push(`status = 'contactado'`, `contacted_at = now()`, `next_followup = ${TODAY} + 3`);
    } else if (b.action === "seguimiento") {
      sets.push(`followed_up_at = now()`, `next_followup = ${TODAY} + 4`);
    } else if (b.action !== undefined) {
      throw new HttpError(400, "Acción no válida");
    }
    if (!sets.length) throw new HttpError(400, "No hay nada para cambiar");
    const [row] = await query(`update prospects set ${sets.join(", ")}, updated_at = now() where id = $1 returning *`, params);
    if (!row) throw new HttpError(404, "Prospecto no encontrado");
    return row;
  },

  // Reemplaza las plantillas de mensaje ({ templates: [...] }) o la lista «Antes de contactar» ({ checklist: { id: true } }).
  PUT: async (req) => {
    const me = await requireMember(req);
    const b = body(req);
    if (b.checklist !== undefined) {
      const c = b.checklist;
      if (!c || typeof c !== "object" || Array.isArray(c) || Object.keys(c).length > 30) throw new HttpError(400, "Lista no válida");
      const value = Object.fromEntries(Object.entries(c).map(([k, v]) => [str(k, 40, "Punto"), v === true]));
      await query(
        `insert into settings (key, value, updated_by) values ($1, $2, $3)
         on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`,
        [CHECKLIST_KEY, JSON.stringify(value), me.id]
      );
      return value;
    }
    if (b.offers !== undefined) {
      const value = offerList(b.offers, 40);
      await query(
        `insert into settings (key, value, updated_by) values ($1, $2, $3)
         on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`,
        [OFFERS_KEY, JSON.stringify(value), me.id]
      );
      return value;
    }
    const list = templates(b.templates);
    await query(
      `insert into settings (key, value, updated_by) values ($1, $2, $3)
       on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`,
      [TEMPLATES_KEY, JSON.stringify(list), me.id]
    );
    return list;
  },

  DELETE: async (req) => {
    await requireMember(req);
    const id = intId(req.query.id);
    const rows = await query(`delete from prospects where id = $1 returning id`, [id]);
    if (!rows.length) throw new HttpError(404, "Prospecto no encontrado");
    return { ok: true };
  },
});

/**
 * Completa un prospecto con los datos de Google Places. No pisa lo que se escribió a mano
 * (teléfono, dirección, web), salvo que esté vacío. Nota, reseñas, fotos, horarios y link de Maps se actualizan siempre.
 */
async function completeFromGoogle(id: number) {
  const [p] = await query<Record<string, unknown>>(`select * from prospects where id = $1`, [id]);
  if (!p) throw new HttpError(404, "Prospecto no encontrado");
  const placeId = (p.place_id as string) || (await findPlace([p.name, p.address || p.zone, "Uruguay"].filter(Boolean).join(", ")));
  if (!placeId) throw new HttpError(404, "Google no encontró ese negocio. Revisá el nombre y la zona, o cargá el link de Maps a mano.");
  const g = await placeDetails(placeId);
  const old = (p.details ?? {}) as Record<string, unknown>;
  const merged = details({
    ...old,
    photos: g.photos.length ? g.photos : old.photos,
    hours: g.hours.length ? g.hours : old.hours,
    reviews: g.review_list.length ? g.review_list : old.reviews,
    description: g.description || old.description,
    type: g.type || old.type,
  });
  const webStatus = (p.web_status as string) || (g.website ? "" : "sin_web");
  const note = g.closed ? `Google lo marca como cerrado definitivamente (${new Date().toLocaleDateString("es-UY")}).` : "";
  const [row] = await query(
    `update prospects set
       place_id = $2, rating = $3, reviews = $4, maps_url = $5,
       address = case when address = '' then $6 else address end,
       phone = case when phone = '' then $7 else phone end,
       website = case when website = '' then $8 else website end,
       web_status = $9, details = $10,
       notes = case when $11::text = '' or position($11::text in notes) > 0 then notes else trim(both from $11::text || E'\n' || notes) end,
       updated_at = now()
     where id = $1 returning *`,
    [id, g.place_id, g.rating, g.reviews, g.maps_url, g.address, g.phone, g.website, webStatus, JSON.stringify(merged), note]
  );
  return row;
}
