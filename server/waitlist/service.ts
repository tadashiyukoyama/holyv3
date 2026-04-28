import { eq } from "drizzle-orm";
import { db, schema } from "../db";

export type WaitlistStatus = "waiting" | "contacted" | "seated" | "cancelled";

export type WaitlistCreateInput = {
  customerName: string;
  customerPhone?: string | null;
  roomId?: string | null;
  partySize: number;
  status?: WaitlistStatus;
  notes?: string | null;
};

export async function loadWaitlistById(id: string) {
  const rows = await db.select().from(schema.waitlist).where(eq(schema.waitlist.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createWaitlistRecord(input: WaitlistCreateInput) {
  const [inserted] = await db
    .insert(schema.waitlist)
    .values({
      customerName: input.customerName,
      customerPhone: input.customerPhone ?? null,
      roomId: input.roomId ?? null,
      partySize: input.partySize,
      status: input.status ?? "waiting",
      notes: input.notes ?? null,
    })
    .$returningId();

  const id = inserted?.id;
  if (!id) throw new Error("waitlist_insert_failed");

  const entry = await loadWaitlistById(id);
  if (!entry) throw new Error("waitlist_insert_failed");

  return entry;
}
