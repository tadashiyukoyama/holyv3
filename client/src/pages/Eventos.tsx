import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { apiFetch } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { EmptyState, MetricCard, PageHeader, SectionCard } from "@/components/page-chrome";

type EventFormState = {
  title: string;
  eventDate: string;
  houseKey: string;
  notes: string;
};

function buildEventForm(event?: any): EventFormState {
  return {
    title: event?.title || "",
    eventDate: event?.eventDate || "",
    houseKey: event?.houseKey || "",
    notes: event?.notes || "",
  };
}

const HOUSE_OPTIONS = [
  { value: "", label: "Global" },
  { value: "brewery", label: "Cervejaria Holy Water" },
  { value: "jundiai", label: "Holy Water Jundiai" },
  { value: "scs", label: "Holy Water Sao Caetano do Sul" },
];

function formatEventDate(value: string) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(date);
}

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function Eventos() {
  const { token } = useAuthLocal();
  const eventsQ = useQuery({
    queryKey: ["events"],
    queryFn: () => apiFetch<{ events: any[] }>("/api/events", { token }),
  });

  const [open, setOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"create" | "edit">("create");
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [form, setForm] = useState<EventFormState>(() => buildEventForm());
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  function openCreateDialog() {
    setDialogMode("create");
    setEditingEventId(null);
    setForm(buildEventForm());
    setOpen(true);
  }

  function openEditDialog(event: any) {
    setDialogMode("edit");
    setEditingEventId(event.id);
    setForm(buildEventForm(event));
    setOpen(true);
  }

  function closeDialog() {
    setOpen(false);
    setDialogMode("create");
    setEditingEventId(null);
    setForm(buildEventForm());
  }

  async function saveEvent() {
    const payload = {
      title: form.title.trim(),
      eventDate: form.eventDate,
      houseKey: form.houseKey || null,
      notes: form.notes.trim() || null,
    };

    try {
      if (dialogMode === "edit" && editingEventId) {
        await apiFetch(`/api/events/${editingEventId}`, { method: "PUT", token, body: payload });
        toast.success("Evento atualizado");
      } else {
        await apiFetch("/api/events", { method: "POST", token, body: payload });
        toast.success("Evento criado");
      }
      closeDialog();
      eventsQ.refetch();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function deleteEvent() {
    if (!deleteTarget) return;

    try {
      await apiFetch(`/api/events/${deleteTarget.id}`, { method: "DELETE", token });
      toast.success("Evento excluido");
      setDeleteTarget(null);
      eventsQ.refetch();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  const events = eventsQ.data?.events || [];
  const totalCount = events.length;
  const notesCount = useMemo(() => events.filter((event: any) => !!event.notes).length, [events]);
  const upcomingCount = useMemo(() => events.filter((event: any) => event.eventDate >= todayISO()).length, [events]);
  const nextEvent = useMemo(
    () => [...events].sort((a: any, b: any) => String(a.eventDate || "").localeCompare(String(b.eventDate || "")))[0] || null,
    [events]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Agenda e temporada"
        title="Eventos"
        description="Eventos do restaurante com ciclo completo de manutencao."
        meta={nextEvent ? `Proximo: ${formatEventDate(nextEvent.eventDate)}` : "Sem eventos programados"}
        actions={
          <>
            <Button variant="outline" className="rounded-xl" onClick={() => eventsQ.refetch()}>
              Atualizar
            </Button>
            <Button className="rounded-xl" onClick={openCreateDialog}>
              Novo evento
            </Button>
          </>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Eventos" value={totalCount} hint="Agenda cadastrada no sistema." tone="blue" />
        <MetricCard label="Com notas" value={notesCount} hint="Registros com contexto adicional." tone="amber" />
        <MetricCard label="Futuros" value={upcomingCount} hint="Eventos com data igual ou posterior a hoje." tone="emerald" />
        <MetricCard label="Próximo" value={nextEvent ? formatEventDate(nextEvent.eventDate) : "—"} hint={nextEvent?.title || "Nenhum item na agenda"} tone="rose" />
      </div>

      <SectionCard
        title="Lista"
        description="Cadastro, edicao e exclusao de eventos."
        actions={<Badge className="rounded-full border border-border/70 bg-slate-100 text-slate-700">{events.length} visiveis</Badge>}
      >
        <div className="space-y-3">
          {eventsQ.isLoading ? <div className="text-sm text-muted-foreground">Carregando...</div> : null}

          {!eventsQ.isLoading && events.length ? (
            <div className="space-y-3">
              {events.map((e: any) => (
                <div
                  key={e.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-background/80 p-4 shadow-sm transition-colors hover:bg-background md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="font-medium text-foreground">
                      {formatEventDate(e.eventDate)} • {e.title}
                    </div>
                    {e.houseKey ? <Badge className="rounded-full border border-border/70 bg-slate-100 text-slate-700">{HOUSE_OPTIONS.find(option => option.value === e.houseKey)?.label || e.houseKey}</Badge> : <Badge className="rounded-full border border-border/70 bg-slate-50 text-slate-500">Global</Badge>}
                    {e.notes ? <div className="text-xs leading-5 text-muted-foreground truncate">{e.notes}</div> : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => openEditDialog(e)}>
                      Editar
                    </Button>
                    <Button variant="outline" onClick={() => setDeleteTarget(e)}>
                      Excluir
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {!eventsQ.isLoading && !events.length ? (
            <EmptyState
              title="Nenhum evento cadastrado ainda"
              description="Crie a primeira entrada para manter a agenda administrativa organizada."
              action={<Button onClick={openCreateDialog}>Novo evento</Button>}
            />
          ) : null}
        </div>
      </SectionCard>

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir evento</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir {deleteTarget?.title || "este evento"}? Esta acao nao pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteTarget(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={deleteEvent}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={open} onOpenChange={nextOpen => (nextOpen ? setOpen(true) : closeDialog())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialogMode === "edit" ? "Editar evento" : "Novo evento"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <div>
              <Label>Titulo</Label>
              <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
            </div>
            <div>
              <Label>Data</Label>
              <Input type="date" value={form.eventDate} onChange={e => setForm(f => ({ ...f, eventDate: e.target.value }))} />
            </div>
            <div>
              <Label>Casa</Label>
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={form.houseKey}
                onChange={e => setForm(f => ({ ...f, houseKey: e.target.value }))}
              >
                {HOUSE_OPTIONS.map(option => (
                  <option key={option.value || "global"} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Notas</Label>
              <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>
              Cancelar
            </Button>
            <Button onClick={saveEvent} disabled={!form.title.trim() || !form.eventDate}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

