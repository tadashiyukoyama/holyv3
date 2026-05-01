import { eq } from "drizzle-orm";
import { db, schema } from "../../db";

export type SettingsMap = Record<string, string>;

export async function getSettingsMap() {
  const rows = await db.select().from(schema.settings);
  if (!Array.isArray(rows)) return {};
  return Object.fromEntries(rows.map(row => [row.key, row.value ?? ""])) as SettingsMap;
}

export async function getSettingValue(key: string) {
  const rows = await db.select().from(schema.settings).where(eq(schema.settings.key, key)).limit(1);
  return rows[0]?.value ?? null;
}

export async function upsertSettings(entries: Array<[string, string]>) {
  for (const [key, value] of entries) {
    await db
      .insert(schema.settings)
      .values({ key, value: value ?? "" })
      .onDuplicateKeyUpdate({
        set: { value: value ?? "", updatedAt: new Date() },
      });
  }
}
