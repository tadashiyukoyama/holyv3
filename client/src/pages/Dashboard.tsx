import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MetricCard, PageHeader, SectionCard } from "@/components/page-chrome";
import { useCustomers, useMessagingChannels, useReservations, useTables, useWaitlist } from "@/hooks/useApi";
import { formatBusinessDateLabel, toBusinessISODate } from "@shared/businessDate";
import { Link } from "wouter";

function ChannelStatusCard({ channel }: { channel: any }) {
  const enabled = !!channel?.enabled;
  return (
    <div className="rounded-2xl border border-border/70 bg-background/80 p-4 shadow-sm transition-colors hover:bg-background">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="truncate text-sm font-medium text-foreground">{channel?.name || "Canal"}</div>
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{enabled ? "Pronto" : "Pausado"}</div>
        </div>
        <span
          className={`mt-1 h-3 w-3 rounded-full ${enabled ? "bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,0.12)]" : "bg-rose-500 shadow-[0_0_0_4px_rgba(244,63,94,0.12)]"}`}
          aria-hidden="true"
        />
      </div>
      <div className="mt-3 text-xs leading-5 text-muted-foreground">
        {enabled ? "Canal disponível para a operação unificada." : "Canal aguardando configuração ou reativação."}
      </div>
    </div>
  );
}

function ShortcutCard({ href, title, description }: { href: string; title: string; description: string }) {
  return (
    <Link
      href={href}
      className="group block rounded-2xl border border-border/70 bg-gradient-to-br from-white to-slate-50 p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_45px_-28px_rgba(15,23,42,0.24)]"
    >
      <div className="space-y-2">
        <div className="text-sm font-medium text-foreground transition-colors group-hover:text-primary">{title}</div>
        <div className="text-xs leading-5 text-muted-foreground">{description}</div>
      </div>
    </Link>
  );
}

export default function Dashboard() {
  const date = toBusinessISODate();
  const tables = useTables();
  const reservations = useReservations(date);
  const waitlist = useWaitlist();
  const customers = useCustomers();
  const channels = useMessagingChannels();
  const queries = [tables, reservations, waitlist, customers, channels];
  const hasError = queries.some((query) => query.isError);
  const isInitialLoading = queries.some((query) => query.isLoading || (query.isFetching && query.data === undefined));
  const firstError = queries.find((query) => query.isError)?.error;
  const errorMessage = firstError instanceof Error ? firstError.message : "Nao foi possivel carregar o resumo operacional.";

  const activeTables = tables.data?.tables?.length ?? 0;
  const todaysReservations = reservations.data?.reservations?.length ?? 0;
  const activeWaitlist = waitlist.data?.waitlist?.filter((w: any) => w.status !== "cancelled" && w.status !== "seated").length ?? 0;
  const customerCount = customers.data?.customers?.length ?? 0;
  const readyChannels = (channels.data?.channels || []).filter((channel: any) => channel.enabled).length;
  const totalChannels = channels.data?.channels?.length ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Visao executiva"
        title="Dashboard"
        description="Resumo da operação de hoje com leitura rapida de mesas, reservas, fila, clientes e canais."
        meta={`Hoje · ${formatBusinessDateLabel()}`}
        actions={
          <>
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
              Operacao ao vivo
            </Badge>
            <div className="space-y-2">
              <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                O gerente enxerga a casa em um unico resumo.
              </h2>
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
                A tela central precisa responder rapido: o que esta cheio, o que esta livre, o que exige atencao e para onde a equipe deve ir agora.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild className="rounded-xl">
                <Link href="/reservas">Ver reservas</Link>
              </Button>
              <Button asChild variant="outline" className="rounded-xl">
                <Link href="/configuracoes">Ajustar configuracoes</Link>
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 pt-2 text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
              <span className="rounded-full border border-border/70 bg-white/80 px-3 py-1">Mesas {activeTables}</span>
              <span className="rounded-full border border-border/70 bg-white/80 px-3 py-1">Reservas {todaysReservations}</span>
              <span className="rounded-full border border-border/70 bg-white/80 px-3 py-1">Fila {activeWaitlist}</span>
              <span className="rounded-full border border-border/70 bg-white/80 px-3 py-1">Canais {readyChannels}/{totalChannels}</span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <MetricCard
              label="Mesas ativas"
              value={activeTables}
              hint="Mapa e ocupacao do salao principal."
              tone="emerald"
            />
            <MetricCard
              label="Reservas hoje"
              value={todaysReservations}
              hint="Agenda operacional do dia corrente."
              tone="blue"
            />
            <MetricCard
              label="Fila"
              value={activeWaitlist}
              hint="Clientes aguardando alocacao."
              tone="amber"
            />
            <MetricCard
              label="Clientes"
              value={customerCount}
              hint="Base unificada e persistida."
              tone="rose"
            />
          </div>
        </CardContent>
      </Card>

      {isInitialLoading && !hasError ? (
        <Card className="border-border/70 bg-card/95 shadow-[0_12px_35px_-24px_rgba(15,23,42,0.22)]">
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="text-sm font-medium text-foreground">Carregando resumo operacional</div>
              <div className="text-sm leading-6 text-muted-foreground">
                Buscando mesas, reservas, fila, clientes e canais no fuso de Sao Paulo.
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
              <div className="text-sm font-medium text-foreground">Nao foi possivel carregar o dashboard</div>
              <div className="text-sm leading-6 text-muted-foreground">{errorMessage}</div>
            </div>
            <Button variant="outline" className="rounded-xl" onClick={() => window.location.reload()}>
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <SectionCard
        title="Canais"
        description="Resumo dos canais configurados para a operação unificada."
        actions={<Badge variant="secondary" className="rounded-full bg-slate-100 text-slate-700">{readyChannels} prontos</Badge>}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(channels.data?.channels || []).map((channel: any) => (
            <ChannelStatusCard key={channel.id} channel={channel} />
          ))}
          {!channels.isLoading && !(channels.data?.channels || []).length ? (
            <div className="rounded-2xl border border-dashed border-border/70 bg-muted/35 p-4 text-sm text-muted-foreground sm:col-span-2 xl:col-span-4">
              Nenhum canal cadastrado.
            </div>
          ) : null}
        </div>
      </SectionCard>

      <SectionCard
        title="Atalhos"
        description="Entrada rapida para as telas que o gerente usa o dia inteiro."
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <ShortcutCard href="/mesas" title="Mesas" description="Mover, agrupar e acompanhar o salao em tempo real." />
          <ShortcutCard href="/agenda" title="Agenda" description="Ver reservas e eventos em um calendario global." />
          <ShortcutCard href="/reservas" title="Reservas" description="Criar, editar e acompanhar a agenda do dia." />
          <ShortcutCard href="/atendimento" title="Atendimento" description="Abrir a central unificada de conversas e respostas." />
          <ShortcutCard href="/configuracoes" title="Configuracoes" description="Ajustar marca, horarios e canais sem tocar no codigo." />
        </div>
      </SectionCard>
    </div>
  );
}
