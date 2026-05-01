import { Badge } from "@/components/ui/badge";
import { ChannelBadge } from "@/components/ChannelBadge";
import type { AnyRow } from "./types";

export interface WhatsAppChannelsPanelProps {
  publicChannelsCount: number;
  publicDiagnostics: AnyRow[];
}

export function WhatsAppChannelsPanel({
  publicChannelsCount,
  publicDiagnostics,
}: WhatsAppChannelsPanelProps) {
  return (
    <div className="rounded-[28px] border border-slate-200 bg-white/85 p-4 shadow-sm backdrop-blur">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-950">Canais integrados</div>
          <div className="text-xs text-slate-500">Estado da conexao e provedor usado.</div>
        </div>
        <Badge variant="secondary" className="rounded-full bg-slate-100 text-slate-700">
          {publicChannelsCount}
        </Badge>
      </div>
      <div className="mt-4 space-y-2">
        {publicDiagnostics.map(channel => (
          <div key={channel.code} className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3">
            <div className="flex items-center justify-between gap-3">
              <ChannelBadge code={channel.code} />
              <Badge
                variant={channel.ready ? "secondary" : "outline"}
                className={channel.ready ? "bg-emerald-100 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900"}
              >
                {channel.ready ? "Pronto" : channel.enabled ? "Configurar" : "Pausado"}
              </Badge>
            </div>
            <div className="mt-2 text-xs text-slate-500">
              {channel.provider} • {channel.liveStatus || channel.status || channel.code}
            </div>
            {Array.isArray(channel.missingKeys) && channel.missingKeys.length ? (
              <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-900">
                Faltando: {channel.missingKeys.join(", ")}
              </div>
            ) : null}
            {channel.delivery ? (
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] text-slate-600">
                <div className="rounded-xl bg-white px-2 py-1">
                  <div className="font-semibold text-slate-950">{channel.delivery.sentCount ?? 0}</div>
                  <div>enviadas</div>
                </div>
                <div className="rounded-xl bg-white px-2 py-1">
                  <div className="font-semibold text-slate-950">{channel.delivery.queuedCount ?? 0}</div>
                  <div>fila</div>
                </div>
                <div className="rounded-xl bg-white px-2 py-1">
                  <div className="font-semibold text-rose-700">{channel.delivery.failedCount ?? 0}</div>
                  <div>falhas</div>
                </div>
              </div>
            ) : null}
            {channel.delivery?.lastProviderError ? (
              <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] leading-5 text-rose-900">
                Ultimo erro: {channel.delivery.lastProviderError}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
