import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/page-chrome";
import { ReservationStatusBadge } from "./ReservationStatusBadge";
import type { ReservationRecord } from "./types";

interface ReservationListProps {
  reservations: ReservationRecord[];
  selectedReservationId: string | null;
  selectedReservation: ReservationRecord | null;
  selectedReservationRoomName: string | null;
  selectedReservationTableName: string | null;
  roomNameById: Map<string, string>;
  tableNameById: Map<string, string>;
  formatTime: (value: string | null | undefined) => string;
  onSelectReservation: (id: string) => void;
  onEdit: (reservation: ReservationRecord) => void;
  onCheckIn: (id: string) => void;
  onCancel: (id: string) => void;
  onDelete: (id: string) => void;
  emptyAction?: ReactNode;
}

export function ReservationList({
  reservations,
  selectedReservationId,
  selectedReservation,
  selectedReservationRoomName,
  selectedReservationTableName,
  roomNameById,
  tableNameById,
  formatTime,
  onSelectReservation,
  onEdit,
  onCheckIn,
  onCancel,
  onDelete,
  emptyAction,
}: ReservationListProps) {
  return (
    <>
      <Card className="border-border/70 bg-card/95 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.18)]">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Reserva selecionada</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!selectedReservation ? (
            <div className="text-sm text-muted-foreground">Selecione uma reserva na lista para ver as acoes.</div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium truncate">{selectedReservation.customerName}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {selectedReservation.code} • {selectedReservation.reservationDate} • {formatTime(selectedReservation.reservationTime)}
                  </div>
                </div>
                <ReservationStatusBadge status={selectedReservation.status} />
              </div>
              <div className="text-sm text-muted-foreground space-y-1">
                <div>{selectedReservation.partySize} pessoas</div>
                <div>{selectedReservation.customerPhone || "Sem telefone"}</div>
                <div>{selectedReservationRoomName ? `Unidade: ${selectedReservationRoomName}` : "Sem unidade"}</div>
                <div>{selectedReservationTableName ? `Mesa: ${selectedReservationTableName}` : "Sem mesa"}</div>
                {selectedReservation.notes ? <div>{selectedReservation.notes}</div> : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedReservation.status !== "cancelled" &&
                selectedReservation.status !== "completed" &&
                selectedReservation.status !== "checked_in" &&
                !selectedReservation.tableId ? (
                  <Button variant="outline" onClick={() => onCheckIn(selectedReservation.id)}>
                    Chegou
                  </Button>
                ) : null}
                <Button variant="outline" onClick={() => onEdit(selectedReservation)}>
                  Editar
                </Button>
                {selectedReservation.status !== "cancelled" && selectedReservation.status !== "completed" ? (
                  <Button variant="outline" onClick={() => onCancel(selectedReservation.id)}>
                    Cancelar
                  </Button>
                ) : null}
                <Button variant="destructive" onClick={() => onDelete(selectedReservation.id)}>
                  Apagar
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/95 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.18)]">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Lista ({reservations.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {reservations.map(reservation => (
            <div
              key={reservation.id}
              className={`flex items-center justify-between gap-3 rounded-md border p-2 ${selectedReservationId === reservation.id ? "ring-2 ring-primary" : "hover:bg-muted/40 cursor-pointer"}`}
              onClick={() => onSelectReservation(reservation.id)}
            >
              <div className="min-w-0">
                <div className="font-medium truncate">
                  {formatTime(reservation.reservationTime)} • {reservation.customerName} ({reservation.partySize}p)
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {reservation.roomId ? `Unidade: ${roomNameById.get(reservation.roomId) || "?"}` : "Sem unidade"}
                  {reservation.code} • {reservation.status} • {reservation.tableId ? `Mesa: ${tableNameById.get(reservation.tableId) || "?"}` : "Sem mesa"}{" "}
                  {reservation.notes ? `• ${reservation.notes}` : ""}
                </div>
              </div>
              <div className="flex gap-2">
                {reservation.status !== "cancelled" ? (
                  <Button
                    variant="outline"
                    onClick={e => {
                      e.stopPropagation();
                      onCancel(reservation.id);
                    }}
                  >
                    Cancelar
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
          {!reservations.length ? (
            <EmptyState
              title="Sem reservas nesta data"
              description="A agenda aparece aqui quando houver reservas confirmadas ou pendentes para o dia selecionado."
              action={emptyAction}
            />
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}
