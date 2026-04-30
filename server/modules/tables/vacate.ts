import { eq } from "drizzle-orm";
import { db, schema } from "../../db";
import { getTableAvailability } from "../../reservations/rules";
import { isVisibleTable } from "../../tables/utils";
import { getTableById } from "./repository";

export type VacateTableInput = {
  reservationDate: string;
  reservationTime: string;
  roomId?: string | null;
};

type RouteResult = {
  status: number;
  body: Record<string, unknown>;
};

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

  return result;
}
