import { Bell, Clock3, MessageCircleReply, RefreshCw, Settings2, Sparkles, Users, Volume2, VolumeX, Wifi, WifiOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function MetricTile({ label, value, detail, icon: Icon }: { label: string; value: string | number; detail?: string; icon: any }) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white/75 p-4 shadow-sm transition-transform duration-200 hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-800/80">{label}</div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">{value}</div>
          {detail ? <div className="mt-1 text-xs text-slate-600">{detail}</div> : null}
        </div>
        <div className="rounded-2xl bg-amber-100/80 p-2 text-amber-900">
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}

export interface WhatsAppHeroSectionProps {
  realtimeConnected: boolean;
  realtimeStatusLabel: string;
  realtimeStatusDetail: string;
  readyPublicChannelsCount: number;
  conversationsCount: number;
  alertsCount: number;
  managerContactsCount: number;
  testing: boolean;
  soundEnabled: boolean;
  onRefetch: () => void;
  onToggleSound: () => void;
  onSendTest: () => void;
  onOpenSettings: () => void;
}

export function WhatsAppHeroSection({
  realtimeConnected,
  realtimeStatusLabel,
  realtimeStatusDetail,
  readyPublicChannelsCount,
  conversationsCount,
  alertsCount,
  managerContactsCount,
  testing,
  soundEnabled,
  onRefetch,
  onToggleSound,
  onSendTest,
  onOpenSettings,
}: WhatsAppHeroSectionProps) {
  return (
    <section className="rounded-[28px] border border-amber-200/70 bg-[radial-gradient(circle_at_top_right,rgba(251,191,36,0.16),transparent_30%),linear-gradient(180deg,rgba(255,251,235,0.96),rgba(255,255,255,0.98))] p-6 shadow-[0_18px_40px_rgba(15,23,42,0.06)]">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/70 bg-amber-100/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-900">
            Central unificada
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
            Atendimento humano para WhatsApp, Instagram, site chat e Telegram
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
            O cliente entra por qualquer canal, o sistema lembra o historico e a equipe responde em uma mesa unica.
            Reservas, alertas e memoria ficam persistidos no banco.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Badge
            variant="outline"
            className={`rounded-full border px-3 py-2 text-xs font-medium ${
              realtimeConnected
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            {realtimeConnected ? <Wifi className="mr-2 h-3.5 w-3.5" /> : <WifiOff className="mr-2 h-3.5 w-3.5" />}
            {realtimeStatusLabel}
          </Badge>
          <Button variant="outline" onClick={onRefetch} className="rounded-full border-slate-200 bg-white/80 text-slate-700 shadow-sm">
            <RefreshCw className="mr-2 h-4 w-4" />
            Recarregar
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onToggleSound}
            className="rounded-full border-slate-200 bg-white/80 text-slate-700 shadow-sm"
          >
            {soundEnabled ? <Volume2 className="mr-2 h-4 w-4" /> : <VolumeX className="mr-2 h-4 w-4" />}
            {soundEnabled ? "Som ativo" : "Som pausado"}
          </Button>
          <Button onClick={onSendTest} disabled={testing} className="rounded-full bg-slate-950 text-white shadow-sm hover:bg-slate-800">
            <Sparkles className="mr-2 h-4 w-4" />
            {testing ? "Enviando..." : "Enviar teste"}
          </Button>
          <Button variant="ghost" onClick={onOpenSettings} className="rounded-full text-slate-700 hover:bg-amber-50 hover:text-slate-950">
            <Settings2 className="mr-2 h-4 w-4" />
            Configuracoes
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile
          label="Canais prontos"
          value={readyPublicChannelsCount}
          detail="Publicos ativos e com configuracao completa"
          icon={Users}
        />
        <MetricTile
          label="Conversas"
          value={conversationsCount}
          detail="Historico unificado do cliente"
          icon={MessageCircleReply}
        />
        <MetricTile
          label="Alertas do gerente"
          value={alertsCount}
          detail="Reservas grandes e capacidade"
          icon={Bell}
        />
        <MetricTile
          label="Memoria operacional"
          value={managerContactsCount}
          detail="Fornecedores e contatos do gerente"
          icon={Clock3}
        />
      </div>

      <div className="mt-4 text-xs text-slate-500">
        {realtimeStatusDetail}
      </div>
    </section>
  );
}
