import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { VercelRequest } from "@vercel/node";
import { query } from "./db.js";
import { HttpError } from "./http.js";

export type Member = { id: string; email: string };

/** Lee TEAM ("agustin=a@x.com,pancho=b@y.com") y devuelve la lista de personas habilitadas. */
export function team(): Member[] {
  return (process.env.TEAM ?? "")
    .split(",")
    .map((pair) => pair.trim().split("="))
    .filter(([id]) => id)
    .map(([id, email]) => ({ id: id.trim(), email: (email ?? "").trim().toLowerCase() }));
}

// ---------- Login con contraseña (una por persona) ----------

const SESSION_PREFIX = "s_";
const SESSION_DAYS = 30;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Contraseña inicial de quien todavía no la cambió (DASHBOARD_PASSWORD en Vercel, o 0000). */
const initialPassword = () => process.env.DASHBOARD_PASSWORD || "0000";

const sameText = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}

function matchesHash(password: string, stored: string): boolean {
  const [salt, expected] = stored.split(":");
  if (!salt || !expected) return false;
  return timingSafeEqual(scryptSync(password, salt, 32), Buffer.from(expected, "hex"));
}

/** ¿La persona todavía usa la contraseña inicial? */
export async function usesInitialPassword(memberId: string): Promise<boolean> {
  const rows = await query(`select 1 from member_passwords where member = $1`, [memberId]);
  return rows.length === 0;
}

/** Comprueba la contraseña de una persona: la propia si ya la cambió, si no la inicial. */
export async function checkPassword(memberId: string, password: string): Promise<boolean> {
  const [row] = await query<{ hash: string }>(`select hash from member_passwords where member = $1`, [memberId]);
  return row ? matchesHash(password, row.hash) : sameText(password, initialPassword());
}

export async function setPassword(memberId: string, password: string) {
  await query(
    `insert into member_passwords (member, hash) values ($1, $2)
     on conflict (member) do update set hash = excluded.hash, updated_at = now()`,
    [memberId, hashPassword(password)]
  );
}

/** Crea una sesión y devuelve el token (solo se guarda su hash). */
export async function createSession(memberId: string): Promise<string> {
  const token = SESSION_PREFIX + randomBytes(32).toString("base64url");
  await query(`delete from sessions where expires_at < now()`);
  await query(`insert into sessions (token_hash, member, expires_at) values ($1, $2, now() + ($3 || ' days')::interval)`, [
    hash(token),
    memberId,
    String(SESSION_DAYS),
  ]);
  return token;
}

export async function deleteSession(token: string) {
  await query(`delete from sessions where token_hash = $1`, [hash(token)]);
}

export const bearer = (req: VercelRequest) => req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];

// ---------- Verificación de quién llama ----------

const cache = new Map<string, { member: Member; until: number }>();

/**
 * Acepta dos tipos de token (Authorization: Bearer …):
 * - Sesión del login con contraseña ("s_…"), guardada en la tabla sessions.
 * - Token de Google: se comprueba que sea de este Client ID y que el email esté en TEAM.
 */
export async function requireMember(req: VercelRequest): Promise<Member> {
  const token = bearer(req);
  if (!token) throw new HttpError(401, "Falta iniciar sesión");

  const hit = cache.get(token);
  if (hit && hit.until > Date.now()) return hit.member;

  const member = token.startsWith(SESSION_PREFIX) ? await sessionMember(token) : await googleMember(token);
  cache.set(token, { member, until: Date.now() + 60_000 });
  return member;
}

async function sessionMember(token: string): Promise<Member> {
  const [row] = await query<{ member: string }>(`select member from sessions where token_hash = $1 and expires_at > now()`, [hash(token)]);
  const member = row && team().find((m) => m.id === row.member);
  if (!member) throw new HttpError(401, "La sesión venció. Volvé a entrar.");
  return member;
}

async function googleMember(token: string): Promise<Member> {
  const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`);
  if (!r.ok) throw new HttpError(401, "La sesión venció. Volvé a entrar.");
  const info = (await r.json()) as { aud?: string; azp?: string; email?: string; email_verified?: string | boolean };

  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId || (info.aud !== clientId && info.azp !== clientId)) throw new HttpError(401, "Token de otra aplicación");
  if (!info.email || String(info.email_verified) !== "true") throw new HttpError(401, "Email no verificado");

  const member = team().find((m) => m.email && m.email === info.email!.toLowerCase());
  if (!member) throw new HttpError(403, "Esta cuenta no tiene acceso al dashboard");
  return member;
}
