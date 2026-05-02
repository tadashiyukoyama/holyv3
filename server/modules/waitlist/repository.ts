import { eq, like } from "drizzle-orm";
import { db, schema } from "../../db";
import { normalizePhone } from "../../../shared/phone";
import type { WaitlistStatus } from "./status";

export type WaitlistClient = Pick<typeof db, "select" | "insert">;

export type WaitlistCreateRecordInput = {
  customerName: string;
  customerPhone?: string | null;
  roomId?: string | null;
  partySize: number;
  status?: WaitlistStatus;
  notes?: string | null;
  sourceReservationId?: string | null;
};

function buildReservationReferenceTag(reservationId: string) {
  return `[return-to-queue:${reservationId}]`;
}

function appendReservationReference(notes: string | null | undefined, reservationId: string) {
  const tag = buildReservationReferenceTag(reservationId);
  const base = notes?.trim() ? notes.trim() : null;
  if (!base) return tag;
  return base.includes(tag) ? base : `${base}\n${tag}`;
}

export async function listWaitlistRecords(roomId: string | undefined, client: WaitlistClient = db) {
  const query = client.select().from(schema.waitlist);
  return roomId
    ? query.where(eq(schema.waitlist.roomId, roomId)).orderBy(schema.waitlist.createdAt)
    : query.orderBy(schema.waitlist.createdAt);
}

export async function loadWaitlistById(id: string, client: WaitlistClient = db) {
  const rows = await client.select().from(schema.waitlist).where(eq(schema.waitlist.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function loadWaitlistByReservationReference(reservationId: string, client: WaitlistClient = db) {
  const tag = buildReservationReferenceTag(reservationId);
  const rows = await client.select().from(schema.waitlist).where(like(schema.waitlist.notes, `%${tag}%`)).limit(1);
  return rows[0] ?? null;
}

export async function createWaitlistRecord(input: WaitlistCreateRecordInput, client: WaitlistClient = db) {
  const [inserted] = await client
    .insert(schema.waitlist)
    .values({
      customerName: input.customerName,
      customerPhone: normalizePhone(input.customerPhone) ?? null,
      roomId: input.roomId ?? null,
      partySize: input.partySize,
      status: input.status ?? "waiting",
      notes: input.sourceReservationId ? appendReservationReference(input.notes, input.sourceReservationId) : input.notes ?? null,
    })
    .$returningId();

  const id = inserted?.id;
  if (!id) throw new Error("waitlist_insert_failed");

  const entry = await loadWaitlistById(id, client);
  if (!entry) throw new Error("waitlist_insert_failed");

  return entry;
}
