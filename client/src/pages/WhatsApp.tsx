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

export default function WhatsApp() {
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
  const bundle = bundleQ.data;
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
  const restaurantEvents = settings.restaurant_events || "Sem eventos cadastrados";
  const restaurantLocation = settings.restaurant_location || settings.restaurant_address || "Nao configurado";
  const openingHours = `${formatTime(settings.horario_abertura)} - ${formatTime(settings.horario_fechamento)}`;

  return (
    <div className="space-y-6 p-6">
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
                realtime.connected
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              {realtime.connected ? <Wifi className="mr-2 h-3.5 w-3.5" /> : <WifiOff className="mr-2 h-3.5 w-3.5" />}
              {realtimeStatusLabel}
            </Badge>
            <Button variant="outline" onClick={refetchAll} className="rounded-full border-slate-200 bg-white/80 text-slate-700 shadow-sm">
              <RefreshCw className="mr-2 h-4 w-4" />
              Recarregar
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSoundEnabled(value => !value)}
              className="rounded-full border-slate-200 bg-white/80 text-slate-700 shadow-sm"
            >
              {soundEnabled ? <Volume2 className="mr-2 h-4 w-4" /> : <VolumeX className="mr-2 h-4 w-4" />}
              {soundEnabled ? "Som ativo" : "Som pausado"}
            </Button>
            <Button onClick={sendTestMessage} disabled={testing} className="rounded-full bg-slate-950 text-white shadow-sm hover:bg-slate-800">
              <Sparkles className="mr-2 h-4 w-4" />
              {testing ? "Enviando..." : "Enviar teste"}
            </Button>
            <Button variant="ghost" onClick={() => setLocation("/configuracoes")} className="rounded-full text-slate-700 hover:bg-amber-50 hover:text-slate-950">
              <Settings2 className="mr-2 h-4 w-4" />
              Configuracoes
            </Button>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricTile
            label="Canais prontos"
            value={readyPublicChannels.length}
            detail="Publicos ativos e com configuracao completa"
            icon={Users}
          />
          <MetricTile
            label="Conversas"
            value={counts.conversations ?? 0}
            detail="Historico unificado do cliente"
            icon={MessageCircleReply}
          />
          <MetricTile
            label="Alertas do gerente"
            value={counts.alerts ?? 0}
            detail="Reservas grandes e capacidade"
            icon={Bell}
          />
          <MetricTile
            label="Memoria operacional"
            value={counts.managerContacts ?? 0}
            detail="Fornecedores e contatos do gerente"
            icon={Clock3}
          />
        </div>
        <div className="mt-4 text-xs text-slate-500">
          {realtimeStatusDetail}
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)_340px]">
        <aside className="space-y-4">
          <div className="rounded-[28px] border border-slate-200 bg-white/85 p-4 shadow-sm backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-950">Conversas</div>
                <div className="text-xs text-slate-500">Filtre por canal e responda por ordem de chegada.</div>
              </div>
              <Badge variant="secondary" className="rounded-full bg-slate-100 text-slate-700">{conversations.length}</Badge>
            </div>

            <div className="mt-4 space-y-3">
              <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar resumo ou canal" />
              <div className="flex flex-wrap gap-2">
                <OperationalPill label="Novas" value={unreadConversationCount} tone="amber" />
                <OperationalPill label="Humano" value={humanConversationCount} tone="sky" />
                <OperationalPill label="Erro" value={failedConversationCount} tone="rose" />
                <OperationalPill label="Fila" value={queuedConversationCount} />
              </div>
              <Tabs value={channelFilter} onValueChange={setChannelFilter} className="w-full">
                <TabsList className="grid w-full grid-cols-4 bg-slate-100/80">
                  <TabsTrigger value="all">Todos</TabsTrigger>
                  <TabsTrigger value="whatsapp">WhatsApp</TabsTrigger>
                  <TabsTrigger value="instagram">Instagram</TabsTrigger>
                  <TabsTrigger value="site_chat">Site</TabsTrigger>
                </TabsList>
              </Tabs>
              <Tabs value={operationalFilter} onValueChange={value => setOperationalFilter(value as ConversationOperationalFilter)} className="w-full">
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

            {realtime.connected && realtimeIsStale ? (
              <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
                O socket esta online, mas sem evento novo ha algum tempo. O polling de seguranca continua ativo.
              </div>
            ) : null}

            <ScrollArea className="h-[420px] pr-2 lg:h-[520px]">
              <div className="space-y-2">
                {conversations.length ? (
                  conversations.map((conversation: AnyRow) => (
                    <ConversationItem
                      key={conversation.id}
                      item={conversation}
                      active={conversation.id === selectedConversationId}
                      onSelect={() => setSelectedConversationId(conversation.id)}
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

          <div className="rounded-[28px] border border-slate-200 bg-white/85 p-4 shadow-sm backdrop-blur">
            <div className="text-sm font-semibold text-slate-950">Resumo do restaurante</div>
            <div className="mt-3 space-y-3 text-sm text-slate-700">
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Nome</div>
                <div className="mt-1 font-medium text-slate-950">{restaurantName}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Chef</div>
                <div className="mt-1 font-medium text-slate-950">{chefName}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Horario</div>
                <div className="mt-1 font-medium text-slate-950">{openingHours}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Localizacao</div>
                <div className="mt-1 font-medium text-slate-950">{restaurantLocation}</div>
              </div>
            </div>
          </div>
        </aside>

        <main className="space-y-4">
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
                          onClick={() => setConversationMode("needs_human")}
                          disabled={changingMode}
                          className="rounded-full border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                        >
                          Assumir humano
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setConversationMode("open")}
                          disabled={changingMode}
                          className="rounded-full border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                        >
                          Retomar IA
                        </Button>
                      )}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {bundle.identities?.map((identity: AnyRow) => (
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
                    {bundle.preferences.map((pref: AnyRow) => (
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
                        realtime.connected && !realtimeIsStale
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                          : "border-amber-200 bg-amber-50 text-amber-900"
                      }`}
                    >
                      {realtime.connected ? <Wifi className="mr-1 h-3.5 w-3.5" /> : <WifiOff className="mr-1 h-3.5 w-3.5" />}
                      {realtime.connected ? (realtimeIsStale ? "Socket sem eventos recentes" : "Socket online") : "Socket offline"}
                    </Badge>
                    <Badge variant="outline" className="rounded-full border-slate-200 text-slate-600">
                      {realtimeStatusDetail}
                    </Badge>
                    <Button
                      type="button"
                      variant={hasPendingMessagesBelow ? "default" : "outline"}
                      size="sm"
                      className={`rounded-full ${hasPendingMessagesBelow ? "bg-slate-950 text-white hover:bg-slate-800" : ""}`}
                      onClick={() => scrollMessagesToEnd()}
                    >
                      <ArrowDown className="mr-2 h-3.5 w-3.5" />
                      {hasPendingMessagesBelow ? "Novas mensagens" : "Ir ao fim"}
                    </Button>
                  </div>
                </div>

                <ScrollArea className="h-[300px] pr-3 lg:h-[420px]" viewportRef={messagesViewportRef}>
                  <div className="space-y-3">
                    {bundle.messages?.length ? (
                      bundle.messages.map((message: AnyRow) => (
                        <MessageBubble
                          key={message.id}
                          message={message}
                          retrying={retryingMessageId === message.id}
                          onRetry={
                            message.direction === "outbound" && ["failed", "queued"].includes(`${message.status || ""}`)
                              ? () => retryOutboundMessage(message.id)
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

          <div className="rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-sm backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-950">Responder cliente</div>
                <div className="text-xs text-slate-500">A mensagem vai para o historico e atualiza a conversa selecionada.</div>
              </div>
              <Badge variant="outline" className="rounded-full border-amber-200 bg-amber-50 text-amber-900">
                {bundle?.conversation ? channelTitle(bundle.conversation.channelCode) : "Sem conversa"}
              </Badge>
            </div>

            <div className="mt-4 space-y-3">
              <Label>Mensagem</Label>
              <Textarea
                value={reply}
                onChange={e => setReply(e.target.value)}
                onKeyDown={handleReplyKeyDown}
                placeholder="Escreva uma resposta natural, curta e humana..."
                className="min-h-[130px] resize-none rounded-2xl border-slate-200 bg-white"
              />
              <div className="text-xs text-slate-500">
                `Ctrl+Enter` envia sem tirar a mao do teclado.
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={() => setReply("")} disabled={!reply.trim()} className="rounded-full">
                  Limpar
                </Button>
                <Button onClick={sendReply} disabled={!selectedConversationId || !reply.trim() || sending} className="rounded-full bg-slate-950 text-white hover:bg-slate-800">
                  <Send className="mr-2 h-4 w-4" />
                  {sending ? "Enviando..." : "Enviar resposta"}
                </Button>
              </div>
            </div>
          </div>
        </main>

        <aside className="space-y-4">
          <div className="rounded-[28px] border border-slate-200 bg-white/85 p-4 shadow-sm backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-950">Canais integrados</div>
                <div className="text-xs text-slate-500">Estado da conexao e provedor usado.</div>
              </div>
              <Badge variant="secondary" className="rounded-full bg-slate-100 text-slate-700">
                {publicChannels.length}
              </Badge>
            </div>
            <div className="mt-4 space-y-2">
                {publicDiagnostics.map((channel: AnyRow) => (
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

          <div className="rounded-[28px] border border-slate-200 bg-white/85 p-4 shadow-sm backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-950">Gerente / Telegram</div>
                <div className="text-xs text-slate-500">Alertas, tarefas, documentos e contatos de apoio.</div>
              </div>
              <Badge variant="secondary" className="rounded-full bg-amber-100 text-amber-900">
                {counts.tasks ?? 0} tarefas
              </Badge>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">Alertas recentes</div>
                <div className="space-y-2">
                  {(alertsQ.data?.alerts || []).slice(0, 3).map((alert: AnyRow) => (
                    <SideItem key={alert.id} title={alert.title} text={alert.message} meta={`${alert.alertType} • ${alert.severity || "info"}`} />
                  ))}
                  {!alertsQ.data?.alerts?.length ? <div className="text-sm text-slate-500">Sem alertas recentes.</div> : null}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">Tarefas</div>
                <div className="space-y-2">
                  {(tasksQ.data?.tasks || []).slice(0, 3).map((task: AnyRow) => (
                    <SideItem key={task.id} title={task.title} text={task.description || task.priority || "Sem descricao"} meta={`${task.taskType} • ${task.status}`} />
                  ))}
                  {!tasksQ.data?.tasks?.length ? <div className="text-sm text-slate-500">Sem tarefas do gerente.</div> : null}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">Documentos</div>
                <div className="space-y-2">
                  {(documentsQ.data?.documents || []).slice(0, 3).map((doc: AnyRow) => (
                    <SideItem key={doc.id} title={doc.title} text={doc.description || doc.category || "Documento salvo"} meta={doc.status || "active"} />
                  ))}
                  {!documentsQ.data?.documents?.length ? <div className="text-sm text-slate-500">Sem documentos salvos.</div> : null}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">Contatos de apoio</div>
                <div className="space-y-2">
                  {(contactsQ.data?.contacts || []).slice(0, 3).map((contact: AnyRow) => (
                    <SideItem key={contact.id} title={contact.name} text={contact.company || contact.role || contact.phone || "Contato salvo"} meta={contact.contactType || "supplier"} />
                  ))}
                  {!contactsQ.data?.contacts?.length ? <div className="text-sm text-slate-500">Sem contatos de apoio.</div> : null}
                </div>
              </div>
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
}





