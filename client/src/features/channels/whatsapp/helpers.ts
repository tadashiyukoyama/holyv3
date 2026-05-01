export function formatDateTime(value?: string | null) {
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

export function formatTime(value?: string | null) {
  if (!value) return "-";
  return `${value}`.slice(0, 5);
}

export function toTimestamp(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  const timestamp = date.getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

export function formatRelativeTime(value?: string | null) {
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

export function formatConversationActivity(value?: string | null) {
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

export function channelTitle(code?: string | null) {
  const normalized = `${code ?? ""}`.trim().toLowerCase();
  if (normalized === "whatsapp") return "WhatsApp";
  if (normalized === "instagram") return "Instagram";
  if (normalized === "site_chat") return "Site Chat";
  if (normalized === "telegram") return "Telegram";
  return code || "Canal";
}

export function isGenericConversationTitle(value?: string | null) {
  const normalized = `${value ?? ""}`.trim().toLowerCase();
  return !normalized || ["visitante", "visitante do site", "visitante site", "cliente", "holy water", "holywater", "whatsapp", "instagram", "site chat"].includes(normalized);
}

export function playInboundTone() {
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
