import { eq } from "drizzle-orm";
import { db, schema } from "../../db";
import { isVisibleTable } from "../../tables/utils";
import { getTableById } from "./repository";

export type MoveTableInput = {
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
};

type RouteResult = {
  status: number;
  body: Record<string, unknown>;
};

export async function moveTableById(id: string, body: MoveTableInput): Promise<RouteResult> {
  const table = await getTableById(id);
  if (!table) return { status: 404, body: { error: "not_found" } };
  if (!isVisibleTable(table)) return { status: 409, body: { error: "table_hidden" } };

  const updated = await db.transaction(async tx => {
    await tx
      .update(schema.tables)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(schema.tables.id, id));

    return getTableById(id, tx);
  });

  if (!updated) return { status: 404, body: { error: "not_found" } };
  return { status: 200, body: { table: updated } };
}
