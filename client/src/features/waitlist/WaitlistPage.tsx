import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MetricCard, PageHeader } from "@/components/page-chrome";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { useRooms, useWaitlist } from "@/hooks/useApi";
import { apiFetch } from "@/lib/api";
import { WaitlistForm } from "./WaitlistForm";
import { WaitlistList } from "./WaitlistList";
import type { WaitlistFormState, WaitlistRecord, WaitlistRoom } from "./types";

function createWaitlistForm(roomId: string): WaitlistFormState {
  return {
    roomId,
    customerName: "",
    customerPhone: "",
    partySize: 2,
    notes: "",
  };
}

function getDefaultRoom(rooms: WaitlistRoom[]) {
  return rooms.find(room => room.houseKey === "jundiai") || rooms[0] || null;
}

export function WaitlistPage() {
  const { token } = useAuthLocal();
  const roomsQ = useRooms();
  const [roomId, setRoomId] = useState<string | null>(null);
  const q = useWaitlist(roomId);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<WaitlistFormState>(() => createWaitlistForm(""));

  const rooms = roomsQ.data?.rooms || [];

  useEffect(() => {
    if (roomId || !rooms.length) return;
    const defaultRoom = getDefaultRoom(rooms);
    if (defaultRoom?.id) {
      setRoomId(defaultRoom.id);
      setForm(current => ({ ...current, roomId: defaultRoom.id }));
    }
  }, [roomId, rooms]);

  async function create() {
    try {
      if (!form.roomId) {
        toast.error("Selecione a unidade");
        return;
      }
      await apiFetch("/api/waitlist", {
        method: "POST",
        token,
        body: { ...form, roomId: form.roomId, partySize: Number(form.partySize) },
      });
      toast.success("Adicionado");
      setOpen(false);
      setForm(createWaitlistForm(roomId || rooms[0]?.id || ""));
      q.refetch();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function setStatus(id: string, status: string) {
    try {
      await apiFetch(`/api/waitlist/${id}`, { method: "PUT", token, body: { status } });
      q.refetch();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function cancel(id: string) {
    try {
      await apiFetch(`/api/waitlist/${id}/cancel`, { method: "POST", token });
      q.refetch();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  const queue = q.data?.waitlist || [];
  const activeQueue = useMemo(() => queue.filter((entry: WaitlistRecord) => entry.status !== "cancelled" && entry.status !== "seated"), [queue]);
  const waitingCount = useMemo(() => queue.filter((entry: WaitlistRecord) => entry.status === "waiting").length, [queue]);
  const contactedCount = useMemo(() => queue.filter((entry: WaitlistRecord) => entry.status === "contacted").length, [queue]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operação diária"
        title="Fila de espera"
        description="Acompanhe quem chegou, quem já foi contatado e quem ainda aguarda a próxima mesa."
        meta={`${activeQueue.length} ativos agora`}
        actions={
          <>
            <Select value={roomId || ""} onValueChange={value => setRoomId(value)}>
              <SelectTrigger className="w-[220px] rounded-xl">
                <SelectValue placeholder="Unidade" />
              </SelectTrigger>
              <SelectContent>
                {rooms.map((room: WaitlistRoom) => (
                  <SelectItem key={room.id} value={room.id}>
                    {room.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" className="rounded-xl" onClick={() => q.refetch()}>
              Atualizar
            </Button>
            <Button className="rounded-xl" onClick={() => setOpen(true)}>
              Adicionar cliente
            </Button>
          </>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Fila total" value={queue.length} hint="Registros atuais na lista de espera." tone="slate" />
        <MetricCard label="Ativos" value={activeQueue.length} hint="Ainda aguardando ou em contato." tone="blue" />
        <MetricCard label="Aguardando" value={waitingCount} hint="Na etapa inicial da fila." tone="amber" />
        <MetricCard label="Contatados" value={contactedCount} hint="Em acompanhamento para alocação." tone="emerald" />
      </div>

      <WaitlistList
        entries={activeQueue}
        rooms={rooms}
        isLoading={q.isLoading}
        onMarkContacted={id => setStatus(id, "contacted")}
        onCancel={cancel}
        onAddClient={() => setOpen(true)}
      />

      <WaitlistForm open={open} onOpenChange={setOpen} rooms={rooms} form={form} setForm={setForm} onSave={create} />
    </div>
  );
}

export default WaitlistPage;
