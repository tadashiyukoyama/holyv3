import { buildHolywaterPublicWebhookUrl } from "@shared/runtimeUrls";
import {
  computeInstagramDraftSignature,
  sanitizeInstagramDraftInstance,
  stripInstagramDraftSecrets,
} from "@shared/instagramDraft";
import type { PublicInstagramInstanceStatus, PublicMessagingStatus } from "@shared/messagingStatus";
import type {
  InstagramConfigDraft,
  InstagramInstanceDraft,
  SettingsDraft,
  StoredInstagramConfigDraft,
} from "./types";

function getDefaultPublicWebhookUrl(channelCode: "whatsapp" | "instagram" | "telegram") {
  if (typeof window === "undefined") return buildHolywaterPublicWebhookUrl(channelCode);
  return `${window.location.origin}/webhooks/messaging/${channelCode}`;
}

export const DEFAULT_SETTINGS: SettingsDraft = {
  horario_abertura: "10:00",
  horario_fechamento: "23:00",
  tempo_medio_mesa: "60",
  jundiai_reservations_blocked: "false",
  scs_reservations_blocked: "false",
  brand_name: "",
  brand_logo_url: "",
  brand_primary_color: "#2563eb",
  brand_secondary_color: "#0f172a",
  brand_accent_color: "#f59e0b",
  restaurant_name: "",
  restaurant_chef: "",
  restaurant_structure: "",
  restaurant_location: "",
  restaurant_events: "",
  restaurant_notes: "",
  webhook_ingest_secret: "",
  whatsapp_enabled: "true",
  whatsapp_phone_number: "",
  whatsapp_phone_number_id: "",
  whatsapp_access_token: "",
  whatsapp_business_account_id: "",
  whatsapp_webhook_url: getDefaultPublicWebhookUrl("whatsapp"),
  whatsapp_webhook_secret: "",
  whatsapp_verify_token: "",
  whatsapp_app_secret: "",
  instagram_enabled: "true",
  instagram_username: "",
  instagram_access_token: "",
  instagram_business_account_id: "",
  instagram_webhook_url: getDefaultPublicWebhookUrl("instagram"),
  instagram_webhook_secret: "",
  instagram_app_secret: "",
  facebook_url: "",
  telegram_enabled: "true",
  telegram_bot_token: "",
  telegram_chat_id: "",
  telegram_webhook_url: getDefaultPublicWebhookUrl("telegram"),
  openai_api_key: "",
  openai_model: "gpt-4o-mini",
  site_chat_enabled: "true",
  site_chat_widget_key: "",
  site_chat_webhook_url: "",
};

export function isEnabled(value?: string) {
  return value === "true" || value === "1" || value === "on";
}

export function updateEnabled(value: boolean) {
  return value ? "true" : "false";
}

const DIAGNOSTIC_KEY_LABELS: Record<string, Record<string, string>> = {
  whatsapp: {
    phoneNumber: "Número comercial",
    phoneNumberId: "Phone number ID",
    accessToken: "Access token",
    businessAccountId: "WABA / Business account ID",
    webhookUrl: "Webhook URL",
    verifyToken: "Token de verificação",
    webhookSecret: "Segredo interno",
    appSecret: "App secret",
  },
  instagram: {
    username: "Usuario",
    accessToken: "Access token",
    businessAccountId: "Business account ID",
    webhookUrl: "Webhook URL",
    appSecret: "App secret",
  },
  telegram: {
    botToken: "Bot token",
    chatId: "Chat ID",
    webhookUrl: "Webhook URL",
  },
  site_chat: {
    widgetKey: "Widget key",
    webhookUrl: "Webhook URL",
  },
};

export function formatDiagnosticKey(channelCode: string, key: string) {
  return DIAGNOSTIC_KEY_LABELS[channelCode]?.[key] || key;
}

const SAO_PAULO_TIME_ZONE = "America/Sao_Paulo";
const dateTimeFormatter = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: SAO_PAULO_TIME_ZONE,
});

export function formatDiagnosticDateTime(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return dateTimeFormatter.format(date);
}

function createLegacyInstagramInstanceDraft(input: SettingsDraft, houseKey: string, instanceKey: string): InstagramInstanceDraft {
  return {
    instanceKey,
    houseKey,
    username: input.instagram_username ?? "",
    businessAccountId: input.instagram_business_account_id ?? "",
    accessToken: "",
    appSecret: "",
    webhookUrl: input.instagram_webhook_url ?? getDefaultPublicWebhookUrl("instagram"),
    enabled: isEnabled(input.instagram_enabled),
  };
}

function createEmptyInstagramInstanceDraft(houseKey: string, instanceKey: string): InstagramInstanceDraft {
  return {
    instanceKey,
    houseKey,
    username: "",
    businessAccountId: "",
    accessToken: "",
    appSecret: "",
    webhookUrl: getDefaultPublicWebhookUrl("instagram"),
    enabled: false,
  };
}

function normalizeInstagramInstanceDraft(
  instance: PublicInstagramInstanceStatus | undefined,
  fallback: InstagramInstanceDraft
): InstagramInstanceDraft {
  if (!instance) return fallback;
  return {
    instanceKey: typeof instance.instanceKey === "string" && instance.instanceKey.trim() ? instance.instanceKey : fallback.instanceKey,
    houseKey: typeof instance.houseKey === "string" && instance.houseKey.trim() ? instance.houseKey : fallback.houseKey,
    username: typeof instance.username === "string" ? instance.username : fallback.username,
    businessAccountId: typeof instance.businessAccountId === "string" ? instance.businessAccountId : fallback.businessAccountId,
    accessToken: fallback.accessToken,
    appSecret: fallback.appSecret,
    webhookUrl: typeof instance.webhookUrl === "string" ? instance.webhookUrl : fallback.webhookUrl,
    enabled: typeof instance.enabled === "boolean" ? instance.enabled : Boolean(instance.enabled),
  };
}

export function normalizeInstagramConfigDraft(
  statusData: PublicMessagingStatus | undefined,
  draft: SettingsDraft
): InstagramConfigDraft {
  const normalized = statusData?.instagramInstances;
  const statusInstances = Array.isArray(normalized?.instances) ? normalized.instances : [];

  const scsFallback = createLegacyInstagramInstanceDraft(draft, "scs", "instagram_scs");
  const jundiaiFallback = createEmptyInstagramInstanceDraft("jundiai", "instagram_jundiai");
  const statusByKey = new Map<string, PublicInstagramInstanceStatus>();
  const statusByHouse = new Map<string, PublicInstagramInstanceStatus>();
  for (const instance of statusInstances as PublicInstagramInstanceStatus[]) {
    if (typeof instance.instanceKey === "string" && instance.instanceKey.trim()) {
      statusByKey.set(instance.instanceKey.trim(), instance);
    }
    if (typeof instance.houseKey === "string" && instance.houseKey.trim()) {
      statusByHouse.set(instance.houseKey.trim().toLowerCase(), instance);
    }
  }

  const scsInstance = normalizeInstagramInstanceDraft(
    statusByKey.get("instagram_scs") ?? statusByHouse.get("scs"),
    scsFallback
  );
  const jundiaiInstance = normalizeInstagramInstanceDraft(
    statusByKey.get("instagram_jundiai") ?? statusByHouse.get("jundiai"),
    jundiaiFallback
  );

  const normalizedDraft = {
    defaultInstanceKey:
      typeof normalized?.defaultInstanceKey === "string" && normalized.defaultInstanceKey.trim()
        ? normalized.defaultInstanceKey.trim()
        : "instagram_scs",
    instances: [scsInstance, jundiaiInstance],
  };

  return stripInstagramDraftSecrets(normalizedDraft);
}

export function normalizeInstagramConfigPayload(config: InstagramConfigDraft) {
  return {
    defaultInstanceKey: config.defaultInstanceKey,
    instances: config.instances.map(instance => ({
      instanceKey: instance.instanceKey.trim(),
      houseKey: instance.houseKey.trim() || null,
      username: instance.username.trim(),
      businessAccountId: instance.businessAccountId.trim(),
      accessToken: instance.accessToken.trim(),
      appSecret: instance.appSecret.trim(),
      webhookUrl: instance.webhookUrl.trim(),
      enabled: instance.enabled,
    })),
  };
}

export function mergeInstagramConfigDraft(base: InstagramConfigDraft, overlay: InstagramConfigDraft | null | undefined): InstagramConfigDraft {
  if (!overlay) return base;

  const overlayByKey = new Map<string, InstagramInstanceDraft>();
  for (const instance of overlay.instances) {
    if (instance.instanceKey.trim()) {
      overlayByKey.set(instance.instanceKey.trim(), instance);
    }
  }

  return {
    defaultInstanceKey: overlay.defaultInstanceKey?.trim() || base.defaultInstanceKey,
    instances: base.instances.map((baseInstance, index) => {
      const overlayInstance =
        overlayByKey.get(baseInstance.instanceKey.trim()) ??
        overlay.instances[index] ??
        null;

      if (!overlayInstance) return baseInstance;

      return {
        ...baseInstance,
        instanceKey: overlayInstance.instanceKey?.trim() || baseInstance.instanceKey,
        houseKey: overlayInstance.houseKey?.trim() || baseInstance.houseKey,
        username: overlayInstance.username?.trim() ? overlayInstance.username : baseInstance.username,
        businessAccountId: overlayInstance.businessAccountId?.trim() ? overlayInstance.businessAccountId : baseInstance.businessAccountId,
        accessToken: overlayInstance.accessToken?.trim() ? overlayInstance.accessToken : baseInstance.accessToken,
        appSecret: overlayInstance.appSecret?.trim() ? overlayInstance.appSecret : baseInstance.appSecret,
        webhookUrl: overlayInstance.webhookUrl?.trim() ? overlayInstance.webhookUrl : baseInstance.webhookUrl,
        enabled: typeof overlayInstance.enabled === "boolean" ? overlayInstance.enabled : baseInstance.enabled,
      };
    }),
  };
}

export const INSTAGRAM_CONFIG_DRAFT_STORAGE_KEY = "holywater.instagram.multi_instance.draft";

export function readStoredInstagramConfigDraft(): StoredInstagramConfigDraft | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(INSTAGRAM_CONFIG_DRAFT_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredInstagramConfigDraft> | Partial<InstagramConfigDraft> | null;
    if (!parsed || typeof parsed !== "object") return null;
    if (!("baseSignature" in parsed) || typeof (parsed as StoredInstagramConfigDraft).baseSignature !== "string") return null;
    const baseSignature = (parsed as StoredInstagramConfigDraft).baseSignature.trim();
    const draftSource =
      "draft" in parsed && parsed.draft && typeof parsed.draft === "object"
        ? (parsed.draft as Partial<InstagramConfigDraft>)
        : null;
    if (!baseSignature || !draftSource || !Array.isArray(draftSource.instances) || !draftSource.instances.length) return null;
    const hasAnyMeaningfulValue = draftSource.instances.some(instance => {
      if (!instance || typeof instance !== "object" || Array.isArray(instance)) return false;
      return Object.values(instance as Record<string, unknown>).some(value => {
        if (typeof value === "string") return value.trim().length > 0;
        return Boolean(value);
      });
    });
    if (!hasAnyMeaningfulValue) return null;
    const fallbackScs = createLegacyInstagramInstanceDraft(DEFAULT_SETTINGS, "scs", "instagram_scs");
    const fallbackJundiai = createEmptyInstagramInstanceDraft("jundiai", "instagram_jundiai");
    return {
      baseSignature,
      draft: {
        defaultInstanceKey:
          typeof draftSource.defaultInstanceKey === "string" && draftSource.defaultInstanceKey.trim()
            ? draftSource.defaultInstanceKey.trim()
            : "instagram_scs",
        instances: draftSource.instances.map((instance, index) =>
          sanitizeInstagramDraftInstance(instance, index === 0 ? fallbackScs : fallbackJundiai)
        ),
      },
    };
  } catch {
    return null;
  }
}

export function writeStoredInstagramConfigDraft(config: InstagramConfigDraft, baseSignature: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    INSTAGRAM_CONFIG_DRAFT_STORAGE_KEY,
    JSON.stringify({
      baseSignature,
      draft: stripInstagramDraftSecrets(config),
    } satisfies StoredInstagramConfigDraft)
  );
}

export function clearStoredInstagramConfigDraft() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(INSTAGRAM_CONFIG_DRAFT_STORAGE_KEY);
}

export function getSettingsDefaultPublicWebhookUrl(channelCode: "whatsapp" | "instagram" | "telegram") {
  return getDefaultPublicWebhookUrl(channelCode);
}

export function getInstagramDraftSignature(config: InstagramConfigDraft) {
  return computeInstagramDraftSignature(config);
}
