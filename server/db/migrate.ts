import { migrate } from "drizzle-orm/mysql2/migrator";
import path from "node:path";
import { db } from "./index";

type Logger = Pick<typeof console, "info">;

export async function runMigrationsIfEnabled(options?: { logger?: Logger }) {
  const logger = options?.logger ?? console;
  const enabled = process.env.RUN_MIGRATIONS === "true";
  if (!enabled) {
    logger.info("[migrations] skipped because RUN_MIGRATIONS is not 'true'");
    return { enabled: false as const };
  }

  const migrationsFolder = path.resolve(process.cwd(), "drizzle");
  logger.info(`[migrations] running from ${migrationsFolder}`);
  await migrate(db, { migrationsFolder });
  logger.info("[migrations] completed successfully");
  return { enabled: true as const };
}

export async function closeDb() {
  // Drizzle manages the mysql2 connection lifecycle in this setup.
}
