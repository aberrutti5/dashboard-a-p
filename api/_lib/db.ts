import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";

let client: ReturnType<typeof neon> | undefined;
let ready: Promise<void> | undefined;

/**
 * Crea las tablas y carga los datos iniciales la primera vez que una instancia usa la base.
 * Es idempotente (create if not exists / insert where not exists): no borra ni duplica nada.
 * Así no hace falta correr la migración a mano al publicar.
 */
async function ensureSchema(sql: ReturnType<typeof neon>) {
  const statements: string[] = [];
  for (const file of ["schema.sql", "seed.sql"]) {
    const text = await readFile(join(process.cwd(), "db", file), "utf8");
    statements.push(
      ...text
        .split(/;\s*$/m)
        .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
        .filter(Boolean)
    );
  }
  await sql.transaction(statements.map((s) => sql.query(s)));
}

/** Ejecuta una consulta con parámetros ($1, $2…) y devuelve las filas. */
export async function query<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!process.env.DATABASE_URL) throw new Error("Falta DATABASE_URL");
  client ??= neon(process.env.DATABASE_URL);
  ready ??= ensureSchema(client).catch((err) => {
    ready = undefined; // Reintenta en la próxima consulta.
    throw err;
  });
  await ready;
  return (await client.query(text, params)) as T[];
}
