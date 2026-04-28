export const HOLYWATER_PUBLIC_SITE_ORIGIN = "https://holywaterbeer.com";
export const HOLYWATER_PUBLIC_APP_ORIGIN = "https://app.meugerenciador.pro";

export const HOLYWATER_LEGACY_PUBLIC_ORIGINS = [
  "https://meugerenciador.pro",
  "https://www.meugerenciador.pro",
] as const;

export const HOLYWATER_PUBLIC_SITE_ALT_ORIGINS = [
  "https://www.holywaterbeer.com",
  "https://holywaterbeer.com.br",
  "https://www.holywaterbeer.com.br",
] as const;

export const HOLYWATER_LOCAL_DEV_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
] as const;

export const HOLYWATER_DEFAULT_ALLOWED_ORIGINS = [
  ...HOLYWATER_LEGACY_PUBLIC_ORIGINS,
  HOLYWATER_PUBLIC_APP_ORIGIN,
  HOLYWATER_PUBLIC_SITE_ORIGIN,
  ...HOLYWATER_PUBLIC_SITE_ALT_ORIGINS,
  ...HOLYWATER_LOCAL_DEV_ORIGINS,
] as const;

export function buildHolywaterPublicSiteUrl(path: string) {
  return new URL(path, `${HOLYWATER_PUBLIC_SITE_ORIGIN}/`).toString();
}

export function buildHolywaterPublicAppUrl(path: string) {
  return new URL(path, `${HOLYWATER_PUBLIC_APP_ORIGIN}/`).toString();
}

export function buildHolywaterPublicWebhookUrl(channelCode: "whatsapp" | "instagram" | "telegram") {
  return buildHolywaterPublicAppUrl(`/webhooks/messaging/${channelCode}`);
}
