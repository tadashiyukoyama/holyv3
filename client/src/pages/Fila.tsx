import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { apiFetch } from "@/lib/api";
import { useRooms, useWaitlist } from "@/hooks/useApi";
import { EmptyState, MetricCard, PageHeader, SectionCard } from "@/components/page-chrome";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function Fila() {
  const { token } = useAuthLocal();
  const roomsQ = useRooms();
  const [roomId, setRoomId] = useState<string | null>(null);
  const q = useWaitlist(roomId);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ roomId: "", customerName: "", customerPhone: "", partySize: 2, notes: "" });

  useEffect(() => {
    if (roomId || !roomsQ.data?.rooms?.length) return;
    const defaultRoom = roomsQ.data.rooms.find((room: any) => room.houseKey === "jundiai") || roomsQ.data.rooms[0];
    if (defaultRoom?.id) {
      setRoomId(defaultRoom.id);
      setForm(current => ({ ...current, roomId: defaultRoom.id }));
    }
  }, [roomId, roomsQ.data]);

  async function create() {
    try {
      if (!form.roomId) {
        toast.error("Selecione a unidade");
        return;
      }
      await apiFetch("/api/waitlist", { method: "POST", token, body: { ...form, roomId: form.roomId, partySize: Number(form.partySize) } });
      toast.success("Adicionado");
      setOpen(false);
      setForm({ roomId: roomId || roomsQ.data?.rooms?.[0]?.id || "", customerName: "", customerPhone: "", partySize: 2, notes: "" });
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
  const activeQueue = useMemo(() => queue.filter((w: any) => w.status !== "cancelled" && w.status !== "seated"), [queue]);
  const waitingCount = useMemo(() => queue.filter((w: any) => w.status === "waiting").length, [queue]);
  const contactedCount = useMemo(() => queue.filter((w: any) => w.status === "contacted").length, [queue]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operacao diária"
        title="Fila de espera"
        description="Acompanhe quem chegou, quem ja foi contatado e quem ainda aguarda a proxima mesa."
        meta={`${activeQueue.length} ativos agora`}
        actions={
          <>
            <Select value={roomId || ""} onValueChange={value => setRoomId(value)}>
              <SelectTrigger className="w-[220px] rounded-xl">
                <SelectValue placeholder="Unidade" />
              </SelectTrigger>
              <SelectContent>
                {(roomsQ.data?.rooms || []).map((room: any) => (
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
        <MetricCard label="Contatados" value={contactedCount} hint="Em acompanhamento para alocacao." tone="emerald" />
      </div>

      <SectionCard
        title="Fila operacional"
        description="Clientes da fila com controles de contato e cancelamento."
        actions={<Badge className="rounded-full border border-border/70 bg-slate-100 text-slate-700">{activeQueue.length} visiveis</Badge>}
      >
        <div className="space-y-3">
          {q.isLoading ? <div className="text-sm text-muted-foreground">Carregando...</div> : null}

          {!q.isLoading && activeQueue.length ? (
            activeQueue.map((w: any) => (
              <div
                key={w.id}
                className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-background/80 p-4 shadow-sm transition-colors hover:bg-background md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="truncate font-medium text-foreground">
                      {w.customerName} ({w.partySize}p)
                    </div>
                    <Badge variant="secondary" className="rounded-full bg-slate-100 text-slate-700">
                      {w.status}
                    </Badge>
                  </div>
                  <div className="text-xs leading-5 text-muted-foreground">
                    {w.roomId ? `Unidade: ${roomsQ.data?.rooms?.find((room: any) => room.id === w.roomId)?.name || "?"} • ` : ""}
                    {w.customerPhone ? `${w.customerPhone}` : "Sem telefone"} {w.notes ? `• ${w.notes}` : ""}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 md:justify-end">
                  <Button variant="outline" onClick={() => setStatus(w.id, "contacted")}>
                    Contatado
                  </Button>
                  <Button variant="outline" onClick={() => cancel(w.id)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            ))
          ) : null}

          {!q.isLoading && !activeQueue.length ? (
            <EmptyState
              title="Sem clientes ativos na fila"
              description="Quando houver pessoas aguardando, elas aparecem aqui com as acoes rapidas de contato e cancelamento."
              action={<Button onClick={() => setOpen(true)}>Adicionar cliente</Button>}
            />
          ) : null}
        </div>
      </SectionCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo cliente na fila</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <div>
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
            <div>
              <Label>Nome</Label>
              <Input value={form.customerName} onChange={e => setForm(f => ({ ...f, customerName: e.target.value }))} />
            </div>
            <div>
              <Label>Telefone</Label>
              <Input value={form.customerPhone} onChange={e => setForm(f => ({ ...f, customerPhone: e.target.value }))} />
            </div>
            <div>
              <Label>Pessoas</Label>
              <Input type="number" value={form.partySize} onChange={e => setForm(f => ({ ...f, partySize: Number(e.target.value) }))} />
            </div>
            <div>
              <Label>Observacao</Label>
              <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={create} disabled={!form.customerName.trim()}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

