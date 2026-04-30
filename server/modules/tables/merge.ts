import { eq, inArray } from "drizzle-orm";
import { db, schema } from "../../db";
import { buildMergedTableName, computeTableBounds, isVisibleTable, tableSnapshot } from "../../tables/utils";
import { getGroupById, getTableById, parseSnapshots, uniqueIds } from "./repository";
import { buildReservationAvailabilityMap, tableHasActiveReservation } from "./occupancy";

export type MergeTableInput = {
  memberTableIds: string[];
  reservationDate: string;
  reservationTime: string;
  roomId?: string | null;
};

type RouteResult = {
  status: number;
  body: Record<string, unknown>;
};

export async function mergeTablesById(anchorId: string, body: MergeTableInput): Promise<RouteResult> {
  const memberIds = uniqueIds(body.memberTableIds.filter(memberId => memberId !== anchorId));
  if (!memberIds.length) return { status: 400, body: { error: "member_required" } };

  const anchor = await getTableById(anchorId);
  if (!anchor) return { status: 404, body: { error: "anchor_not_found" } };
  if (!isVisibleTable(anchor) || anchor.status !== "available") {
    return { status: 409, body: { error: "anchor_not_available" } };
  }

  const membersRows = await db.select().from(schema.tables).where(inArray(schema.tables.id, memberIds));
  if (membersRows.length !== memberIds.length) return { status: 404, body: { error: "member_not_found" } };
  const membersById = new Map(membersRows.map(table => [table.id, table]));
  const members = memberIds.map(id => membersById.get(id)).filter(Boolean) as (typeof anchor)[];

  const orderedParticipants = [anchor, ...members];
  const roomId = body.roomId ?? anchor.roomId ?? null;
  const sameRoom = orderedParticipants.every(table => table.roomId === roomId);
  if (!sameRoom) return { status: 409, body: { error: "different_rooms" } };

  if (!isVisibleTable(anchor) || anchor.status !== "available" || (anchor.mergeRole !== "single" && anchor.mergeRole !== "anchor")) {
    return { status: 409, body: { error: "anchor_not_available" } };
  }

  if (members.some(table => !isVisibleTable(table) || table.status !== "available" || table.mergeRole !== "single")) {
    return { status: 409, body: { error: "table_unavailable" } };
  }

  const { availabilityMap } = await buildReservationAvailabilityMap(body.reservationDate, body.reservationTime, roomId);
  if (orderedParticipants.some(table => tableHasActiveReservation(availabilityMap, table.id))) {
    return { status: 409, body: { error: "table_occupied" } };
  }

  const participantSnapshots = orderedParticipants.map(tableSnapshot);
  const mergedCapacity = orderedParticipants.reduce((sum, table) => sum + table.capacity, 0);
  const mergedBounds = computeTableBounds(orderedParticipants);
  const mergedName = buildMergedTableName(participantSnapshots);
  const mergedShape = orderedParticipants.length > 1 ? "rect" : anchor.shape;

  const result = await db.transaction(async tx => {
    const existingGroup = anchor.groupId ? await getGroupById(anchor.groupId, tx) : null;
    const existingSnapshots = parseSnapshots(existingGroup?.snapshot);
    const existingIds = new Set(existingSnapshots.map(snapshot => snapshot.id));
    const mergedSnapshots = [
      ...existingSnapshots,
      ...participantSnapshots.filter(snapshot => !existingIds.has(snapshot.id)),
    ];

    const groupId = existingGroup?.id ?? undefined;
    if (!groupId) {
      const [insertedGroup] = await tx
        .insert(schema.tableGroups)
        .values({
          roomId,
          anchorTableId: anchor.id,
          name: mergedName,
          snapshot: mergedSnapshots,
        })
        .$returningId();

      await tx
        .update(schema.tables)
        .set({
          roomId,
          groupId: insertedGroup.id,
          code: anchor.code,
          name: mergedName,
          capacity: mergedCapacity,
          shape: mergedShape,
          status: "available",
          mergeRole: "anchor",
          x: mergedBounds.x,
          y: mergedBounds.y,
          w: mergedBounds.w,
          h: mergedBounds.h,
          updatedAt: new Date(),
        })
        .where(eq(schema.tables.id, anchor.id));

      await tx
        .update(schema.tables)
        .set({
          groupId: insertedGroup.id,
          mergeRole: "member",
          status: "blocked",
          updatedAt: new Date(),
        })
        .where(inArray(schema.tables.id, memberIds));

      const table = await getTableById(anchor.id, tx);
      if (!table) return { status: 500, body: { error: "merge_failed" } } as const;
      return { status: 200, body: { ok: true, groupId: insertedGroup.id, table } } as const;
    }

    const nextSnapshotMap = new Map(mergedSnapshots.map(snapshot => [snapshot.id, snapshot]));
    const nextName = buildMergedTableName(Array.from(nextSnapshotMap.values()));
    const nextCapacity = mergedCapacity;
    const nextBounds = mergedBounds;

    await tx
      .update(schema.tableGroups)
      .set({
        name: nextName,
        snapshot: Array.from(nextSnapshotMap.values()),
        updatedAt: new Date(),
      })
      .where(eq(schema.tableGroups.id, groupId));

    await tx
      .update(schema.tables)
      .set({
        roomId,
        groupId,
        code: anchor.code,
        name: nextName,
        capacity: nextCapacity,
        shape: mergedShape,
        status: "available",
        mergeRole: "anchor",
        x: nextBounds.x,
        y: nextBounds.y,
        w: nextBounds.w,
        h: nextBounds.h,
        updatedAt: new Date(),
      })
      .where(eq(schema.tables.id, anchor.id));

    await tx
      .update(schema.tables)
      .set({
        groupId,
        mergeRole: "member",
        status: "blocked",
        updatedAt: new Date(),
      })
      .where(inArray(schema.tables.id, memberIds));

    const table = await getTableById(anchor.id, tx);
    if (!table) return { status: 500, body: { error: "merge_failed" } } as const;
    return { status: 200, body: { ok: true, groupId, table } } as const;
  });

  return result;
}
