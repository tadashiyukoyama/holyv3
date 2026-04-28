export type WhatsAppDeliveryMode = "cloud_api" | "bridge" | "unconfigured";

type WhatsAppDeliveryConfig = Record<string, unknown> | null | undefined;

export function readConfigString(config: WhatsAppDeliveryConfig, key: string) {
  const value = config?.[key];
  return typeof value === "string" ? value.trim() : "";
}

export function hasWhatsAppCloudApiConfig(config: WhatsAppDeliveryConfig) {
  return Boolean(readConfigString(config, "phoneNumberId") && readConfigString(config, "accessToken"));
}

export function hasWhatsAppBridgeConfig(config: WhatsAppDeliveryConfig) {
  return Boolean(readConfigString(config, "webhookUrl") && readConfigString(config, "webhookSecret"));
}

export function resolveWhatsAppDeliveryMode(config: WhatsAppDeliveryConfig): WhatsAppDeliveryMode {
  if (hasWhatsAppCloudApiConfig(config)) return "cloud_api";
  if (hasWhatsAppBridgeConfig(config)) return "bridge";
  return "unconfigured";
}

export function getWhatsAppRequiredConfigKeys(config: WhatsAppDeliveryConfig) {
  if (resolveWhatsAppDeliveryMode(config) === "bridge") {
    return ["webhookUrl", "webhookSecret"] as const;
  }

  return ["phoneNumberId", "accessToken", "businessAccountId", "webhookUrl", "verifyToken"] as const;
}
