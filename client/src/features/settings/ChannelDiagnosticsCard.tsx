import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChannelBadge } from "@/components/ChannelBadge";
import { formatDiagnosticDateTime, formatDiagnosticKey } from "./settingsHelpers";
import type { AnyRow } from "./types";

function ChannelDiagnosticItem({
  diagnostic,
  onRetest,
  busy,
}: {
  diagnostic: AnyRow;
  onRetest: () => void;
  busy?: boolean;
}) {
  const statusLabel = diagnostic.status === "ready" ? "Pronto" : diagnostic.status === "disabled" ? "Desativado" : "Falta config";
  const statusClass =
    diagnostic.status === "ready"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : diagnostic.status === "disabled"
        ? "border-slate-200 bg-slate-100 text-slate-600"
        : "border-amber-200 bg-amber-50 text-amber-900";
  const liveStatusLabel =
    diagnostic.liveStatus === "connected"
      ? "Conectado à Meta"
      : diagnostic.liveStatus === "awaiting_event"
        ? "Configurado, aguardando evento"
        : diagnostic.liveStatus === "needs_config"
          ? "Falta config"
          : "Desativado";
  const liveStatusClass =
    diagnostic.liveStatus === "connected"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : diagnostic.liveStatus === "awaiting_event"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : diagnostic.liveStatus === "needs_config"
          ? "border-rose-200 bg-rose-50 text-rose-900"
          : "border-slate-200 bg-slate-100 text-slate-600";
  const lastInboundLabel = formatDiagnosticDateTime(diagnostic.lastInboundAt);
  const lastMessageLabel = formatDiagnosticDateTime(diagnostic.lastMessageAt);

  return (
    <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <ChannelBadge code={diagnostic.code} />
          <div className="mt-3 text-sm font-semibold text-slate-950">{diagnostic.name}</div>
          <div className="mt-1 text-xs text-slate-500">Provider: {diagnostic.provider}</div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <Badge variant="outline" className={`rounded-full ${statusClass}`}>
            {statusLabel}
          </Badge>
          <Badge variant="outline" className={`rounded-full ${liveStatusClass}`}>
            {liveStatusLabel}
          </Badge>
        </div>
      </div>

      <div className="mt-4 grid gap-3 text-sm text-slate-700">
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Estado operacional</div>
          <div className="mt-1 font-medium text-slate-950">{diagnostic.enabled ? "Ativo no painel" : "Desativado no painel"}</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Campos obrigatorios</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {diagnostic.requiredKeys?.length ? (
              diagnostic.requiredKeys.map((key: string) => {
                const missing = diagnostic.missingKeys?.includes(key);
                return (
                  <Badge
                    key={key}
                    variant="secondary"
                    className={missing ? "border border-rose-200 bg-rose-50 text-rose-800" : "border border-emerald-200 bg-emerald-50 text-emerald-900"}
                  >
                    {formatDiagnosticKey(diagnostic.code, key)}
                  </Badge>
                );
              })
            ) : (
              <Badge variant="secondary" className="border border-slate-200 bg-slate-50 text-slate-600">
                Sem campos mapeados
              </Badge>
            )}
          </div>
        </div>
        <div className="grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Sinal real</div>
          <div className="font-medium text-slate-950">
            {diagnostic.lastInboundAt ? "Mensagem inbound recebida" : "Nenhuma mensagem inbound ainda"}
          </div>
          <div className="text-xs text-slate-500">
            {diagnostic.activity?.inboundConversationCount
              ? `${diagnostic.activity.inboundConversationCount} conversa(s) com entrada real`
              : "Aguardando o primeiro evento real da Meta."}
          </div>
          <div className="text-xs text-slate-500">
            Última entrada real: {lastInboundLabel || "nenhuma"}
          </div>
          <div className="text-xs text-slate-500">
            Última atividade: {lastMessageLabel || "nenhuma"}
          </div>
        </div>
      </div>

      {diagnostic.missingKeys?.length ? (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Faltando: {diagnostic.missingKeys.map((key: string) => formatDiagnosticKey(diagnostic.code, key)).join(", ")}
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          Configuracao completa para este canal.
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="text-xs uppercase tracking-[0.18em] text-slate-400">
          {diagnostic.ready ? "Pronto para operar" : diagnostic.enabled ? "Pendente de config" : "Canal desligado"}
        </div>
        <Button type="button" variant="outline" onClick={onRetest} disabled={busy} className="rounded-full border-slate-200 bg-white">
          Revalidar
        </Button>
      </div>
    </div>
  );
}

export default function ChannelDiagnosticsCard({
  diagnostics,
  enabledChannelsCount,
  webhookSecretReady,
  busy,
  onRetest,
}: {
  diagnostics: AnyRow[];
  enabledChannelsCount: number;
  webhookSecretReady: boolean;
  busy?: boolean;
  onRetest: () => void;
}) {
  const readyChannels = diagnostics.filter((item: AnyRow) => item.ready);
  const pendingChannels = diagnostics.filter((item: AnyRow) => item.status === "needs_config");
  const disabledChannels = diagnostics.filter((item: AnyRow) => item.status === "disabled");

  return (
    <section className="rounded-[28px] border border-slate-200 bg-slate-50/80 p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="text-sm font-semibold text-slate-950">Diagnostico operacional</div>
          <div className="mt-1 text-sm text-slate-500">Mostra o que esta pronto, o que falta e o que precisa ser revalidado.</div>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={onRetest}
          className="rounded-full border-slate-200 bg-white"
          disabled={busy}
        >
          Revalidar canais
        </Button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-800/80">Prontos</div>
          <div className="mt-2 text-lg font-semibold text-slate-950">{readyChannels.length}</div>
          <div className="mt-1 text-xs text-slate-500">{diagnostics.length || enabledChannelsCount} canais avaliados</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-800/80">Com pendencia</div>
          <div className="mt-2 text-lg font-semibold text-slate-950">{pendingChannels.length}</div>
          <div className="mt-1 text-xs text-slate-500">Faltam credenciais ou webhook</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-800/80">Desativados</div>
          <div className="mt-2 text-lg font-semibold text-slate-950">{disabledChannels.length}</div>
          <div className="mt-1 text-xs text-slate-500">Canais desligados no painel</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-800/80">Webhook publico</div>
          <div className="mt-2 text-lg font-semibold text-slate-950">{webhookSecretReady ? "Configurado" : "Ausente"}</div>
          <div className="mt-1 text-xs text-slate-500">Protecao da entrada publica</div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {diagnostics.length ? (
          diagnostics.map((diagnostic: AnyRow) => (
            <ChannelDiagnosticItem
              key={diagnostic.code}
              diagnostic={diagnostic}
              busy={busy}
              onRetest={onRetest}
            />
          ))
        ) : (
          <div className="rounded-[24px] border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500">
            Carregando diagnostico dos canais...
          </div>
        )}
      </div>
    </section>
  );
}
