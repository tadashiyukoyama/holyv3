import { eq, inArray } from "drizzle-orm";
import { db, schema } from "../../db";
import { getTableAvailability } from "../../reservations/rules";
import { isVisibleTable, restoreTableFromSnapshot } from "../../tables/utils";
import { getGroupById, getTableById, parseSnapshots } from "./repository";

export type SplitTableInput = {
  reservationDate: string;
  reservationTime: string;
  roomId?: string | null;
};

type RouteResult = {
  status: number;
  body: Record<string, unknown>;
};

export async function splitTableById(anchorId: string, body: SplitTableInput): Promise<RouteResult> {
  const anchor = await getTableById(anchorId);
  if (!anchor) return { status: 404, body: { error: "not_found" } };
  if (anchor.mergeRole !== "anchor" || !anchor.groupId) return { status: 409, body: { error: "table_not_grouped" } };
  const anchorGroupId = anchor.groupId;

  const availability = await getTableAvailability(body.reservationDate, body.reservationTime, body.roomId ?? anchor.roomId ?? undefined);
  const activeReservation = availability.availability.find(item => item.table.id === anchor.id)?.activeReservation;
  if (activeReservation) return { status: 409, body: { error: "table_occupied" } };

  const result = await db.transaction(async tx => {
    const group = await getGroupById(anchorGroupId, tx);
    if (!group) return { status: 404, body: { error: "group_not_found" } } as const;

    const snapshots = parseSnapshots(group.snapshot);
    if (!snapshots.length) return { status: 409, body: { error: "group_snapshot_missing" } } as const;

    const tables = await tx.select().from(schema.tables).where(eq(schema.tables.groupId, group.id));
    const tableIds = new Set(tables.map(table => table.id));
    if (snapshots.some(snapshot => !tableIds.has(snapshot.id))) {
      return { status: 409, body: { error: "group_members_missing" } } as const;
    }

    for (const snapshot of snapshots) {
      await tx
        .update(schema.tables)
        .set({
          ...restoreTableFromSnapshot(snapshot),
          groupId: null,
          mergeRole: "single",
          updatedAt: new Date(),
        })
        .where(eq(schema.tables.id, snapshot.id));
    }

    await tx.delete(schema.tableGroups).where(eq(schema.tableGroups.id, group.id));

    const restored = await tx.select().from(schema.tables).where(inArray(schema.tables.id, snapshots.map(snapshot => snapshot.id)));
    return { status: 200, body: { ok: true, tables: restored } } as const;
  });

  return result;
}
