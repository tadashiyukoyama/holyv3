import { MessageCircleReply } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ChannelBadge } from "@/components/ChannelBadge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatConversationActivity, formatDateTime, isGenericConversationTitle } from "./helpers";
import type { AnyRow } from "./types";
import type { ConversationOperationalFilter } from "@/lib/messagingUi";
import { hasUnreadInbound } from "@/lib/messagingUi";

function OperationalPill({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: number;
  tone?: "neutral" | "amber" | "sky" | "rose";
}) {
  const toneClass =
    tone === "amber"
      ? "border-amber-200 bg-amber-50 text-amber-900"
      : tone === "sky"
        ? "border-sky-200 bg-sky-50 text-sky-900"
        : tone === "rose"
          ? "border-rose-200 bg-rose-50 text-rose-900"
          : "border-slate-200 bg-slate-50 text-slate-700";

  return (
    <div className={`rounded-full border px-3 py-1.5 text-xs font-medium ${toneClass}`}>
      {label}: {value}
    </div>
  );
}

function ConversationItem({
  item,
  active,
  onSelect,
}: {
  item: AnyRow;
  active: boolean;
  onSelect: () => void;
}) {
  const rawContactName = typeof item.contactDisplayName === "string" ? item.contactDisplayName.trim() : "";
  const contactName = isGenericConversationTitle(rawContactName) ? "" : rawContactName;
  const contactPhone = typeof item.contactPhone === "string" ? item.contactPhone.trim() : "";
  const summary = typeof item.summary === "string" ? item.summary.trim() : "";
  const title = contactName || (!isGenericConversationTitle(summary) ? summary : "") || contactPhone || "Conversa sem resumo";
  const lastActivityLabel = formatConversationActivity(item.lastMessageAt);
  const subtitle = summary && summary !== title
    ? summary
    : `${item.status || "open"}${item.lastMessageAt ? ` • ${formatDateTime(item.lastMessageAt)}` : ""}`;
  const unreadInbound = hasUnreadInbound(item, active);
  const needsHuman = item.status === "needs_human";
  const hasFailedOutbound = Boolean(item.hasFailedOutbound);
  const hasQueuedOutbound = Boolean(item.hasQueuedOutbound);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-2xl border p-2.5 text-left transition-all duration-200 ${
        active
          ? "border-amber-300 bg-amber-50 shadow-sm"
          : unreadInbound
            ? "border-amber-300 bg-amber-50/80 shadow-sm ring-1 ring-amber-200"
            : "border-slate-200 bg-white/70 hover:-translate-y-0.5 hover:border-amber-200 hover:bg-amber-50/60"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-start gap-2">
            <div className="min-w-0 flex-1 line-clamp-2 text-sm font-medium leading-5 text-slate-950">{title}</div>
            {unreadInbound ? (
              <Badge variant="secondary" className="rounded-full bg-amber-100 text-amber-900">
                Novo
              </Badge>
            ) : null}
            {needsHuman ? (
              <Badge variant="outline" className="rounded-full border-sky-200 bg-sky-50 text-sky-900">
                Humano
              </Badge>
            ) : null}
            {hasFailedOutbound ? (
              <Badge variant="outline" className="rounded-full border-rose-200 bg-rose-50 text-rose-900">
                Erro
              </Badge>
            ) : null}
            {!hasFailedOutbound && hasQueuedOutbound ? (
              <Badge variant="outline" className="rounded-full border-amber-200 bg-amber-50 text-amber-900">
                Fila
              </Badge>
            ) : null}
            <ChannelBadge code={item.channelCode} className="gap-1 px-2 py-0.5 text-[11px]" />
          </div>
          <div className="line-clamp-2 text-[11px] text-slate-600 sm:text-sm">
            {subtitle}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-slate-400">
            <span>atividade {lastActivityLabel}</span>
            {contactPhone ? <span>{contactPhone}</span> : null}
          </div>
        </div>
        <MessageCircleReply className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
      </div>
    </button>
  );
}

export interface WhatsAppConversationsPanelProps {
  conversations: AnyRow[];
  selectedConversationId: string | null;
  onSelectConversation: (id: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  channelFilter: string;
  onChannelFilterChange: (value: string) => void;
  operationalFilter: ConversationOperationalFilter;
  onOperationalFilterChange: (value: ConversationOperationalFilter) => void;
  unreadConversationCount: number;
  humanConversationCount: number;
  failedConversationCount: number;
  queuedConversationCount: number;
  realtimeConnected: boolean;
  realtimeIsStale: boolean;
}

export function WhatsAppConversationsPanel({
  conversations,
  selectedConversationId,
  onSelectConversation,
  search,
  onSearchChange,
  channelFilter,
  onChannelFilterChange,
  operationalFilter,
  onOperationalFilterChange,
  unreadConversationCount,
  humanConversationCount,
  failedConversationCount,
  queuedConversationCount,
  realtimeConnected,
  realtimeIsStale,
}: WhatsAppConversationsPanelProps) {
  return (
    <div className="rounded-[28px] border border-slate-200 bg-white/85 p-4 shadow-sm backdrop-blur">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-950">Conversas</div>
          <div className="text-xs text-slate-500">Filtre por canal e responda por ordem de chegada.</div>
        </div>
        <Badge variant="secondary" className="rounded-full bg-slate-100 text-slate-700">
          {conversations.length}
        </Badge>
      </div>

      <div className="mt-4 space-y-3">
        <Input value={search} onChange={e => onSearchChange(e.target.value)} placeholder="Buscar resumo ou canal" />
        <div className="flex flex-wrap gap-2">
          <OperationalPill label="Novas" value={unreadConversationCount} tone="amber" />
          <OperationalPill label="Humano" value={humanConversationCount} tone="sky" />
          <OperationalPill label="Erro" value={failedConversationCount} tone="rose" />
          <OperationalPill label="Fila" value={queuedConversationCount} />
        </div>
        <Tabs value={channelFilter} onValueChange={onChannelFilterChange} className="w-full">
          <TabsList className="grid w-full grid-cols-4 bg-slate-100/80">
            <TabsTrigger value="all">Todos</TabsTrigger>
            <TabsTrigger value="whatsapp">WhatsApp</TabsTrigger>
            <TabsTrigger value="instagram">Instagram</TabsTrigger>
            <TabsTrigger value="site_chat">Site</TabsTrigger>
          </TabsList>
        </Tabs>
        <Tabs value={operationalFilter} onValueChange={value => onOperationalFilterChange(value as ConversationOperationalFilter)} className="w-full">
          <TabsList className="grid w-full grid-cols-5 bg-slate-100/80">
            <TabsTrigger value="all">Todas</TabsTrigger>
            <TabsTrigger value="unread">Novas</TabsTrigger>
            <TabsTrigger value="needs_human">Humano</TabsTrigger>
            <TabsTrigger value="delivery_failed">Erro</TabsTrigger>
            <TabsTrigger value="delivery_queued">Fila</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <Separator className="my-4" />

      {realtimeConnected && realtimeIsStale ? (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
          O socket esta online, mas sem evento novo ha algum tempo. O polling de seguranca continua ativo.
        </div>
      ) : null}

      <ScrollArea className="h-[420px] pr-2 lg:h-[520px]">
        <div className="space-y-2">
          {conversations.length ? (
            conversations.map(conversation => (
              <ConversationItem
                key={conversation.id}
                item={conversation}
                active={conversation.id === selectedConversationId}
                onSelect={() => onSelectConversation(conversation.id)}
              />
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-4 text-sm text-slate-500">
              Nenhuma conversa encontrada para este filtro.
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
