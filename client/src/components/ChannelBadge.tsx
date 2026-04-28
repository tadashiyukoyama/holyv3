import { MessageSquareText } from "lucide-react";
import { siInstagram, siTelegram, siWhatsapp } from "simple-icons";

type BrandIcon = { path: string; hex: string };

type ChannelCode = "whatsapp" | "instagram" | "site_chat" | "telegram" | string;

type ChannelMeta = {
  label: string;
  toneClass: string;
  icon?: BrandIcon;
};

const CHANNEL_META: Record<string, ChannelMeta> = {
  whatsapp: {
    label: "WhatsApp",
    toneClass: "border-emerald-200 bg-emerald-50 text-emerald-900",
    icon: siWhatsapp as BrandIcon,
  },
  instagram: {
    label: "Instagram",
    toneClass: "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-900",
    icon: siInstagram as BrandIcon,
  },
  telegram: {
    label: "Telegram",
    toneClass: "border-sky-200 bg-sky-50 text-sky-900",
    icon: siTelegram as BrandIcon,
  },
  site_chat: {
    label: "Site chat",
    toneClass: "border-slate-200 bg-slate-50 text-slate-900",
  },
};

function ChannelFallbackIcon({ code, className = "h-4 w-4" }: { code?: ChannelCode; className?: string }) {
  if (code === "site_chat") return <MessageSquareText className={className} />;
  return <MessageSquareText className={className} />;
}

function SimpleIconSvg({ icon, className = "h-4 w-4" }: { icon: BrandIcon; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d={icon.path} />
    </svg>
  );
}

export function getChannelMeta(code?: ChannelCode | null) {
  const normalized = (code || "").toLowerCase().replace(/-/g, "_");
  return CHANNEL_META[normalized] || {
    label: code ? code.replace(/_/g, " ") : "Canal",
    toneClass: "border-slate-200 bg-slate-50 text-slate-900",
  };
}

export function channelLabel(code?: ChannelCode | null) {
  return getChannelMeta(code).label;
}

export function ChannelLogo({ code, className = "h-5 w-5" }: { code?: ChannelCode | null; className?: string }) {
  const meta = getChannelMeta(code);
  const icon = meta.icon;
  const label = meta.label;

  return (
    <span
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border"
      style={icon ? { color: icon.hex, backgroundColor: `${icon.hex}18`, borderColor: `${icon.hex}33` } : undefined}
      aria-hidden="true"
      title={label}
    >
      {icon ? <SimpleIconSvg icon={icon} className={className} /> : <ChannelFallbackIcon code={code || undefined} className={className} />}
    </span>
  );
}

export function ChannelBadge({ code, className = "" }: { code?: ChannelCode | null; className?: string }) {
  const meta = getChannelMeta(code);
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${meta.toneClass} ${className}`.trim()}>
      <ChannelLogo code={code} className="h-4 w-4" />
      <span>{meta.label}</span>
    </span>
  );
}