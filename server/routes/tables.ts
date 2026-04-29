import { Router } from "express";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { requirePermission } from "../auth/permissions";
import { db, schema } from "../db";
import { getTableAvailability } from "../reservations/rules";
import {
  buildMergedTableName,
  computeTableBounds,
  isVisibleTable,
  restoreTableFromSnapshot,
  tableSnapshot,
  type TableSnapshot,
} from "../tables/utils";

const TableShape = z.enum(["round", "rect"]);
const TableStatus = z.enum(["available", "blocked", "out_of_service"]);

const TableUpsert = z.object({
  roomId: z.string().uuid().nullable().optional(),
  code: z.string().min(1),
  name: z.string().min(1),
  capacity: z.number().int().positive(),
  shape: TableShape,
  status: TableStatus,
  isActive: z.boolean().optional(),
  x: z.number().int().min(0).optional(),
  y: z.number().int().min(0).optional(),
  w: z.number().int().min(20).optional(),
  h: z.number().int().min(20).optional(),
  rotation: z.number().int().min(0).max(359).optional(),
  notes: z.string().optional().nullable(),
});

const RoomUpsert = z.object({
  name: z.string().min(1),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  background: z.string().optional().nullable(),
});

const MergeBody = z.object({
  memberTableIds: z.array(z.string().uuid()).min(1).max(4),
  reservationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservationTime: z.string().regex(/^\d{2}:\d{2}$/),
  roomId: z.string().uuid().nullable().optional(),
});

const SplitBody = z.object({
  reservationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservationTime: z.string().regex(/^\d{2}:\d{2}$/),
  roomId: z.string().uuid().nullable().optional(),
});

const VacateBody = z.object({
  reservationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservationTime: z.string().regex(/^\d{2}:\d{2}$/),
  roomId: z.string().uuid().nullable().optional(),
});

async function getRoomById(id: string) {
  const rows = await db.select().from(schema.diningRooms).where(eq(schema.diningRooms.id, id)).limit(1);
  return rows[0] ?? null;
}

type TableSelectClient = Pick<typeof db, "select">;

async function getTableById(id: string, client: TableSelectClient = db) {
  const rows = await client.select().from(schema.tables).where(eq(schema.tables.id, id)).limit(1);
  return rows[0] ?? null;
}

async function getGroupById(id: string, client: TableSelectClient = db) {
  const rows = await client.select().from(schema.tableGroups).where(eq(schema.tableGroups.id, id)).limit(1);
  return rows[0] ?? null;
}

function parseSnapshots(value: unknown): TableSnapshot[] {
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

function uniqueIds(ids: string[]) {
  return Array.from(new Set(ids));
}

const requireTablesRead = requirePermission("tables:read");
const requireTablesWrite = requirePermission("tables:write");
const requireTablesDangerous = requirePermission("tables:dangerous");

export function tablesRouter() {
  const r = Router();

  r.get("/rooms", requireTablesRead, async (_req, res) => {
    const rooms = await db.select().from(schema.diningRooms).orderBy(schema.diningRooms.name);
    return res.json({ rooms });
  });

  r.post("/rooms", requireTablesWrite, async (req, res) => {
    const body = RoomUpsert.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const [inserted] = await db
      .insert(schema.diningRooms)
      .values({
        name: body.data.name,
        width: body.data.width ?? 1800,
        height: body.data.height ?? 1200,
        background: body.data.background ?? null,
      })
      .$returningId();

    const room = await getRoomById(inserted.id);
    if (!room) return res.status(500).json({ error: "insert_failed" });

    return res.json({ room });
  });

  r.get("/", requireTablesRead, async (req, res) => {
    const roomId = typeof req.query.roomId === "string" ? req.query.roomId : undefined;
    const rows = await db
      .select()
      .from(schema.tables)
      .where(
        roomId
          ? and(eq(schema.tables.isActive, true), eq(schema.tables.roomId, roomId))
          : eq(schema.tables.isActive, true)
      )
      .orderBy(schema.tables.code);

    return res.json({ tables: rows.filter(isVisibleTable) });
  });

  r.post("/", requireTablesWrite, async (req, res) => {
    const body = TableUpsert.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const [inserted] = await db
      .insert(schema.tables)
      .values({
        roomId: body.data.roomId ?? null,
        code: body.data.code,
        name: body.data.name,
        capacity: body.data.capacity,
        shape: body.data.shape,
        status: body.data.status,
        isActive: body.data.isActive ?? true,
        x: body.data.x ?? 10,
        y: body.data.y ?? 10,
        w: body.data.w ?? 90,
        h: body.data.h ?? 90,
        rotation: body.data.rotation ?? 0,
        notes: body.data.notes ?? null,
      })
      .$returningId();

    const table = await getTableById(inserted.id);
    if (!table) return res.status(500).json({ error: "insert_failed" });

    return res.json({ table });
  });

  r.put("/:id", requireTablesWrite, async (req, res) => {
    const id = req.params.id;
    const body = TableUpsert.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    await db
      .update(schema.tables)
      .set({
        roomId: body.data.roomId ?? null,
        code: body.data.code,
        name: body.data.name,
        capacity: body.data.capacity,
        shape: body.data.shape,
        status: body.data.status,
        isActive: body.data.isActive ?? true,
        x: body.data.x ?? 10,
        y: body.data.y ?? 10,
        w: body.data.w ?? 90,
        h: body.data.h ?? 90,
        rotation: body.data.rotation ?? 0,
        notes: body.data.notes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(schema.tables.id, id));

    const table = await getTableById(id);
    if (!table) return res.status(404).json({ error: "not_found" });
    return res.json({ table });
  });

  r.post("/:id/move", requireTablesDangerous, async (req, res) => {
    const id = req.params.id;
    const body = z
      .object({
        x: z.number().int().min(0),
        y: z.number().int().min(0),
        w: z.number().int().min(20),
        h: z.number().int().min(20),
        rotation: z.number().int().min(0).max(359),
      })
      .safeParse(req.body);

    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const table = await getTableById(id);
    if (!table) return res.status(404).json({ error: "not_found" });
    if (!isVisibleTable(table)) return res.status(409).json({ error: "table_hidden" });

    const updated = await db.transaction(async tx => {
      await tx
        .update(schema.tables)
        .set({ ...body.data, updatedAt: new Date() })
        .where(eq(schema.tables.id, id));

      return getTableById(id, tx);
    });
    if (!updated) return res.status(404).json({ error: "not_found" });
    return res.json({ table: updated });
  });

  r.post("/:id/merge", requireTablesDangerous, async (req, res) => {
    const anchorId = req.params.id;
    const body = MergeBody.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const memberIds = uniqueIds(body.data.memberTableIds.filter(memberId => memberId !== anchorId));
    if (!memberIds.length) return res.status(400).json({ error: "member_required" });

    const anchor = await getTableById(anchorId);
    if (!anchor) return res.status(404).json({ error: "anchor_not_found" });
    if (!isVisibleTable(anchor) || anchor.status !== "available") {
      return res.status(409).json({ error: "anchor_not_available" });
    }

    const membersRows = await db.select().from(schema.tables).where(inArray(schema.tables.id, memberIds));
    if (membersRows.length !== memberIds.length) return res.status(404).json({ error: "member_not_found" });
    const membersById = new Map(membersRows.map(table => [table.id, table]));
    const members = memberIds.map(id => membersById.get(id)).filter(Boolean) as (typeof anchor)[];

    const orderedParticipants = [anchor, ...members];
    const roomId = body.data.roomId ?? anchor.roomId ?? null;
    const sameRoom = orderedParticipants.every(table => table.roomId === roomId);
    if (!sameRoom) return res.status(409).json({ error: "different_rooms" });

    if (!isVisibleTable(anchor) || anchor.status !== "available" || (anchor.mergeRole !== "single" && anchor.mergeRole !== "anchor")) {
      return res.status(409).json({ error: "anchor_not_available" });
    }

    if (members.some(table => !isVisibleTable(table) || table.status !== "available" || table.mergeRole !== "single")) {
      return res.status(409).json({ error: "table_unavailable" });
    }

    const availability = await getTableAvailability(body.data.reservationDate, body.data.reservationTime, roomId || undefined);
    const availabilityMap = new Map(availability.availability.map(item => [item.table.id, item]));
    if (orderedParticipants.some(table => availabilityMap.get(table.id)?.activeReservation)) {
      return res.status(409).json({ error: "table_occupied" });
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

    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json(result.body);
  });

  r.post("/:id/split", requireTablesDangerous, async (req, res) => {
    const anchorId = req.params.id;
    const body = SplitBody.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const anchor = await getTableById(anchorId);
    if (!anchor) return res.status(404).json({ error: "not_found" });
    if (anchor.mergeRole !== "anchor" || !anchor.groupId) return res.status(409).json({ error: "table_not_grouped" });
    const anchorGroupId = anchor.groupId;

    const availability = await getTableAvailability(body.data.reservationDate, body.data.reservationTime, body.data.roomId ?? anchor.roomId ?? undefined);
    const activeReservation = availability.availability.find(item => item.table.id === anchor.id)?.activeReservation;
    if (activeReservation) return res.status(409).json({ error: "table_occupied" });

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

    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json(result.body);
  });

  r.post("/:id/vacate", requireTablesDangerous, async (req, res) => {
    const id = req.params.id;
    const body = VacateBody.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const table = await getTableById(id);
    if (!table) return res.status(404).json({ error: "not_found" });
    if (!isVisibleTable(table)) return res.status(409).json({ error: "table_hidden" });

    const availability = await getTableAvailability(body.data.reservationDate, body.data.reservationTime, body.data.roomId ?? table.roomId ?? undefined);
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

    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json(result.body);
  });

  r.delete("/:id", requireTablesDangerous, async (req, res) => {
    const id = req.params.id;
    const result = await db.transaction(async tx => {
      await tx.update(schema.tables).set({ isActive: false, updatedAt: new Date() }).where(eq(schema.tables.id, id));

      const table = await getTableById(id, tx);
      if (!table) return { status: 404, body: { error: "not_found" } } as const;
      return { status: 200, body: { ok: true } } as const;
    });

    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json(result.body);
  });

  return r;
}






