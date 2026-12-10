import type { VercelRequest, VercelResponse } from "@vercel/node";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Handler = (req: VercelRequest, res: VercelResponse) => Promise<unknown>;

/** Envuelve un handler: responde JSON y convierte los errores en respuestas con su código. */
export function route(handlers: Partial<Record<string, Handler>>) {
  return async (req: VercelRequest, res: VercelResponse) => {
    const handler = handlers[req.method ?? "GET"];
    if (!handler) {
      res.setHeader("Allow", Object.keys(handlers).join(", "));
      return res.status(405).json({ error: "Método no permitido" });
    }
    try {
      const data = await handler(req, res);
      if (!res.headersSent) res.status(200).json(data ?? { ok: true });
    } catch (err) {
      if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
      console.error(err);
      return res.status(500).json({ error: "Error interno" });
    }
  };
}

export function body(req: VercelRequest): Record<string, unknown> {
  const b = typeof req.body === "string" ? safeJson(req.body) : req.body;
  if (!b || typeof b !== "object" || Array.isArray(b)) throw new HttpError(400, "Se esperaba un objeto JSON");
  return b as Record<string, unknown>;
}

function safeJson(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "JSON inválido");
  }
}

export function str(v: unknown, max: number, field: string): string {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string") throw new HttpError(400, `${field} tiene que ser texto`);
  if (v.length > max) throw new HttpError(400, `${field} es demasiado largo`);
  return v.trim();
}

export function oneOf<T extends string>(v: unknown, allowed: readonly T[], field: string): T {
  if (typeof v !== "string" || !allowed.includes(v as T)) throw new HttpError(400, `${field} no es válido`);
  return v as T;
}

export function intId(v: unknown, field = "id"): number {
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isInteger(n) || n <= 0) throw new HttpError(400, `${field} no es válido`);
  return n;
}
