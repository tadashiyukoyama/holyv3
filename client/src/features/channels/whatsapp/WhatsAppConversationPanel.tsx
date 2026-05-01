import { ArrowDown, Wifi, WifiOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChannelBadge } from "@/components/ChannelBadge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { formatDateTime } from "./helpers";
import type { WhatsAppConversationBundle } from "./types";
import { MessageBubble } from "./WhatsAppMessageBubble";
import type { RefObject } from "react";

export interface WhatsAppConversationPanelProps {
  bundle?: WhatsAppConversationBundle;
  realtimeConnected: boolean;
  realtimeIsStale: boolean;
  realtimeStatusDetail: string;
  hasPendingMessagesBelow: boolean;
  onScrollToEnd: (behavior?: ScrollBehavior) => void;
  onSetConversationMode: (status: "open" | "needs_human") => void;
  changingMode: boolean;
  messagesViewportRef: RefObject<HTMLDivElement | null>;
  onRetryMessage: (messageId: string) => void;
  retryingMessageId: string | null;
}

export function WhatsAppConversationPanel({
  bundle,
  realtimeConnected,
  realtimeIsStale,
  realtimeStatusDetail,
  hasPendingMessagesBelow,
  onScrollToEnd,
  onSetConversationMode,
  changingMode,
  messagesViewportRef,
  onRetryMessage,
  retryingMessageId,
}: WhatsAppConversationPanelProps) {
  return (
    <div className="rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-sm backdrop-blur">
      {bundle?.conversation ? (
        <>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold tracking-tight text-slate-950">
                  {bundle.contact?.displayName || bundle.conversation.summary || "Conversa selecionada"}
                </h2>
                <ChannelBadge code={bundle.conversation.channelCode} />
                <Badge variant="outline" className="rounded-full border-slate-200 text-slate-600">
                  {bundle.conversation.status}
                </Badge>
              </div>
              <div className="mt-2 text-sm text-slate-600">
                Ultima mensagem {formatDateTime(bundle.conversation.lastMessageAt)}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {bundle.conversation.hasFailedOutbound ? (
                  <Badge variant="outline" className="rounded-full border-rose-200 bg-rose-50 text-rose-900">
                    Falha de entrega pendente
                  </Badge>
                ) : null}
                {!bundle.conversation.hasFailedOutbound && bundle.conversation.hasQueuedOutbound ? (
                  <Badge variant="outline" className="rounded-full border-amber-200 bg-amber-50 text-amber-900">
                    Mensagem aguardando fila
                  </Badge>
                ) : null}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {bundle.conversation.status !== "needs_human" ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onSetConversationMode("needs_human")}
                    disabled={changingMode}
                    className="rounded-full border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                  >
                    Assumir humano
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onSetConversationMode("open")}
                    disabled={changingMode}
                    className="rounded-full border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                  >
                    Retomar IA
                  </Button>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {bundle.identities?.map(identity => (
                  <Badge key={identity.id} variant="outline" className="rounded-full border-amber-200 bg-amber-50 text-amber-900">
                    {identity.channelCode}: {identity.externalHandle || identity.externalPhone || identity.externalId}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600 lg:min-w-[220px]">
              <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Perfil</div>
              <div className="mt-2 space-y-1">
                <div>Nome: <span className="font-medium text-slate-950">{bundle.contact?.displayName || "-"}</span></div>
                <div>Telefone: <span className="font-medium text-slate-950">{bundle.contact?.phone || "-"}</span></div>
                <div>Email: <span className="font-medium text-slate-950">{bundle.contact?.email || "-"}</span></div>
                <div>Preferencias: <span className="font-medium text-slate-950">{bundle.preferences?.length || 0}</span></div>
              </div>
            </div>
          </div>

          {bundle.preferences?.length ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {bundle.preferences.map(pref => (
                <Badge key={pref.id} variant="secondary" className="rounded-full bg-slate-100 text-slate-700">
                  {pref.prefKey}: {pref.prefValue}
                </Badge>
              ))}
            </div>
          ) : null}

          <Separator className="my-4" />

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs uppercase tracking-[0.18em] text-slate-400">
              Timeline da conversa
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge
                variant="outline"
                className={`rounded-full ${
                  realtimeConnected && !realtimeIsStale
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                {realtimeConnected ? <Wifi className="mr-1 h-3.5 w-3.5" /> : <WifiOff className="mr-1 h-3.5 w-3.5" />}
                {realtimeConnected ? (realtimeIsStale ? "Socket sem eventos recentes" : "Socket online") : "Socket offline"}
              </Badge>
              <Badge variant="outline" className="rounded-full border-slate-200 text-slate-600">
                {realtimeStatusDetail}
              </Badge>
              <Button
                type="button"
                variant={hasPendingMessagesBelow ? "default" : "outline"}
                size="sm"
                className={`rounded-full ${hasPendingMessagesBelow ? "bg-slate-950 text-white hover:bg-slate-800" : ""}`}
                onClick={() => onScrollToEnd()}
              >
                <ArrowDown className="mr-2 h-3.5 w-3.5" />
                {hasPendingMessagesBelow ? "Novas mensagens" : "Ir ao fim"}
              </Button>
            </div>
          </div>

          <ScrollArea className="h-[300px] pr-3 lg:h-[420px]" viewportRef={messagesViewportRef}>
            <div className="space-y-3">
              {bundle.messages?.length ? (
                bundle.messages.map(message => (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    retrying={retryingMessageId === message.id}
                    onRetry={
                      message.direction === "outbound" && ["failed", "queued"].includes(`${message.status || ""}`)
                        ? () => onRetryMessage(message.id)
                        : undefined
                    }
                  />
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                  Sem mensagens nesta conversa.
                </div>
              )}
            </div>
          </ScrollArea>
        </>
      ) : (
        <div className="rounded-[24px] border border-dashed border-slate-200 bg-slate-50/80 p-8 text-center text-slate-600">
          Selecione uma conversa para ver o historico, as preferencias e o proximo passo do atendimento.
        </div>
      )}
    </div>
  );
}
