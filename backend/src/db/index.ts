// One shared `db` object. With DATABASE_URL (Neon/Supabase) we use real hosted Postgres.
// Without it, in development only, we use PGlite: a real Postgres engine that stores files in ./.pglite.
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { fileURLToPath } from "node:url";
import * as schema from "./schema";

const migrationsFolder = fileURLToPath(new URL("../../drizzle", import.meta.url)); // backend/drizzle

async function connect(): Promise<any> {
  if (process.env.DATABASE_URL) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const d = drizzle(new Pool({ connectionString: process.env.DATABASE_URL }), { schema });
    await migrate(d, { migrationsFolder }); // creates/updates tables automatically
    return d;
  }
  if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is required in production");
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const d = drizzle(new PGlite(process.env.PGLITE_DIR || "./.pglite"), { schema });
  await migrate(d, { migrationsFolder });
  return d;
}
export const db = (await connect()) as NodePgDatabase<typeof schema>;
