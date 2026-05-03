import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, MetricCard, PageHeader, SectionCard } from "@/components/page-chrome";
import { useMessagingAlerts, useMessagingStatus, useReservations, useRooms, useTables, useWaitlist } from "@/hooks/useApi";
import { apiFetch } from "@/lib/api";
import { formatBusinessDateLabel, toBusinessISODate } from "@shared/businessDate";
import {
  buildHealthCards,
  buildMessagingCards,
  buildOperationalAlerts,
  buildReservationCounts,
  type OperationalAlert,
  type OperationalMessagingAlert,
  type OperationalMessagingDiagnostic,
  type OperationalReservation,
} from "@shared/operationalDashboard";
import { Link } from "wouter";

type HealthResponse = {
  ok?: boolean;
  ready?: boolean;
  live?: boolean;
  db?: boolean;
  startup?: {
    phase?: string;
    migrationMode?: string;
    error?: string | null;
  } | null;
  error?: string | null;
};

function formatClock(value?: string | null) {
  const text = String(value || "").trim();
  return text.slice(0, 5) || "--:--";
}

function formatDateTimeLabel(value?: string | Date | null) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function reservationStatusLabel(status?: string | null) {
  switch (String(status || "").toLowerCase()) {
    case "confirmed":
      return "Confirmada";
    case "checked_in":
      return "Check-in";
    case "seated":
      return "Sentado";
    case "completed":
      return "Concluida";
    case "cancelled":
      return "Cancelada";
    case "no_show":
      return "No show";
    case "pending":
    default:
      return "Pendente";
  }
}

function reservationStatusTone(status?: string | null) {
  switch (String(status || "").toLowerCase()) {
    case "confirmed":
      return "border-sky-200 bg-sky-50 text-sky-700";
    case "checked_in":
    case "seated":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "completed":
      return "border-slate-200 bg-slate-50 text-slate-700";
    case "cancelled":
    case "no_show":
      return "border-rose-200 bg-rose-50 text-rose-700";
    case "pending":
    default:
      return "border-amber-200 bg-amber-50 text-amber-700";
  }
}

function alertTone(alert: OperationalAlert["severity"]) {
  switch (alert) {
    case "critical":
      return "border-rose-200 bg-rose-50 text-rose-700";
    case "warn":
      return "border-amber-200 bg-amber-50 text-amber-700";
    default:
      return "border-slate-200 bg-slate-50 text-slate-700";
  }
}

function originLabel(origin: OperationalAlert["origin"]) {
  switch (origin) {
    case "health":
      return "Saude";
    case "reservation":
      return "Reserva";
    case "channel":
      return "Canal";
    case "outbox":
      return "Outbox";
    case "messaging":
      return "Messaging";
    default:
      return origin;
  }
}

function ChannelDiagnosticCard({ diagnostic }: { diagnostic: OperationalMessagingDiagnostic }) {
  const readyTone = diagnostic.ready ? "emerald" : diagnostic.liveStatus === "disabled" ? "rose" : "amber";
  const failedCount = Number(diagnostic.delivery?.failedCount ?? 0);
  const queuedCount = Number(diagnostic.delivery?.queuedCount ?? 0);
  const missingKeys = diagnostic.missingKeys ?? [];

  return (
    <div className="rounded-2xl border border-border/70 bg-background/85 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="truncate text-sm font-medium text-foreground">{diagnostic.name}</div>
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{diagnostic.liveStatus}</div>
        </div>
        <Badge
          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.18em] ${
            readyTone === "emerald"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : readyTone === "rose"
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-amber-200 bg-amber-50 text-amber-700"
          }`}
        >
          {diagnostic.ready ? "Pronto" : diagnostic.status}
        </Badge>
      </div>

      <div className="mt-3 grid gap-2 text-xs leading-5 text-muted-foreground">
        <div className="flex items-center justify-between gap-3">
          <span>Status</span>
          <span className="font-medium text-foreground">{diagnostic.status}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span>Outbox</span>
          <span className="font-medium text-foreground">
            {failedCount} falhas - {queuedCount} fila
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span>Ultimo movimento</span>
          <span className="font-medium text-foreground">
            {formatDateTimeLabel(diagnostic.lastMessageAt ?? diagnostic.lastIncomingAt ?? diagnostic.lastOutgoingAt) || "--"}
          </span>
        </div>
        {missingKeys.length ? (
          <div className="rounded-xl border border-dashed border-border/70 bg-muted/35 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
            Faltam: {missingKeys.join(", ")}
          </div>
        ) : null}
        {diagnostic.delivery?.lastProviderError || diagnostic.delivery?.lastFailureReason ? (
          <div className="rounded-xl border border-dashed border-border/70 bg-muted/35 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
            Erro recente: {diagnostic.delivery?.lastProviderError || diagnostic.delivery?.lastFailureReason}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ReservationCard({
  reservation,
  roomName,
}: {
  reservation: OperationalReservation;
  roomName: string | null;
}) {
  const partySize = Number(reservation.partySize ?? 0);
  const isLarge = partySize >= 10;
  const needsAttention = isLarge || (["pending", "confirmed", "checked_in"].includes(String(reservation.status || "").toLowerCase()) && !reservation.tableId);

  return (
    <div className="rounded-2xl border border-border/70 bg-background/85 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-sm font-semibold text-foreground">
              {formatClock(reservation.reservationTime)} - {reservation.customerName || "Sem nome"}
            </div>
            <Badge variant="outline" className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.18em] ${reservationStatusTone(reservation.status)}`}>
              {reservationStatusLabel(reservation.status)}
            </Badge>
            {isLarge ? <Badge className="rounded-full bg-amber-100 text-amber-800">Grupo grande</Badge> : null}
            {!reservation.tableId ? <Badge variant="secondary" className="rounded-full">Sem mesa</Badge> : null}
            {needsAttention ? <Badge className="rounded-full bg-sky-100 text-sky-800">Atencao</Badge> : null}
          </div>
          <div className="text-xs leading-5 text-muted-foreground">
            {roomName ? `Sala: ${roomName}` : "Sala nao informada"} - {partySize} pessoas
            {reservation.code ? ` - ${reservation.code}` : ""}
          </div>
        </div>
        <div className="text-right text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          {reservation.roomId ? "Hoje" : "Hoje"}
        </div>
      </div>
      {reservation.notes ? <p className="mt-3 text-xs leading-5 text-muted-foreground">{reservation.notes}</p> : null}
    </div>
  );
}

function OperationalAlertCard({ alert }: { alert: OperationalAlert }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-background/85 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.18em] ${alertTone(alert.severity)}`}>
              {alert.severity}
            </Badge>
            <Badge variant="secondary" className="rounded-full">
              {originLabel(alert.origin)}
            </Badge>
          </div>
          <div className="text-sm font-semibold text-foreground">{alert.title}</div>
          <p className="text-xs leading-5 text-muted-foreground">{alert.message}</p>
        </div>
        <div className="text-right text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          {formatDateTimeLabel(alert.createdAt) || "--"}
        </div>
      </div>
      {alert.detail ? <div className="mt-3 text-xs leading-5 text-muted-foreground">Ref: {alert.detail}</div> : null}
    </div>
  );
}

export default function Dashboard() {
  const date = toBusinessISODate();
  const roomsQ = useRooms();
  const tablesQ = useTables();
  const reservationsQ = useReservations(date);
  const waitlistQ = useWaitlist();
  const messagingStatusQ = useMessagingStatus();
  const alertsQ = useMessagingAlerts(12);
  const healthQ = useQuery({
    queryKey: ["dashboard-health"],
    queryFn: () => apiFetch<HealthResponse>("/api/health"),
    staleTime: 5000,
    refetchInterval: 15000,
    refetchIntervalInBackground: true,
  });

  const rooms = roomsQ.data?.rooms || [];
  const reservations = (reservationsQ.data?.reservations || []) as OperationalReservation[];
  const waitlist = waitlistQ.data?.waitlist || [];
  const tables = tablesQ.data?.tables || [];
  const messagingStatus = messagingStatusQ.data ?? null;
  const roomNameById = useMemo(
    () => new Map(rooms.map((room: any) => [room.id, room.name])),
    [rooms]
  );

  const reservationCounts = useMemo(() => buildReservationCounts(reservations), [reservations]);
  const dashboardState = useMemo(
    () =>
      buildOperationalAlerts({
        health: healthQ.data ?? null,
        reservations,
        diagnostics: (messagingStatus?.diagnostics || []) as OperationalMessagingDiagnostic[],
        alerts: (alertsQ.data?.alerts || []) as OperationalMessagingAlert[],
        counts: messagingStatus?.counts ?? null,
      }),
    [alertsQ.data, healthQ.data, messagingStatus, reservations]
  );
  const healthCards = useMemo(() => buildHealthCards(healthQ.data ?? null), [healthQ.data]);
  const messagingCards = useMemo(
    () =>
      buildMessagingCards({
        counts: messagingStatus?.counts ?? null,
        diagnostics: (messagingStatus?.diagnostics || []) as OperationalMessagingDiagnostic[],
        alerts: dashboardState.alerts.map(alert => ({
          id: alert.id,
          alertType: alert.origin,
          severity: alert.severity,
          title: alert.title,
          message: alert.message,
          deliveryChannel: alert.origin,
          reservationId: alert.reservationId ?? null,
          conversationId: alert.conversationId ?? null,
          status: "open",
          createdAt: alert.createdAt,
        })),
      }),
    [dashboardState.alerts, messagingStatus]
  );

  const activeWaitlist = waitlist.filter((item: any) => !["cancelled", "seated"].includes(String(item.status || "").toLowerCase())).length;
  const activeTables = tables.filter((table: any) => table?.isActive).length;
  const readyChannels = dashboardState.statusSummary.readyChannels;
  const totalChannels = dashboardState.statusSummary.totalChannels;
  const alertCount = dashboardState.alerts.length;
  const reservationsSorted = [...reservations].sort((a, b) => String(a.reservationTime || "").localeCompare(String(b.reservationTime || "")));
  const diagnostics = (messagingStatus?.diagnostics || []) as OperationalMessagingDiagnostic[];

  const queries = [roomsQ, tablesQ, reservationsQ, waitlistQ, messagingStatusQ, alertsQ, healthQ];
  const hasError = queries.some(query => query.isError);
  const firstError = queries.find(query => query.isError)?.error;
  const isInitialLoading = queries.some(query => query.isLoading || (query.isFetching && query.data === undefined));
  const errorMessage = firstError instanceof Error ? firstError.message : "Nao foi possivel carregar o dashboard operacional.";

  useEffect(() => {
    const timer = window.setInterval(() => {
      void Promise.allSettled([
        roomsQ.refetch(),
        tablesQ.refetch(),
        reservationsQ.refetch(),
        waitlistQ.refetch(),
        messagingStatusQ.refetch(),
        alertsQ.refetch(),
        healthQ.refetch(),
      ]);
    }, 15000);

    return () => window.clearInterval(timer);
  }, [alertsQ.refetch, healthQ.refetch, messagingStatusQ.refetch, reservationsQ.refetch, roomsQ.refetch, tablesQ.refetch, waitlistQ.refetch]);

  async function refreshAll() {
    await Promise.allSettled([
      roomsQ.refetch(),
      tablesQ.refetch(),
      reservationsQ.refetch(),
      waitlistQ.refetch(),
      messagingStatusQ.refetch(),
      alertsQ.refetch(),
      healthQ.refetch(),
    ]);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operacao viva"
        title="Dashboard operacional"
        description="Reservas do dia, saude da plataforma e alertas ativos em uma unica tela."
        meta={`Hoje - ${formatBusinessDateLabel()} - atualizacao automatica a cada 15s`}
        actions={
          <>
            <Button variant="outline" className="rounded-xl" onClick={() => void refreshAll()}>
              Atualizar
            </Button>
            <Button asChild variant="outline" className="rounded-xl">
              <Link href="/mesas">Abrir mesas</Link>
            </Button>
            <Button asChild className="rounded-xl">
              <Link href="/atendimento">Abrir atendimento</Link>
            </Button>
          </>
        }
      />

      <Card className="relative overflow-hidden border-border/70 bg-gradient-to-br from-white via-white to-slate-50/80 shadow-[0_20px_60px_-35px_rgba(15,23,42,0.22)]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(59,130,246,0.11),transparent_28%),radial-gradient(circle_at_bottom_left,rgba(14,165,233,0.06),transparent_22%)]" />
        <CardContent className="relative grid gap-6 p-6 lg:grid-cols-[1.15fr_0.85fr] lg:p-8">
          <div className="space-y-4">
            <Badge variant="secondary" className="w-fit rounded-full border border-primary/10 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
              Painel em tempo real
            </Badge>
            <div className="space-y-2">
              <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                O gerente ve agora o que esta cheio, o que esta parado e o que pede acao.
              </h2>
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
                A tela prioriza reservas do dia, saude operacional e alertas reais vindos das fontes existentes do app.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild className="rounded-xl">
                <Link href="/reservas">Ver reservas</Link>
              </Button>
              <Button asChild variant="outline" className="rounded-xl">
                <Link href="/configuracoes">Abrir configuracoes</Link>
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 pt-2 text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
              <span className="rounded-full border border-border/70 bg-white/80 px-3 py-1">Mesas {activeTables}</span>
              <span className="rounded-full border border-border/70 bg-white/80 px-3 py-1">Reservas {reservationCounts.total}</span>
              <span className="rounded-full border border-border/70 bg-white/80 px-3 py-1">Fila {activeWaitlist}</span>
              <span className="rounded-full border border-border/70 bg-white/80 px-3 py-1">Canais {readyChannels}/{totalChannels}</span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <MetricCard label="Reservas hoje" value={reservationCounts.total} hint="Programacao do dia corrente." tone="blue" />
            <MetricCard label="Em atencao" value={reservationCounts.attention} hint="Grupos grandes ou sem mesa." tone="amber" />
            <MetricCard label="Fila ativa" value={activeWaitlist} hint="Clientes aguardando alocacao." tone="emerald" />
            <MetricCard label="Alertas vivos" value={alertCount} hint="Sinalizacoes operacionais abertas." tone="rose" />
          </div>
        </CardContent>
      </Card>

      {isInitialLoading && !hasError ? (
        <Card className="border-border/70 bg-card/95 shadow-[0_12px_35px_-24px_rgba(15,23,42,0.22)]">
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="text-sm font-medium text-foreground">Carregando dashboard operacional</div>
              <div className="text-sm leading-6 text-muted-foreground">
                Buscando reservas, saude, canais e alertas nas fontes existentes.
              </div>
            </div>
            <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Atualizando dados</div>
          </CardContent>
        </Card>
      ) : null}

      {hasError ? (
        <Card className="border-border/70 bg-card/95 shadow-[0_12px_35px_-24px_rgba(15,23,42,0.22)]">
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="text-sm font-medium text-foreground">Nao foi possivel carregar todas as fontes do dashboard</div>
              <div className="text-sm leading-6 text-muted-foreground">{errorMessage}</div>
            </div>
            <Button variant="outline" className="rounded-xl" onClick={() => void refreshAll()}>
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <SectionCard
        title="Reservas do Dia"
        description={`Agenda do dia em Sao Paulo para ${formatBusinessDateLabel()}.`}
        actions={<Badge className="rounded-full border border-border/70 bg-slate-100 text-slate-700">{reservationCounts.total} reservas</Badge>}
      >
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            <MetricCard label="Confirmadas" value={reservationCounts.confirmed} hint="Reservas ja confirmadas." tone="emerald" compact />
            <MetricCard label="Pendentes" value={reservationCounts.pending} hint="Ainda aguardando conclusao." tone="amber" compact />
            <MetricCard label="Check-in" value={reservationCounts.checkedIn} hint="Clientes que ja chegaram." tone="blue" compact />
            <MetricCard label="Grandes grupos" value={reservationCounts.largeGroups} hint="Reservas com 10 pessoas ou mais." tone="rose" compact />
            <MetricCard label="Sem mesa" value={reservationCounts.unassigned} hint="Aguardando alocacao." tone="slate" compact />
          </div>

          {reservationsSorted.length ? (
            <div className="space-y-3">
              {reservationsSorted.map((reservation: OperationalReservation) => (
                <ReservationCard
                  key={reservation.id}
                  reservation={reservation}
                  roomName={reservation.roomId ? roomNameById.get(reservation.roomId) || null : null}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="Nenhuma reserva para hoje"
              description="Quando houver reserva no dia, ela aparece aqui com status e alerta de atencao se precisar."
            />
          )}
        </div>
      </SectionCard>

      <SectionCard
        title="Status Operacional"
        description="Saude do app, do banco, dos canais e do fluxo de entrega sem expor secrets ou config sensivel."
        actions={<Badge className="rounded-full border border-border/70 bg-slate-100 text-slate-700">{readyChannels}/{totalChannels} canais prontos</Badge>}
      >
        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {healthCards.map(card => (
              <MetricCard key={card.key} label={card.label} value={card.value} hint={card.hint} tone={card.tone} compact />
            ))}
            {messagingCards.map(card => (
              <MetricCard key={card.key} label={card.label} value={card.value} hint={card.hint} tone={card.tone} compact />
            ))}
          </div>

          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Diagnostico por canal</div>
            {diagnostics.length ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {diagnostics.map(diagnostic => (
                  <ChannelDiagnosticCard key={diagnostic.code} diagnostic={diagnostic} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="Nenhum canal configurado"
                description="Quando os canais existirem, este bloco mostra readiness, erros e outbox por canal."
              />
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Alertas"
        description="Alerta vivo e recente a partir das fontes existentes no runtime."
        actions={<Badge className="rounded-full border border-border/70 bg-slate-100 text-slate-700">{dashboardState.alerts.length} abertos</Badge>}
      >
        {dashboardState.alerts.length ? (
          <div className="space-y-3">
            {dashboardState.alerts.map(alert => (
              <OperationalAlertCard key={alert.id} alert={alert} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Nenhum alerta aberto"
            description="Quando houver reserva grande, canal com erro, conversa que pede humano ou falha de outbox, o painel mostra aqui."
          />
        )}
      </SectionCard>

      <SectionCard title="Atalhos" description="Entrada rapida para as telas que a operacao usa o dia inteiro.">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Link
            href="/mesas"
            className="group block rounded-2xl border border-border/70 bg-gradient-to-br from-white to-slate-50 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_45px_-28px_rgba(15,23,42,0.24)]"
          >
            <div className="space-y-2">
              <div className="text-sm font-medium text-foreground transition-colors group-hover:text-primary">Mesas</div>
              <div className="text-xs leading-5 text-muted-foreground">Mover, agrupar e acompanhar o salao em tempo real.</div>
            </div>
          </Link>
          <Link
            href="/agenda"
            className="group block rounded-2xl border border-border/70 bg-gradient-to-br from-white to-slate-50 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_45px_-28px_rgba(15,23,42,0.24)]"
          >
            <div className="space-y-2">
              <div className="text-sm font-medium text-foreground transition-colors group-hover:text-primary">Agenda</div>
              <div className="text-xs leading-5 text-muted-foreground">Ver reservas e eventos em um calendario global.</div>
            </div>
          </Link>
          <Link
            href="/reservas"
            className="group block rounded-2xl border border-border/70 bg-gradient-to-br from-white to-slate-50 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_45px_-28px_rgba(15,23,42,0.24)]"
          >
            <div className="space-y-2">
              <div className="text-sm font-medium text-foreground transition-colors group-hover:text-primary">Reservas</div>
              <div className="text-xs leading-5 text-muted-foreground">Criar, editar e acompanhar a agenda do dia.</div>
            </div>
          </Link>
          <Link
            href="/atendimento"
            className="group block rounded-2xl border border-border/70 bg-gradient-to-br from-white to-slate-50 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_45px_-28px_rgba(15,23,42,0.24)]"
          >
            <div className="space-y-2">
              <div className="text-sm font-medium text-foreground transition-colors group-hover:text-primary">Atendimento</div>
              <div className="text-xs leading-5 text-muted-foreground">Abrir a central unificada de conversas e respostas.</div>
            </div>
          </Link>
        </div>
      </SectionCard>
    </div>
  );
}
