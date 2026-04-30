import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatTime } from "./tableTimers";
import type { ReservationRecord } from "./types";

interface DailyReservationsPanelProps {
  selectedDate: string;
  reservations: ReservationRecord[];
  tableNameById: Map<string, string>;
}

function reservationStatusClass(status?: string | null) {
  switch (status) {
    case "confirmed":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "checked_in":
      return "border-sky-200 bg-sky-50 text-sky-700";
    case "pending":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "cancelled":
      return "border-rose-200 bg-rose-50 text-rose-700";
    case "completed":
      return "border-slate-200 bg-slate-100 text-slate-700";
    case "no_show":
      return "border-red-200 bg-red-50 text-red-700";
    default:
      return "border-slate-200 bg-white text-slate-700";
  }
}

export function DailyReservationsPanel({ selectedDate, reservations, tableNameById }: DailyReservationsPanelProps) {
  return (
    <Card className="border-border/70 bg-card/95 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.18)]">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Reservas do dia</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="text-xs text-muted-foreground">
          {selectedDate} • {reservations.length} reservas
        </div>
        <div className="max-h-[320px] space-y-2 overflow-auto pr-1">
          {reservations.map(reservation => {
            const tableName = reservation.tableId ? tableNameById.get(reservation.tableId) : null;
            return (
              <div key={reservation.id} className="rounded-md border bg-background p-2 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      {formatTime(reservation.reservationTime)} • {reservation.customerName} ({reservation.partySize}p)
                    </div>
                    <div className="mt-1 truncate text-xs text-muted-foreground">
                      {reservation.code} • {reservation.status}
                      {tableName ? ` • Mesa: ${tableName}` : " • Sem mesa"}
                    </div>
                  </div>
                  <div className={`rounded-full border px-2 py-1 text-[11px] capitalize ${reservationStatusClass(reservation.status)}`}>
                    {reservation.status}
                  </div>
                </div>
              </div>
            );
          })}
          {!reservations.length ? <div className="text-sm text-muted-foreground">Sem reservas para essa data.</div> : null}
        </div>
      </CardContent>
    </Card>
  );
}
