import { eq } from "drizzle-orm";
import { db, schema } from "../../db";
import type { TableSnapshot } from "../../tables/utils";

type TableSelectClient = Pick<typeof db, "select">;

export async function getRoomById(id: string) {
  const rows = await db.select().from(schema.diningRooms).where(eq(schema.diningRooms.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getTableById(id: string, client: TableSelectClient = db) {
  const rows = await client.select().from(schema.tables).where(eq(schema.tables.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getGroupById(id: string, client: TableSelectClient = db) {
  const rows = await client.select().from(schema.tableGroups).where(eq(schema.tableGroups.id, id)).limit(1);
  return rows[0] ?? null;
}

export function parseSnapshots(value: unknown): TableSnapshot[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(item => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const id = typeof record.id === "string" ? record.id : null;
      const code = typeof record.code === "string" ? record.code : null;
      const name = typeof record.name === "string" ? record.name : null;
      if (!id || !code || !name) return null;
      return {
        id,
        roomId: typeof record.roomId === "string" ? record.roomId : null,
        code,
        name,
        capacity: Number(record.capacity ?? 0),
        shape: typeof record.shape === "string" ? record.shape : "round",
        status: typeof record.status === "string" ? record.status : "available",
        isActive: record.isActive !== false,
        x: Number(record.x ?? 10),
        y: Number(record.y ?? 10),
        w: Number(record.w ?? 90),
        h: Number(record.h ?? 90),
        rotation: Number(record.rotation ?? 0),
        notes: typeof record.notes === "string" ? record.notes : null,
      } satisfies TableSnapshot;
    })
    .filter((item): item is TableSnapshot => Boolean(item));
}

export function uniqueIds(ids: string[]) {
  return Array.from(new Set(ids));
}
