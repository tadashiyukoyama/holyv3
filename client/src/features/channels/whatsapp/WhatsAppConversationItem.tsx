import { MessageCircleReply } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ChannelBadge } from "@/components/ChannelBadge";
import { formatConversationActivity, formatDateTime, isGenericConversationTitle } from "./helpers";
import type { AnyRow } from "./types";
import { hasUnreadInbound } from "@/lib/messagingUi";

export interface WhatsAppConversationItemProps {
  item: AnyRow;
  active: boolean;
  onSelect: () => void;
}

export function WhatsAppConversationItem({
  item,
  active,
  onSelect,
}: WhatsAppConversationItemProps) {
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
