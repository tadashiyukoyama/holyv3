import { eq, isNull } from "drizzle-orm";
import { db, schema } from "../db";
import { buildGoogleMapsUrl, getHouseByKey, type HouseKey } from "../messaging/houseDirectory";
import { computeTableBounds, isVisibleTable, type TableRow } from "../tables/utils";

export type ReservableHouseKey = Extract<HouseKey, "jundiai" | "scs">;

const RESERVABLE_HOUSE_KEYS: ReservableHouseKey[] = ["jundiai", "scs"];
const SCS_TARGET_SEATING_CAPACITY = 80;

type TableSeedPlan = {
  roomId: string;
  code: string;
  name: string;
  capacity: number;
  shape: "round" | "rect";
  status: "available";
  isActive: true;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  notes: string | null;
};

function formatSeedCode(value: number) {
  return String(value).padStart(2, "0");
}

function nextAvailableSeedCode(usedCodes: Set<string>, startAt: number) {
  let current = Math.max(1, Math.floor(startAt));
  while (current < 1000) {
    const code = formatSeedCode(current);
    if (!usedCodes.has(code)) return code;
    current += 1;
  }
  throw new Error("table_seed_exhausted");
}

export function buildTableSeedPlan(existingTables: TableRow[], targetCapacity: number, roomId: string) {
  const visibleTables = existingTables.filter(isVisibleTable);
  const existingCapacity = visibleTables.reduce((sum, table) => sum + Math.max(0, Number(table.capacity) || 0), 0);
  if (existingCapacity >= targetCapacity) return [];

  const usedCodes = new Set(visibleTables.map(table => table.code.trim().toUpperCase()).filter(Boolean));
  const bounds = visibleTables.length ? computeTableBounds(visibleTables) : null;
  const baseX = 120;
  const baseY = bounds ? Math.max(260, bounds.y + bounds.h + 80) : 260;
  const columns = 5;
  const stepX = 160;
  const stepY = 150;

  let remainingCapacity = targetCapacity - existingCapacity;
  let seedIndex = 0;
  let nextCodeNumber = 1;

  const plan: TableSeedPlan[] = [];
  while (remainingCapacity > 0) {
    const capacity = remainingCapacity >= 4 ? 4 : remainingCapacity >= 3 ? 3 : remainingCapacity >= 2 ? 2 : 1;
    const code = nextAvailableSeedCode(usedCodes, nextCodeNumber);
    usedCodes.add(code);
    nextCodeNumber = Number.parseInt(code, 10) + 1;

    const column = seedIndex % columns;
    const row = Math.floor(seedIndex / columns);

    plan.push({
      roomId,
      code,
      name: code,
      capacity,
      shape: "round",
      status: "available",
      isActive: true,
      x: baseX + column * stepX,
      y: baseY + row * stepY,
      w: 90,
      h: 90,
      rotation: 0,
      notes: null,
    });

    remainingCapacity -= capacity;
    seedIndex += 1;
  }

  return plan;
}

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function roomMatchesHouse(room: typeof schema.diningRooms.$inferSelect, houseKey: ReservableHouseKey) {
  const house = getHouseByKey(houseKey);
  if (!house) return false;

  const normalizedName = normalizeText(room.name);
  const houseLabel = normalizeText(house.label);
  const shortLabel = normalizeText(house.shortLabel);

  return room.houseKey === houseKey || normalizedName.includes(houseLabel) || normalizedName.includes(shortLabel);
}

async function getRoomById(id: string) {
  const rows = await db.select().from(schema.diningRooms).where(eq(schema.diningRooms.id, id)).limit(1);
  return rows[0] ?? null;
}

async function upsertRoomForHouse(houseKey: ReservableHouseKey) {
  const house = getHouseByKey(houseKey);
  if (!house) return null;

  const rooms = await db.select().from(schema.diningRooms).orderBy(schema.diningRooms.createdAt);
  const existing = rooms.find(room => roomMatchesHouse(room, houseKey)) ?? null;
  if (existing) {
    if (existing.houseKey !== houseKey) {
      await db
        .update(schema.diningRooms)
        .set({ houseKey, updatedAt: new Date() })
        .where(eq(schema.diningRooms.id, existing.id));
      return getRoomById(existing.id);
    }
    return existing;
  }

  if (houseKey === "jundiai" && rooms.length === 1 && !rooms[0]?.houseKey) {
    await db
      .update(schema.diningRooms)
      .set({ houseKey, updatedAt: new Date() })
      .where(eq(schema.diningRooms.id, rooms[0].id));
    return getRoomById(rooms[0].id);
  }

  const [inserted] = await db
    .insert(schema.diningRooms)
    .values({
      name: house.label,
      houseKey,
      width: 1800,
      height: 1200,
      background: null,
    })
    .$returningId();

  return getRoomById(inserted.id);
}

async function ensureRoomTableCapacity(roomId: string, targetCapacity: number) {
  const rows = await db.select().from(schema.tables).where(eq(schema.tables.roomId, roomId));
  const plan = buildTableSeedPlan(rows, targetCapacity, roomId);
  if (!plan.length) return;

  await db.insert(schema.tables).values(plan);
}

export function isReservableHouseKey(value?: string | null): value is ReservableHouseKey {
  return value === "jundiai" || value === "scs";
}

export async function ensureReservationRooms() {
  const jundiaiRoom = await upsertRoomForHouse("jundiai");
  const scsRoom = await upsertRoomForHouse("scs");

  if (scsRoom?.id) {
    await ensureRoomTableCapacity(scsRoom.id, SCS_TARGET_SEATING_CAPACITY);
  }

  if (jundiaiRoom?.id) {
    await db.update(schema.reservations).set({ roomId: jundiaiRoom.id, updatedAt: new Date() }).where(isNull(schema.reservations.roomId));
    await db.update(schema.waitlist).set({ roomId: jundiaiRoom.id, updatedAt: new Date() }).where(isNull(schema.waitlist.roomId));
  }

  return {
    jundiaiRoom,
    scsRoom,
  };
}

export async function listReservationRooms() {
  const { jundiaiRoom, scsRoom } = await ensureReservationRooms();
  const byKey = new Map<ReservableHouseKey, typeof schema.diningRooms.$inferSelect | null>([
    ["jundiai", jundiaiRoom],
    ["scs", scsRoom],
  ]);

  return RESERVABLE_HOUSE_KEYS.map(houseKey => {
    const room = byKey.get(houseKey);
    if (!room) return null;
    const house = getHouseByKey(houseKey);
    if (!house) return null;

    return {
      roomId: room.id,
      houseKey,
      label: house.label,
      shortLabel: house.shortLabel,
      address: house.address,
      hoursLabel: house.hoursLabel,
      googleMapsUrl: house.address ? buildGoogleMapsUrl(house.address) : house.googleMapsUrl,
      maxPartySize: house.reservationLimit,
      notes: house.notes ?? null,
    };
  }).filter((room): room is {
    roomId: string;
    houseKey: ReservableHouseKey;
    label: string;
    shortLabel: string;
    address: string | null;
    hoursLabel: string;
    googleMapsUrl: string | null;
    maxPartySize: number;
    notes: string | null;
  } => Boolean(room));
}

export async function resolveReservationRoomId(input: { roomId?: string | null; houseKey?: string | null }) {
  if (input.roomId) {
    const room = await getRoomById(input.roomId);
    return room?.id ?? null;
  }

  if (!isReservableHouseKey(input.houseKey)) return null;
  const room = await upsertRoomForHouse(input.houseKey);
  return room?.id ?? null;
}
