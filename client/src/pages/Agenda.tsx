import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { EmptyState, MetricCard, PageHeader, SectionCard } from "@/components/page-chrome";
import { useEvents, useReservations, useRooms } from "@/hooks/useApi";

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function toDateAtNoon(iso: string) {
  return new Date(`${iso}T12:00:00`);
}

function toISODate(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDayLabel(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(toDateAtNoon(iso));
}

function formatTime(value: string | null | undefined) {
  return String(value || "").slice(0, 5);
}

function formatShortDate(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
  }).format(toDateAtNoon(iso));
}

function normalizeTitle(value: string) {
  return value.trim();
}

export default function Agenda() {
  const roomsQ = useRooms();
  const reservationsQ = useReservations();
  const eventsQ = useEvents();
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [month, setMonth] = useState(() => toDateAtNoon(todayISO()));

  const reservations = reservationsQ.data?.reservations || [];
  const events = eventsQ.data?.events || [];
  const roomNameById = useMemo(
    () => new Map((roomsQ.data?.rooms || []).map((room: any) => [room.id, room.name])),
    [roomsQ.data]
  );

  const agendaByDate = useMemo(() => {
    const map = new Map<string, { reservations: any[]; events: any[] }>();
    for (const reservation of reservations) {
      const key = reservation.reservationDate;
      if (!key) continue;
      const entry = map.get(key) || { reservations: [], events: [] };
      entry.reservations.push(reservation);
      map.set(key, entry);
    }
    for (const event of events) {
      const key = event.eventDate;
      if (!key) continue;
      const entry = map.get(key) || { reservations: [], events: [] };
      entry.events.push(event);
      map.set(key, entry);
    }
    return map;
  }, [events, reservations]);

  const busyDays = useMemo(() => Array.from(agendaByDate.keys()).map(day => toDateAtNoon(day)), [agendaByDate]);

  const selectedAgenda = agendaByDate.get(selectedDate) || { reservations: [], events: [] };
  const selectedReservations = [...selectedAgenda.reservations].sort((a: any, b: any) =>
    String(a.reservationTime || "").localeCompare(String(b.reservationTime || ""))
  );
  const selectedEvents = [...selectedAgenda.events].sort((a: any, b: any) =>
    String(a.title || "").localeCompare(String(b.title || ""))
  );

  const totalReservations = reservations.length;
  const totalEvents = events.length;
  const agendaDays = agendaByDate.size;
  const selectedCount = selectedReservations.length + selectedEvents.length;
  const hasAgenda = selectedCount > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Agenda operacional"
        title="Agenda"
        description="Visão global do dia: reservas e eventos no mesmo calendário central, com destaque automático nos dias que têm programação."
        meta={formatDayLabel(selectedDate)}
        actions={
          <>
            <Button variant="outline" className="rounded-xl" onClick={() => setSelectedDate(todayISO())}>
              Hoje
            </Button>
          </>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Dias com agenda" value={agendaDays} hint="Datas com reservas ou eventos." tone="blue" />
        <MetricCard label="Reservas" value={totalReservations} hint="Agenda operacional do restaurante." tone="emerald" />
        <MetricCard label="Eventos" value={totalEvents} hint="Programações da casa." tone="amber" />
        <MetricCard label="Itens do dia" value={selectedCount} hint={selectedDate} tone="rose" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(360px,0.8fr)]">
        <Card className="border-border/70 bg-card/95 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.18)]">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Calendário da agenda</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-border/70 bg-background/80 p-4 shadow-sm">
              <Calendar
                mode="single"
                selected={toDateAtNoon(selectedDate)}
                onSelect={day => {
                  if (!day) return;
                  setSelectedDate(toISODate(day));
                  setMonth(day);
                }}
                month={month}
                onMonthChange={setMonth}
                className="w-full justify-center rounded-xl border border-border/70 bg-background p-4 [--cell-size:--spacing(11)]"
                modifiers={{ hasAgenda: busyDays }}
                modifiersClassNames={{
                  hasAgenda: "font-bold text-foreground underline decoration-primary/50 decoration-2 underline-offset-4",
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="secondary" className="rounded-full bg-slate-100 text-slate-700">
                Dias com programação em negrito
              </Badge>
              <span>Toque em uma data para abrir o detalhe do dia.</span>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <SectionCard
            title="Detalhe do dia"
            description={`O que está programado para ${formatDayLabel(selectedDate)}.`}
            actions={<Badge className="rounded-full border border-border/70 bg-slate-100 text-slate-700">{selectedCount} itens</Badge>}
          >
            {hasAgenda ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Reservas</div>
                  <div className="space-y-2">
                    {selectedReservations.map((reservation: any) => (
                      <div key={reservation.id} className="rounded-2xl border border-border/70 bg-background/80 p-3 shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate font-medium text-foreground">
                              {formatTime(reservation.reservationTime)} • {reservation.customerName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {reservation.roomId ? `Unidade: ${roomNameById.get(reservation.roomId) || "Sem unidade"}` : "Unidade: Sem unidade"}
                              {reservation.partySize} pessoas • {reservation.code}
                              {reservation.tableId ? ` • Mesa ${reservation.tableId}` : " • sem mesa"}
                            </div>
                          </div>
                          <Badge variant="outline" className="rounded-full capitalize">
                            {reservation.status}
                          </Badge>
                        </div>
                        {reservation.notes ? <div className="mt-2 text-xs leading-5 text-muted-foreground">{reservation.notes}</div> : null}
                      </div>
                    ))}
                    {!selectedReservations.length ? (
                      <div className="text-sm text-muted-foreground">Nenhuma reserva neste dia.</div>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Eventos</div>
                  <div className="space-y-2">
                    {selectedEvents.map((event: any) => (
                      <div key={event.id} className="rounded-2xl border border-border/70 bg-background/80 p-3 shadow-sm">
                        <div className="font-medium text-foreground">{normalizeTitle(event.title)}</div>
                        <div className="text-xs text-muted-foreground">{formatShortDate(event.eventDate)}</div>
                        {event.notes ? <div className="mt-2 text-xs leading-5 text-muted-foreground">{event.notes}</div> : null}
                      </div>
                    ))}
                    {!selectedEvents.length ? (
                      <div className="text-sm text-muted-foreground">Nenhum evento neste dia.</div>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : (
              <EmptyState
                title="Nada programado para esta data"
                description="Quando houver reservas ou eventos, eles aparecem aqui na mesma visão do dia."
              />
            )}
          </SectionCard>

          <SectionCard
            title="Legenda"
            description="A agenda mostra a programação sem substituir as telas de Reservas e Eventos."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-border/70 bg-background/80 p-3 text-sm shadow-sm">
                <div className="font-medium text-foreground">Reservas</div>
                <div className="mt-1 text-xs leading-5 text-muted-foreground">Compõem os dias em negrito e abrem no detalhe do calendário.</div>
              </div>
              <div className="rounded-2xl border border-border/70 bg-background/80 p-3 text-sm shadow-sm">
                <div className="font-medium text-foreground">Eventos</div>
                <div className="mt-1 text-xs leading-5 text-muted-foreground">Entram no mesmo dia da agenda e aparecem junto das reservas.</div>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

