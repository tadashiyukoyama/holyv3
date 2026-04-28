import { migrate } from "drizzle-orm/mysql2/migrator";
import path from "node:path";
import { db } from "./index";

export async function runMigrationsIfEnabled() {
  if (process.env.RUN_MIGRATIONS !== "true") return;

  const migrationsFolder = path.resolve(process.cwd(), "drizzle");
  await migrate(db, { migrationsFolder });
}

export async function closeDb() {
  // Drizzle manages the mysql2 connection lifecycle in this setup.
}
