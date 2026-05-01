import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WhatsAppConversationItem } from "./WhatsAppConversationItem";
import { WhatsAppOperationalPill } from "./WhatsAppOperationalPill";
import type { AnyRow } from "./types";
import type { ConversationOperationalFilter } from "@/lib/messagingUi";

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
          <WhatsAppOperationalPill label="Novas" value={unreadConversationCount} tone="amber" />
          <WhatsAppOperationalPill label="Humano" value={humanConversationCount} tone="sky" />
          <WhatsAppOperationalPill label="Erro" value={failedConversationCount} tone="rose" />
          <WhatsAppOperationalPill label="Fila" value={queuedConversationCount} />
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
              <WhatsAppConversationItem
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
