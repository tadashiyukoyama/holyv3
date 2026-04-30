export const DEFAULT_CHANNELS = [
  { code: "whatsapp", name: "WhatsApp", kind: "public", provider: "meta", enabled: false },
  { code: "instagram", name: "Instagram", kind: "public", provider: "meta", enabled: false },
  { code: "site_chat", name: "Chat do Site", kind: "public", provider: "web", enabled: true },
  { code: "telegram", name: "Telegram", kind: "internal", provider: "telegram", enabled: true },
] as const;

export const RESERVATION_DRAFT_KEY = "reservation_draft";
export const SERVICE_CAPTURE_DRAFT_KEY = "service_capture_draft";
export const RESERVATION_DRAFT_TTL_MS = 6 * 60 * 60 * 1000;
export const HUMAN_HANDOFF_AUTO_RELEASE_MINUTES = 10;
export const HUMAN_HANDOFF_AUTO_RELEASE_MS = HUMAN_HANDOFF_AUTO_RELEASE_MINUTES * 60 * 1000;

