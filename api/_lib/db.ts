import { neon } from "@neondatabase/serverless";

let client: ReturnType<typeof neon> | undefined;

/** Ejecuta una consulta con parámetros ($1, $2…) y devuelve las filas. */
export async function query<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!process.env.DATABASE_URL) throw new Error("Falta DATABASE_URL");
  client ??= neon(process.env.DATABASE_URL);
  return (await client.query(text, params)) as T[];
}
