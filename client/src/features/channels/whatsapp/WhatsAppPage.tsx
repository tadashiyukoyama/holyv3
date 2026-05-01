import { useDeferredValue, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { ArrowDown, Bell, Clock3, MessageCircleReply, RefreshCw, Send, Settings2, Sparkles, Users, Volume2, VolumeX, Wifi, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { ChannelBadge, channelLabel } from "@/components/ChannelBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { apiFetch } from "@/lib/api";
import { useRealtimeMessaging } from "@/hooks/useRealtimeMessaging";
import {
  type ConversationOperationalFilter,
  hasUnreadInbound,
  shouldPlayInboundSound,
} from "@/lib/messagingUi";
import {
  useConversationBundle,
  useManagerContacts,
  useManagerDocuments,
  useManagerTasks,
  useMessagingAlerts,
  useMessagingChannels,
  useMessagingConversations,
  useMessagingStatus,
  useSettings,
} from "@/hooks/useApi";
import { WhatsAppChannelsPanel } from "./WhatsAppChannelsPanel";
import { WhatsAppConversationPanel } from "./WhatsAppConversationPanel";
import { WhatsAppConversationsPanel } from "./WhatsAppConversationsPanel";
import { WhatsAppHeroSection } from "./WhatsAppHeroSection";
import { WhatsAppManagerPanel } from "./WhatsAppManagerPanel";
import { WhatsAppReplyCard } from "./WhatsAppReplyCard";
import { WhatsAppRestaurantCard } from "./WhatsAppRestaurantCard";
import type { WhatsAppConversationBundle } from "./types";

type AnyRow = Record<string, any>;

function formatDateTime(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatTime(value?: string | null) {
  if (!value) return "-";
  return `${value}`.slice(0, 5);
}

function formatRelativeTime(value?: string | null) {
  if (!value) return "sem eventos";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "sem eventos";
  const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSeconds < 10) return "agora";
  if (diffSeconds < 60) return `ha ${diffSeconds}s`;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `ha ${diffMinutes}min`;
  return formatDateTime(value);
}

function toTimestamp(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  const timestamp = date.getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

function formatConversationActivity(value?: string | null) {
  if (!value) return "sem atividade";
  const timestamp = toTimestamp(value);
  if (!timestamp) return "sem atividade";
  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 10) return "agora";
  if (diffSeconds < 60) return `${diffSeconds}s`;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}min`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d`;
}

function channelTitle(code?: string | null) {
  return channelLabel(code);
}

function isGenericConversationTitle(value?: string | null) {
  const normalized = `${value ?? ""}`.trim().toLowerCase();
  return !normalized || ["visitante", "visitante do site", "visitante site", "cliente", "holy water", "holywater", "whatsapp", "instagram", "site chat"].includes(normalized);
}
function playInboundTone() {
  if (typeof window === "undefined") return;
  const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioContextCtor) return;

  const context = new AudioContextCtor();
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = "sine";
  oscillator.frequency.value = 880;
  gain.gain.value = 0.0001;

  oscillator.connect(gain);
  gain.connect(context.destination);

  if (context.state === "suspended") {
    void context.resume().catch(() => {});
  }

  oscillator.start();
  gain.gain.exponentialRampToValueAtTime(0.18, context.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.24);
  oscillator.stop(context.currentTime + 0.26);
  oscillator.onended = () => {
    void context.close().catch(() => {});
  };
}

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

function MessageBubble({
  message,
  onRetry,
  retrying,
}: {
  message: AnyRow;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const outbound = message.direction === "outbound";
  const status = `${message.status || (outbound ? "sent" : "received")}`;
  const retryable = outbound && (status === "failed" || status === "queued");
  const providerError = typeof message.payload?.deliveryProviderError === "string" ? message.payload.deliveryProviderError : "";
  const deliveryReason = typeof message.payload?.deliveryReason === "string" ? message.payload.deliveryReason : "";
  return (
    <div className={`flex ${outbound ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[88%] rounded-3xl px-4 py-3 text-sm shadow-sm transition-colors ${
          outbound ? "bg-slate-950 text-white" : "border border-slate-200 bg-white text-slate-900"
        }`}
      >
        <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-[0.18em] opacity-70">
          <span>{message.role || (outbound ? "Atendente" : "Cliente")}</span>
          <span>{formatDateTime(message.createdAt)}</span>
        </div>
        <div className="mt-2 whitespace-pre-wrap leading-6">{message.content}</div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] opacity-75">
          <Badge variant="outline" className={outbound ? "border-white/20 bg-white/10 text-white" : "border-slate-200 bg-slate-50 text-slate-600"}>
            {status}
          </Badge>
          {message.payload?.deliveryProvider ? (
            <Badge variant="secondary" className={outbound ? "bg-white/10 text-white" : "bg-slate-100 text-slate-700"}>
              {message.payload.deliveryProvider}
            </Badge>
          ) : null}
          {message.payload?.channelCode ? (
            <Badge variant="secondary" className={outbound ? "bg-white/10 text-white" : "bg-slate-100 text-slate-700"}>
              {message.payload.channelCode}
            </Badge>
          ) : null}
        </div>
        {outbound && (deliveryReason || providerError) ? (
          <div
            className={`mt-3 rounded-2xl px-3 py-2 text-xs leading-5 ${
              outbound ? "bg-white/10 text-white/85" : "bg-amber-50 text-amber-900"
            }`}
          >
            {deliveryReason ? <div>Motivo: {deliveryReason}</div> : null}
            {providerError ? <div>Provedor: {providerError}</div> : null}
          </div>
        ) : null}
        {retryable && onRetry ? (
          <div className="mt-3 flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className={outbound ? "bg-white/10 text-white hover:bg-white/20" : ""}
              onClick={onRetry}
              disabled={retrying}
            >
              <RefreshCw className={`mr-2 h-3.5 w-3.5 ${retrying ? "animate-spin" : ""}`} />
              {retrying ? "Reenviando..." : "Reenviar"}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function SideItem({ title, text, meta }: { title: string; text: string; meta?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white/75 p-3 transition-transform duration-200 hover:-translate-y-0.5">
      <div className="text-sm font-medium text-slate-950">{title}</div>
      <div className="mt-1 text-sm text-slate-600">{text}</div>
      {meta ? <div className="mt-2 text-[11px] uppercase tracking-[0.18em] text-slate-400">{meta}</div> : null}
    </div>
  );
}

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

export default function WhatsAppPage() {
  const { token } = useAuthLocal();
  const [, setLocation] = useLocation();
  const statusQ = useMessagingStatus();
  const channelsQ = useMessagingChannels();
  const settingsQ = useSettings();
  const alertsQ = useMessagingAlerts(6);
  const tasksQ = useManagerTasks(6);
  const documentsQ = useManagerDocuments(6);
  const contactsQ = useManagerContacts(6);
  const [channelFilter, setChannelFilter] = useState("all");
  const [operationalFilter, setOperationalFilter] = useState<ConversationOperationalFilter>("all");
  const [search, setSearch] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.localStorage.getItem("holywater.messaging.sound") !== "off";
  });
  const [isViewportNearBottom, setIsViewportNearBottom] = useState(true);
  const [hasPendingMessagesBelow, setHasPendingMessagesBelow] = useState(false);
  const deferredSearch = useDeferredValue(search);
  const realtime = useRealtimeMessaging({
    onMessageCreated: event => {
      if (shouldPlayInboundSound(event, soundEnabled)) {
        playInboundTone();
      }
    },
  });
  const conversationsQ = useMessagingConversations({
    channelCode: channelFilter === "all" ? undefined : channelFilter,
    status: operationalFilter === "all" ? undefined : operationalFilter,
    q: deferredSearch || undefined,
    limit: 40,
    refetchInterval: realtime.connected ? 20000 : 6000,
  });
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const bundleQ = useConversationBundle(selectedConversationId, {
    refetchInterval: realtime.connected ? 10000 : 3000,
  });
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [testing, setTesting] = useState(false);
  const [changingMode, setChangingMode] = useState(false);
  const [retryingMessageId, setRetryingMessageId] = useState<string | null>(null);
  const messagesViewportRef = useRef<HTMLDivElement | null>(null);
  const lastMessageIdRef = useRef<string | null>(null);
  const isViewportNearBottomRef = useRef(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("holywater.messaging.sound", soundEnabled ? "on" : "off");
  }, [soundEnabled]);

  const counts = statusQ.data?.counts || {};
  const channels = channelsQ.data?.channels || [];
  const publicChannels = channels.filter((item: AnyRow) => item.kind === "public");
  const enabledPublicChannels = publicChannels.filter((item: AnyRow) => item.enabled);
  const diagnostics = (statusQ.data?.diagnostics || []) as AnyRow[];
  const publicDiagnostics = diagnostics.length ? diagnostics.filter((item: AnyRow) => item.kind === "public") : publicChannels;
  const readyPublicChannels = diagnostics.length
    ? diagnostics.filter((item: AnyRow) => item.kind === "public" && item.ready)
    : enabledPublicChannels;
  const conversations = conversationsQ.data?.conversations || [];
  const bundle = bundleQ.data as WhatsAppConversationBundle | undefined;
  const settings = settingsQ.data?.settings || {};
  const unreadConversationCount = conversations.filter((item: AnyRow) => hasUnreadInbound(item, item.id === selectedConversationId)).length;
  const humanConversationCount = conversations.filter((item: AnyRow) => item.status === "needs_human").length;
  const failedConversationCount = conversations.filter((item: AnyRow) => Boolean(item.hasFailedOutbound)).length;
  const queuedConversationCount = conversations.filter((item: AnyRow) => !item.hasFailedOutbound && Boolean(item.hasQueuedOutbound)).length;
  const realtimeLastEventTs = toTimestamp(realtime.lastEventAt);
  const realtimeLagMs = realtimeLastEventTs ? Math.max(0, Date.now() - realtimeLastEventTs) : null;
  const realtimeIsStale = Boolean(realtime.connected && realtimeLagMs !== null && realtimeLagMs > 120000);
  const realtimeStatusLabel = realtime.connected ? "Tempo real ativo" : "Tempo real reconectando";
  const realtimeStatusDetail = realtime.lastEventAt
    ? `Ultimo evento ${formatRelativeTime(realtime.lastEventAt)}`
    : "Aguardando primeiro evento em tempo real";

  useEffect(() => {
    if (typeof document === "undefined") return;
    const unreadPrefix = unreadConversationCount > 0 ? `(${unreadConversationCount}) ` : "";
    document.title = `${unreadPrefix}Central de Atendimento Holy Water`;
    return () => {
      document.title = "Holy Water";
    };
  }, [unreadConversationCount]);

  function detectViewportNearBottom(viewport: HTMLDivElement | null) {
    if (!viewport) return true;
    return viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 56;
  }

  function scrollMessagesToEnd(behavior: ScrollBehavior = "smooth") {
    const viewport = messagesViewportRef.current;
    if (!viewport) return;
    setHasPendingMessagesBelow(false);
    window.requestAnimationFrame(() => {
      viewport.scrollTo({ top: viewport.scrollHeight, behavior });
    });
  }

  useEffect(() => {
    isViewportNearBottomRef.current = isViewportNearBottom;
  }, [isViewportNearBottom]);

  useEffect(() => {
    const viewport = messagesViewportRef.current;
    if (!viewport) return;

    const syncViewport = () => {
      const nextNearBottom = detectViewportNearBottom(viewport);
      isViewportNearBottomRef.current = nextNearBottom;
      setIsViewportNearBottom(nextNearBottom);
      if (nextNearBottom) {
        setHasPendingMessagesBelow(false);
      }
    };

    syncViewport();
    viewport.addEventListener("scroll", syncViewport, { passive: true });
    return () => viewport.removeEventListener("scroll", syncViewport);
  }, [selectedConversationId, bundle?.messages?.length]);

  useEffect(() => {
    if (!conversations.length) {
      setSelectedConversationId(null);
      return;
    }
    if (!selectedConversationId || !conversations.some((item: AnyRow) => item.id === selectedConversationId)) {
      setSelectedConversationId(conversations[0].id);
    }
  }, [conversations, selectedConversationId]);

  useEffect(() => {
    setReply("");
  }, [selectedConversationId]);

  useEffect(() => {
    const viewport = messagesViewportRef.current;
    const latestMessageId = bundle?.messages?.[bundle.messages.length - 1]?.id ?? null;

    if (!viewport || !selectedConversationId) {
      lastMessageIdRef.current = latestMessageId;
      return;
    }

    const conversationChanged = Boolean(selectedConversationId && latestMessageId && lastMessageIdRef.current === null);
    const shouldScroll = Boolean(latestMessageId && latestMessageId !== lastMessageIdRef.current) || conversationChanged;
    const canAutoScroll = conversationChanged || isViewportNearBottomRef.current;
    lastMessageIdRef.current = latestMessageId;

    if (!shouldScroll) return;
    if (!canAutoScroll) {
      setHasPendingMessagesBelow(true);
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      viewport.scrollTo({ top: viewport.scrollHeight, behavior: "smooth" });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [bundle?.messages, selectedConversationId]);

  useEffect(() => {
    lastMessageIdRef.current = null;
    setHasPendingMessagesBelow(false);
    setIsViewportNearBottom(true);
    isViewportNearBottomRef.current = true;
    if (!selectedConversationId) return;
    const timer = window.setTimeout(() => scrollMessagesToEnd("auto"), 80);
    return () => window.clearTimeout(timer);
  }, [selectedConversationId]);

  async function refetchAll() {
    await Promise.all([
      statusQ.refetch(),
      channelsQ.refetch(),
      settingsQ.refetch(),
      alertsQ.refetch(),
      tasksQ.refetch(),
      documentsQ.refetch(),
      contactsQ.refetch(),
      conversationsQ.refetch(),
      selectedConversationId ? bundleQ.refetch() : Promise.resolve(),
    ]);
  }

  async function sendReply() {
    const text = reply.trim();
    if (!selectedConversationId || !text) return;
    try {
      setSending(true);
      if (bundle?.conversation?.status !== "needs_human") {
        setChangingMode(true);
        await apiFetch(`/api/messaging/conversations/${selectedConversationId}/status`, {
          method: "POST",
          token,
          body: {
            status: "needs_human",
            summary: bundle?.conversation?.summary ?? null,
            clearReservationDraft: false,
          },
        });
      }
      await apiFetch("/api/messaging/outbound", {
        method: "POST",
        token,
        body: {
          conversationId: selectedConversationId,
          content: text,
        },
      });
      setReply("");
      toast.success("Resposta enviada");
      await refetchAll();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setSending(false);
      setChangingMode(false);
    }
  }

  function handleReplyKeyDown(event: any) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      void sendReply();
    }
  }

  async function retryOutboundMessage(messageId: string) {
    if (!messageId) return;
    try {
      setRetryingMessageId(messageId);
      await apiFetch(`/api/messaging/outbound/${messageId}/retry`, {
        method: "POST",
        token,
        body: {},
      });
      toast.success("Mensagem reenviada");
      await refetchAll();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setRetryingMessageId(null);
    }
  }

  async function setConversationMode(status: "open" | "needs_human") {
    if (!selectedConversationId) return;
    try {
      setChangingMode(true);
      await apiFetch(`/api/messaging/conversations/${selectedConversationId}/status`, {
        method: "POST",
        token,
        body: {
          status,
          summary: bundle?.conversation?.summary ?? null,
          clearReservationDraft: status !== "needs_human",
        },
      });
      toast.success(status === "needs_human" ? "Conversa assumida para atendimento humano" : "Conversa devolvida para IA");
      await refetchAll();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setChangingMode(false);
    }
  }

  async function sendTestMessage() {
    try {
      setTesting(true);
      await apiFetch("/api/whatsapp/send-test", { method: "POST", token, body: {} });
      toast.success("Teste enviado");
      await refetchAll();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setTesting(false);
    }
  }

  const restaurantName = settings.brand_name?.trim() || settings.restaurant_name || "Restaurante";
  const chefName = settings.restaurant_chef || "Nao configurado";
  const restaurantLocation = settings.restaurant_location || settings.restaurant_address || "Nao configurado";
  const openingHours = `${formatTime(settings.horario_abertura)} - ${formatTime(settings.horario_fechamento)}`;

  return (
    <div className="space-y-6 p-6">
      <WhatsAppHeroSection
        realtimeConnected={realtime.connected}
        realtimeStatusLabel={realtimeStatusLabel}
        realtimeStatusDetail={realtimeStatusDetail}
        readyPublicChannelsCount={readyPublicChannels.length}
        conversationsCount={counts.conversations ?? 0}
        alertsCount={counts.alerts ?? 0}
        managerContactsCount={counts.managerContacts ?? 0}
        testing={testing}
        soundEnabled={soundEnabled}
        onRefetch={refetchAll}
        onToggleSound={() => setSoundEnabled(value => !value)}
        onSendTest={sendTestMessage}
        onOpenSettings={() => setLocation("/configuracoes")}
      />

      <section className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)_340px]">
        <aside className="space-y-4">
          <WhatsAppConversationsPanel
            conversations={conversations}
            selectedConversationId={selectedConversationId}
            onSelectConversation={setSelectedConversationId}
            search={search}
            onSearchChange={setSearch}
            channelFilter={channelFilter}
            onChannelFilterChange={setChannelFilter}
            operationalFilter={operationalFilter}
            onOperationalFilterChange={value => setOperationalFilter(value)}
            unreadConversationCount={unreadConversationCount}
            humanConversationCount={humanConversationCount}
            failedConversationCount={failedConversationCount}
            queuedConversationCount={queuedConversationCount}
            realtimeConnected={realtime.connected}
            realtimeIsStale={realtimeIsStale}
          />
          <WhatsAppRestaurantCard
            restaurantName={restaurantName}
            chefName={chefName}
            openingHours={openingHours}
            restaurantLocation={restaurantLocation}
          />
        </aside>

        <main className="space-y-4">
          <WhatsAppConversationPanel
            bundle={bundle}
            realtimeConnected={realtime.connected}
            realtimeIsStale={realtimeIsStale}
            realtimeStatusDetail={realtimeStatusDetail}
            hasPendingMessagesBelow={hasPendingMessagesBelow}
            onScrollToEnd={scrollMessagesToEnd}
            onSetConversationMode={setConversationMode}
            changingMode={changingMode}
            messagesViewportRef={messagesViewportRef}
            onRetryMessage={retryOutboundMessage}
            retryingMessageId={retryingMessageId}
          />
          <WhatsAppReplyCard
            channelLabel={bundle?.conversation ? channelTitle(bundle.conversation.channelCode) : "Sem conversa"}
            selectedConversationId={selectedConversationId}
            reply={reply}
            sending={sending}
            onReplyChange={setReply}
            onClearReply={() => setReply("")}
            onSendReply={sendReply}
            onReplyKeyDown={handleReplyKeyDown}
          />
        </main>

        <aside className="space-y-4">
          <WhatsAppChannelsPanel publicChannelsCount={publicChannels.length} publicDiagnostics={publicDiagnostics} />
          <WhatsAppManagerPanel
            tasksCount={counts.tasks ?? 0}
            alerts={(alertsQ.data?.alerts || []) as AnyRow[]}
            tasks={(tasksQ.data?.tasks || []) as AnyRow[]}
            documents={(documentsQ.data?.documents || []) as AnyRow[]}
            contacts={(contactsQ.data?.contacts || []) as AnyRow[]}
          />
        </aside>
      </section>
    </div>
  );
}
