// Crea las tablas y carga los datos iniciales en la base de Neon.
// Uso: npm run db:migrate  (lee DATABASE_URL de .env.local)
import { readFile } from "node:fs/promises";
import { Pool } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) {
  console.error("Falta DATABASE_URL en .env.local");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  for (const file of ["db/schema.sql", "db/seed.sql"]) {
    await pool.query(await readFile(file, "utf8"));
    console.log(`OK ${file}`);
  }
  const { rows } = await pool.query(
    "select (select count(*) from projects) as projects, (select count(*) from tasks) as tasks, (select count(*) from leads) as leads"
  );
  console.log(rows[0]);
} finally {
  await pool.end();
}
