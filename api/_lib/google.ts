import { createSign } from "node:crypto";
import { HttpError } from "./http.js";

// Acceso a Drive con la cuenta de servicio (dashboard-drive@dashboard-a-p.iam.gserviceaccount.com).
// Solo ve lo que se le compartió: la carpeta «ideas», como Lector.

const SCOPE = "https://www.googleapis.com/auth/drive.readonly";
let cached: { token: string; until: number } | null = null;

type ServiceAccount = { client_email: string; private_key: string };

function serviceAccount(): ServiceAccount {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT;
  if (!raw) throw new HttpError(503, "Falta configurar GOOGLE_SERVICE_ACCOUNT en Vercel para leer Drive");
  try {
    const sa = JSON.parse(raw) as ServiceAccount;
    if (!sa.client_email || !sa.private_key) throw new Error();
    return sa;
  } catch {
    throw new HttpError(503, "GOOGLE_SERVICE_ACCOUNT no es el JSON de la clave de la cuenta de servicio");
  }
}

const b64 = (v: string | Buffer) => Buffer.from(v).toString("base64url");

/** Token de acceso de la cuenta de servicio (dura una hora; se reusa). */
async function accessToken(): Promise<string> {
  if (cached && cached.until > Date.now()) return cached.token;
  const sa = serviceAccount();
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64(
    JSON.stringify({ iss: sa.client_email, scope: SCOPE, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })
  )}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(sa.private_key.replace(/\\n/g, "\n"));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${b64(signature)}` }),
  });
  const data = (await r.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!r.ok || !data.access_token) {
    console.error("Token de la cuenta de servicio:", r.status, data.error_description);
    throw new HttpError(502, "Google rechazó la clave de la cuenta de servicio");
  }
  cached = { token: data.access_token, until: Date.now() + ((data.expires_in ?? 3600) - 120) * 1000 };
  return cached.token;
}

/** GET a la API de Drive v3 con la cuenta de servicio. */
export async function driveGet(path: string, as: "json" | "text" | "buffer" = "json"): Promise<unknown> {
  const r = await fetch(`https://www.googleapis.com/drive/v3/${path}`, { headers: { Authorization: `Bearer ${await accessToken()}` } });
  if (r.status === 404) throw new HttpError(404, "No encontré eso en Drive (¿está dentro de la carpeta «ideas»?)");
  if (!r.ok) {
    console.error("Drive:", r.status, await r.text().catch(() => ""));
    throw new HttpError(502, `Drive respondió ${r.status}`);
  }
  if (as === "buffer") return Buffer.from(await r.arrayBuffer());
  return as === "json" ? r.json() : r.text();
}
