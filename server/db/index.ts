import { drizzle } from "drizzle-orm/mysql2";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required.");
}

const sslEnabled =
  process.env.MYSQL_SSL === "true" ||
  process.env.PG_SSL === "true" ||
  process.env.NODE_ENV === "production";

const ssl = sslEnabled ? { rejectUnauthorized: false } : undefined;

export const db = drizzle({
  connection: {
    uri: databaseUrl,
    ssl,
  },
  schema,
  mode: "default",
});

export type Db = typeof db;
export { schema };

