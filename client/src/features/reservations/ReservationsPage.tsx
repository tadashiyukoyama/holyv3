import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { useReservations, useRooms, useTables } from "@/hooks/useApi";
import { apiFetch } from "@/lib/api";
import { ReservationForm } from "./ReservationForm";
import { ReservationList } from "./ReservationList";
import { ReservationMetrics } from "./ReservationMetrics";
import type { ReservationFormState, ReservationRecord } from "./types";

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

export default function ReservationsPage() {
  const { token } = useAuthLocal();
  const roomsQ = useRooms();
  const [date, setDate] = useState(todayISO());
  const [roomId, setRoomId] = useState<string | null>(null);
  const resQ = useReservations(date, roomId);
  const tablesQ = useTables(roomId);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"create" | "edit">("create");
  const [editingReservationId, setEditingReservationId] = useState<string | null>(null);
  const [selectedReservationId, setSelectedReservationId] = useState<string | null>(null);
  const [form, setForm] = useState<ReservationFormState>(() => buildReservationForm(todayISO()));

  const rooms = roomsQ.data?.rooms || [];
  const reservations = resQ.data?.reservations || [];

  const tableNameById = useMemo(
    () => new Map((tablesQ.data?.tables || []).map((table: any) => [table.id, table.name])),
    [tablesQ.data]
  );
  const roomNameById = useMemo(
    () => new Map(rooms.map((room: any) => [room.id, room.name])),
    [rooms]
  );

  const selectedReservation = useMemo(
    () => reservations.find((reservation: ReservationRecord) => reservation.id === selectedReservationId) || null,
    [reservations, selectedReservationId]
  );
  const selectedReservationTableName = selectedReservation?.tableId ? tableNameById.get(selectedReservation.tableId) : null;
  const selectedReservationRoomName = selectedReservation?.roomId ? roomNameById.get(selectedReservation.roomId) : null;

  const confirmedCount = useMemo(() => reservations.filter((reservation: ReservationRecord) => reservation.status === "confirmed").length, [reservations]);
  const checkedInCount = useMemo(() => reservations.filter((reservation: ReservationRecord) => reservation.status === "checked_in").length, [reservations]);
  const pendingCount = useMemo(() => reservations.filter((reservation: ReservationRecord) => reservation.status === "pending").length, [reservations]);
  const unassignedCount = useMemo(() => reservations.filter((reservation: ReservationRecord) => !reservation.tableId).length, [reservations]);

  useEffect(() => {
    if (selectedReservationId && !selectedReservation && !resQ.isLoading && !resQ.isFetching) {
      setSelectedReservationId(null);
    }
  }, [resQ.isFetching, resQ.isLoading, selectedReservation, selectedReservationId]);

  useEffect(() => {
    if (roomId || !rooms.length) return;
    const defaultRoom = rooms.find((room: any) => room.houseKey === "jundiai") || rooms[0];
    if (defaultRoom?.id) {
      setRoomId(defaultRoom.id);
      setForm(current => ({ ...current, roomId: defaultRoom.id }));
    }
  }, [roomId, rooms]);

  function closeDialog(nextDate = date) {
    setDialogOpen(false);
    setDialogMode("create");
    setEditingReservationId(null);
    setForm(buildReservationForm(nextDate, roomId || rooms[0]?.id || ""));
  }

  function openCreateDialog() {
    setDialogMode("create");
    setEditingReservationId(null);
    setForm(buildReservationForm(date, roomId || rooms[0]?.id || ""));
    setDialogOpen(true);
  }

  function openEditDialog(reservation: ReservationRecord) {
    setDialogMode("edit");
    setEditingReservationId(reservation.id);
    setForm({
      roomId: reservation.roomId || roomId || rooms[0]?.id || "",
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
        const result = await apiFetch<{ reservation: ReservationRecord }>(`/api/reservations/${editingReservationId}`, {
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

      const result = await apiFetch<{ reservation: ReservationRecord }>("/api/reservations", {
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
      const result = await apiFetch<{ reservation: ReservationRecord }>(`/api/reservations/${id}/check-in`, {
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

  if (roomsQ.isLoading) {
    return <div className="p-6">Carregando...</div>;
  }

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
                  {rooms.map((room: any) => (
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

      <ReservationMetrics
        reservationsCount={reservations.length}
        confirmedCount={confirmedCount}
        checkedInCount={checkedInCount}
        pendingCount={pendingCount}
        unassignedCount={unassignedCount}
      />

      <ReservationList
        reservations={reservations}
        selectedReservationId={selectedReservationId}
        selectedReservation={selectedReservation}
        selectedReservationRoomName={selectedReservationRoomName}
        selectedReservationTableName={selectedReservationTableName}
        roomNameById={roomNameById}
        tableNameById={tableNameById}
        formatTime={formatTime}
        onSelectReservation={id => setSelectedReservationId(id)}
        onEdit={openEditDialog}
        onCheckIn={checkInReservation}
        onCancel={cancelReservation}
        onDelete={deleteReservation}
        emptyAction={<Button onClick={openCreateDialog}>Criar reserva</Button>}
      />

      <ReservationForm
        open={dialogOpen}
        mode={dialogMode}
        rooms={rooms}
        form={form}
        setForm={setForm}
        onOpenChange={nextOpen => (nextOpen ? setDialogOpen(true) : closeDialog())}
        onSave={saveReservation}
      />
    </div>
  );
}
