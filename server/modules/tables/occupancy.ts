import { eq, inArray } from "drizzle-orm";
import { db, schema } from "../../db";
import { getTableAvailability } from "../../reservations/rules";
import {
  buildMergedTableName,
  computeTableBounds,
  isVisibleTable,
  restoreTableFromSnapshot,
  tableSnapshot,
} from "../../tables/utils";
import { getGroupById, getTableById, parseSnapshots, uniqueIds } from "./repository";

export type MergeTableInput = {
  memberTableIds: string[];
  reservationDate: string;
  reservationTime: string;
  roomId?: string | null;
};

export type SplitTableInput = {
  reservationDate: string;
  reservationTime: string;
  roomId?: string | null;
};

export type VacateTableInput = {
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

  const availability = await getTableAvailability(body.reservationDate, body.reservationTime, roomId || undefined);
  const availabilityMap = new Map(availability.availability.map(item => [item.table.id, item]));
  if (orderedParticipants.some(table => availabilityMap.get(table.id)?.activeReservation)) {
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

  if (result.status !== 200) return result;
  return result;
}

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

  if (result.status !== 200) return result;
  return result;
}

export async function vacateTableById(id: string, body: VacateTableInput): Promise<RouteResult> {
  const table = await getTableById(id);
  if (!table) return { status: 404, body: { error: "not_found" } };
  if (!isVisibleTable(table)) return { status: 409, body: { error: "table_hidden" } };

  const availability = await getTableAvailability(body.reservationDate, body.reservationTime, body.roomId ?? table.roomId ?? undefined);
  const result = await db.transaction(async tx => {
    const current = availability.availability.find(item => item.table.id === table.id)?.activeReservation ?? null;

    if (current) {
      await tx
        .update(schema.reservations)
        .set({ status: "completed", tableAssignedAt: null, updatedAt: new Date() })
        .where(eq(schema.reservations.id, current.id));
    }

    await tx
      .update(schema.tables)
      .set({ status: "available", updatedAt: new Date() })
      .where(eq(schema.tables.id, table.id));

    const updated = await getTableById(table.id, tx);
    if (!updated) return { status: 404, body: { error: "not_found" } } as const;

    return { status: 200, body: { ok: true, table: updated, completedReservationId: current?.id ?? null } } as const;
  });

  if (result.status !== 200) return result;
  return result;
}
