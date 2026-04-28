import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { apiFetch } from "@/lib/api";
import { useReservations, useRooms, useTables } from "@/hooks/useApi";
import { EmptyState, MetricCard, PageHeader } from "@/components/page-chrome";

type ReservationFormState = {
  roomId: string;
  reservationDate: string;
  customerName: string;
  customerPhone: string;
  reservationTime: string;
  partySize: number;
  notes: string;
};

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildReservationForm(reservationDate: string, roomId = ""): ReservationFormState {
  return {
    roomId,
    reservationDate,
    customerName: "",
    customerPhone: "",
    reservationTime: "20:00",
    partySize: 2,
    notes: "",
  };
}

function formatTime(value: string | null | undefined) {
  return String(value || "").slice(0, 5);
}

export default function Reservas() {
  const { token } = useAuthLocal();
  const roomsQ = useRooms();
  const [date, setDate] = useState(todayISO());
  const [roomId, setRoomId] = useState<string | null>(null);
  const resQ = useReservations(date, roomId);
  const tablesQ = useTables(roomId);

  const tableNameById = useMemo(
    () => new Map((tablesQ.data?.tables || []).map((t: any) => [t.id, t.name])),
    [tablesQ.data]
  );
  const roomNameById = useMemo(
    () => new Map((roomsQ.data?.rooms || []).map((room: any) => [room.id, room.name])),
    [roomsQ.data]
  );

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"create" | "edit">("create");
  const [editingReservationId, setEditingReservationId] = useState<string | null>(null);
  const [selectedReservationId, setSelectedReservationId] = useState<string | null>(null);
  const [form, setForm] = useState<ReservationFormState>(() => buildReservationForm(todayISO()));

  const reservations = resQ.data?.reservations || [];
  const selectedReservation = useMemo(
    () => reservations.find((r: any) => r.id === selectedReservationId) || null,
    [reservations, selectedReservationId]
  );
  const confirmedCount = useMemo(() => reservations.filter((r: any) => r.status === "confirmed").length, [reservations]);
  const checkedInCount = useMemo(() => reservations.filter((r: any) => r.status === "checked_in").length, [reservations]);
  const pendingCount = useMemo(() => reservations.filter((r: any) => r.status === "pending").length, [reservations]);
  const unassignedCount = useMemo(() => reservations.filter((r: any) => !r.tableId).length, [reservations]);
  const cancelledCount = useMemo(() => reservations.filter((r: any) => r.status === "cancelled").length, [reservations]);

  useEffect(() => {
    if (selectedReservationId && !selectedReservation && !resQ.isLoading && !resQ.isFetching) {
      setSelectedReservationId(null);
    }
  }, [resQ.isFetching, resQ.isLoading, selectedReservation, selectedReservationId]);

  useEffect(() => {
    if (roomId || !roomsQ.data?.rooms?.length) return;
    const defaultRoom = roomsQ.data.rooms.find((room: any) => room.houseKey === "jundiai") || roomsQ.data.rooms[0];
    if (defaultRoom?.id) {
      setRoomId(defaultRoom.id);
      setForm(current => ({ ...current, roomId: defaultRoom.id }));
    }
  }, [roomId, roomsQ.data]);

  function closeDialog(nextDate = date) {
    setDialogOpen(false);
    setDialogMode("create");
    setEditingReservationId(null);
    setForm(buildReservationForm(nextDate, roomId || roomsQ.data?.rooms?.[0]?.id || ""));
  }

  function openCreateDialog() {
    setDialogMode("create");
    setEditingReservationId(null);
    setForm(buildReservationForm(date, roomId || roomsQ.data?.rooms?.[0]?.id || ""));
    setDialogOpen(true);
  }

  function openEditDialog(reservation: any) {
    setDialogMode("edit");
    setEditingReservationId(reservation.id);
    setForm({
      roomId: reservation.roomId || roomId || roomsQ.data?.rooms?.[0]?.id || "",
      reservationDate: reservation.reservationDate || date,
      customerName: reservation.customerName || "",
      customerPhone: reservation.customerPhone || "",
      reservationTime: formatTime(reservation.reservationTime) || "20:00",
      partySize: Number(reservation.partySize || 2),
      notes: reservation.notes || "",
    });
    setDialogOpen(true);
  }

  async function saveReservation() {
    try {
      if (!form.roomId) {
        toast.error("Selecione a unidade");
        return;
      }
      const payload = {
        customerName: form.customerName.trim(),
        customerPhone: form.customerPhone.trim() || null,
        roomId: form.roomId,
        reservationDate: form.reservationDate,
        reservationTime: form.reservationTime,
        partySize: Number(form.partySize),
        notes: form.notes.trim() || null,
      };

      const shouldPreserveStatus = selectedReservation && ["cancelled", "completed", "no_show"].includes(selectedReservation.status);
      if (dialogMode === "edit" && editingReservationId) {
        const result = await apiFetch<{ reservation: any }>(`/api/reservations/${editingReservationId}`, {
          method: "PUT",
          token,
          body: shouldPreserveStatus ? { ...payload, status: selectedReservation.status } : payload,
        });
        toast.success("Reserva atualizada");
        const nextDate = form.reservationDate;
        if (nextDate !== date) {
          setDate(nextDate);
        } else {
          await resQ.refetch();
        }
        setSelectedReservationId(result.reservation?.id || editingReservationId);
        closeDialog(nextDate);
        return;
      }

      const result = await apiFetch<{ reservation: any }>("/api/reservations", {
        method: "POST",
        token,
        body: {
          ...payload,
          status: "pending",
        },
      });
      toast.success("Reserva criada");
      const nextDate = form.reservationDate;
      if (nextDate !== date) {
        setDate(nextDate);
      } else {
        await resQ.refetch();
      }
      setSelectedReservationId(result.reservation?.id || null);
      closeDialog(nextDate);
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function checkInReservation(id: string) {
    try {
      const result = await apiFetch<{ reservation: any }>(`/api/reservations/${id}/check-in`, {
        method: "POST",
        token,
        body: {},
      });
      toast.success("Chegada registrada");
      await resQ.refetch();
      setSelectedReservationId(result.reservation?.id || id);
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function cancelReservation(id: string) {
    try {
      await apiFetch(`/api/reservations/${id}/cancel`, { method: "POST", token });
      toast.success("Cancelada");
      await resQ.refetch();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function deleteReservation(id: string) {
    if (!window.confirm("Apagar esta reserva?")) return;

    try {
      await apiFetch(`/api/reservations/${id}`, { method: "DELETE", token });
      toast.success("Reserva apagada");
      if (selectedReservationId === id) {
        setSelectedReservationId(null);
      }
      await resQ.refetch();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  const selectedReservationTableName = selectedReservation?.tableId ? tableNameById.get(selectedReservation.tableId) : null;
  const selectedReservationRoomName = selectedReservation?.roomId ? roomNameById.get(selectedReservation.roomId) : null;

  return (
    <div className="space-y-6 overflow-x-hidden">
      <PageHeader
        eyebrow="Agenda operacional"
        title="Reservas"
      description="Criação e lista por data com decisão rápida de alocação."
        meta={`${date} • ${reservations.length} registros`}
        actions={
          <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-end">
            <div className="space-y-1">
              <Label className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Unidade</Label>
              <Select value={roomId || ""} onValueChange={value => setRoomId(value)}>
                <SelectTrigger className="w-full rounded-xl sm:w-[220px]">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {(roomsQ.data?.rooms || []).map((room: any) => (
                    <SelectItem key={room.id} value={room.id}>
                      {room.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Data</Label>
              <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full rounded-xl sm:w-[180px]" />
            </div>
            <Button variant="outline" className="rounded-xl sm:w-auto" onClick={() => resQ.refetch()}>
              Atualizar
            </Button>
            <Button className="rounded-xl sm:w-auto" onClick={openCreateDialog}>
              Criar reserva
            </Button>
          </div>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Reservas" value={reservations.length} hint="Agenda carregada para a data selecionada." tone="blue" />
        <MetricCard label="Confirmadas" value={confirmedCount} hint="Com mesa alocada." tone="emerald" />
        <MetricCard label="Chegadas" value={checkedInCount} hint="Aguardando alocação da mesa." tone="slate" />
        <MetricCard label="Pendentes" value={pendingCount} hint="Aguardando confirmação operacional." tone="amber" />
        <MetricCard label="Sem mesa" value={unassignedCount} hint="Ainda sem alocação nesta data." tone="rose" />
      </div>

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
                <Badge variant="secondary" className="rounded-full border border-border/70 bg-slate-100 text-slate-700 capitalize">
                  {selectedReservation.status}
                </Badge>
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
                  <Button variant="outline" onClick={() => checkInReservation(selectedReservation.id)}>
                    Chegou
                  </Button>
                ) : null}
                <Button variant="outline" onClick={() => openEditDialog(selectedReservation)}>
                  Editar
                </Button>
                {selectedReservation.status !== "cancelled" && selectedReservation.status !== "completed" ? (
                  <Button variant="outline" onClick={() => cancelReservation(selectedReservation.id)}>
                    Cancelar
                  </Button>
                ) : null}
                <Button variant="destructive" onClick={() => deleteReservation(selectedReservation.id)}>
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
          {reservations.map((r: any) => (
            <div
              key={r.id}
              className={`flex items-center justify-between gap-3 rounded-md border p-2 ${selectedReservationId === r.id ? "ring-2 ring-primary" : "hover:bg-muted/40 cursor-pointer"}`}
              onClick={() => setSelectedReservationId(r.id)}
            >
              <div className="min-w-0">
                <div className="font-medium truncate">
                  {formatTime(r.reservationTime)} • {r.customerName} ({r.partySize}p)
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {r.roomId ? `Unidade: ${roomNameById.get(r.roomId) || "?"}` : "Sem unidade"}
                  {r.code} • {r.status} • {r.tableId ? `Mesa: ${tableNameById.get(r.tableId) || "?"}` : "Sem mesa"} {r.notes ? `• ${r.notes}` : ""}
                </div>
              </div>
              <div className="flex gap-2">
                {r.status !== "cancelled" ? (
                  <Button
                    variant="outline"
                    onClick={e => {
                      e.stopPropagation();
                      cancelReservation(r.id);
                    }}
                  >
                    Cancelar
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
          {resQ.isLoading ? <div className="text-sm text-muted-foreground">Carregando...</div> : null}
          {!resQ.isLoading && !reservations.length ? (
            <EmptyState
              title="Sem reservas nesta data"
              description="A agenda aparece aqui quando houver reservas confirmadas ou pendentes para o dia selecionado."
              action={<Button onClick={openCreateDialog}>Criar reserva</Button>}
            />
          ) : null}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={nextOpen => (nextOpen ? setDialogOpen(true) : closeDialog())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialogMode === "edit" ? "Editar reserva" : "Nova reserva"}</DialogTitle>
            <DialogDescription>Atualize os dados da reserva e salve quando terminar.</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-2">
            <div className="col-span-2">
              <Label>Unidade</Label>
              <Select value={form.roomId} onValueChange={value => setForm(f => ({ ...f, roomId: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a unidade" />
                </SelectTrigger>
                <SelectContent>
                  {(roomsQ.data?.rooms || []).map((room: any) => (
                    <SelectItem key={room.id} value={room.id}>
                      {room.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label>Data</Label>
              <Input type="date" value={form.reservationDate} onChange={e => setForm(f => ({ ...f, reservationDate: e.target.value }))} />
            </div>
            <div className="col-span-2">
              <Label>Cliente</Label>
              <Input value={form.customerName} onChange={e => setForm(f => ({ ...f, customerName: e.target.value }))} />
            </div>
            <div className="col-span-2">
              <Label>Telefone</Label>
              <Input value={form.customerPhone} onChange={e => setForm(f => ({ ...f, customerPhone: e.target.value }))} />
            </div>
            <div>
              <Label>Hora</Label>
              <Input type="time" value={form.reservationTime} onChange={e => setForm(f => ({ ...f, reservationTime: e.target.value }))} />
            </div>
            <div>
              <Label>Pessoas</Label>
              <Input type="number" value={form.partySize} onChange={e => setForm(f => ({ ...f, partySize: Number(e.target.value) }))} />
            </div>
            <div className="col-span-2">
              <Label>Observacao</Label>
              <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => closeDialog()}>
              Fechar
            </Button>
            <Button onClick={saveReservation} disabled={!form.customerName.trim()}>
              {dialogMode === "edit" ? "Atualizar" : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

