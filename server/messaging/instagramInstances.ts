export type InstagramInstanceConfig = {
  instanceKey: string;
  houseKey: string | null;
  username: string;
  businessAccountId: string;
  accessToken: string;
  appSecret: string;
  webhookUrl: string;
  enabled: boolean;
};

export type InstagramInstanceConfigCollection = {
  source: "legacy" | "config";
  defaultInstanceKey: string | null;
  instances: InstagramInstanceConfig[];
};

export type InstagramInstanceMatchInput = {
  instanceKey?: string | null;
  houseKey?: string | null;
  recipientId?: string | null;
  entryId?: string | null;
  senderUsername?: string | null;
};

export type InstagramChannelConfig = {
  enabledSetting: string;
  username: string;
  accessToken: string;
  businessAccountId: string;
  webhookUrl: string;
  appSecret: string;
  defaultInstanceKey: string | null;
  instances: InstagramInstanceConfig[];
};

type LegacyInstagramSettings = Record<string, string | undefined>;

type InstagramInstanceConfigShape = {
  instanceKey?: unknown;
  houseKey?: unknown;
  username?: unknown;
  businessAccountId?: unknown;
  accessToken?: unknown;
  appSecret?: unknown;
  webhookUrl?: unknown;
  enabled?: unknown;
};

function toText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function toNullableText(value: unknown) {
  const text = toText(value);
  return text || null;
}

function toComparableText(value: unknown) {
  return toText(value).toLowerCase();
}

function toBoolean(value: unknown, fallback = false) {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (!normalized) return fallback;
    return normalized === "true" || normalized === "1" || normalized === "on" || normalized === "yes";
  }
  return fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isLegacyScsInstance(instance: Pick<InstagramInstanceConfig, "instanceKey" | "houseKey"> | null | undefined) {
  if (!instance) return false;
  return instance.instanceKey === "instagram_scs" || toComparableText(instance.houseKey) === "scs";
}

function normalizeInstagramInstanceShape(value: unknown, fallbackInstanceKey: string): InstagramInstanceConfig | null {
  if (!isRecord(value)) return null;
  const shape = value as InstagramInstanceConfigShape;

  const instanceKey = toText(shape.instanceKey) || fallbackInstanceKey;
  const username = toText(shape.username);
  const businessAccountId = toText(shape.businessAccountId);
  const accessToken = toText(shape.accessToken);
  const appSecret = toText(shape.appSecret);
  const webhookUrl = toText(shape.webhookUrl);
  const houseKey = toNullableText(shape.houseKey);

  if (!instanceKey || !username || !businessAccountId || !accessToken || !webhookUrl) {
    return null;
  }

  return {
    instanceKey,
    houseKey,
    username,
    businessAccountId,
    accessToken,
    appSecret,
    webhookUrl,
    enabled: toBoolean(shape.enabled, true),
  };
}

function buildLegacyInstagramInstance(settings: LegacyInstagramSettings): InstagramInstanceConfig | null {
  const username = toText(settings.instagram_username);
  const accessToken = toText(settings.instagram_access_token);
  const businessAccountId = toText(settings.instagram_business_account_id);
  const appSecret = toText(settings.instagram_app_secret);
  const webhookUrl = toText(settings.instagram_webhook_url);

  if (!username || !accessToken || !businessAccountId || !webhookUrl) {
    return null;
  }

  return {
    instanceKey: "instagram_scs",
    houseKey: "scs",
    username,
    businessAccountId,
    accessToken,
    appSecret,
    webhookUrl,
    enabled: toBoolean(settings.instagram_enabled, false),
  };
}

export function buildInstagramChannelConfig(
  settings: LegacyInstagramSettings,
  existingConfig?: Record<string, unknown> | null
): InstagramChannelConfig | null {
  const normalized = normalizeInstagramInstanceConfig(existingConfig, settings);
  const defaultInstance =
    normalized.instances.find(instance => instance.instanceKey === normalized.defaultInstanceKey) ??
    normalized.instances[0] ??
    null;
  if (!defaultInstance) return null;

  return {
    enabledSetting: toText(settings.instagram_enabled),
    username: defaultInstance.username,
    accessToken: defaultInstance.accessToken,
    businessAccountId: defaultInstance.businessAccountId,
    webhookUrl: defaultInstance.webhookUrl,
    appSecret: defaultInstance.appSecret,
    defaultInstanceKey: normalized.defaultInstanceKey,
    instances: normalized.instances.map(instance => ({ ...instance })),
  };
}

export function resolveInstagramInstance(
  collection: InstagramInstanceConfigCollection,
  input: InstagramInstanceMatchInput
): InstagramInstanceConfig | null {
  const instances = collection.instances;
  if (!instances.length) return null;

  const targetInstanceKey = toComparableText(input.instanceKey);
  if (targetInstanceKey) {
    const byInstanceKey = instances.find(instance => instance.instanceKey.toLowerCase() === targetInstanceKey);
    if (byInstanceKey) return byInstanceKey;
  }

  const targetHouseKey = toComparableText(input.houseKey);
  if (targetHouseKey) {
    const byHouseKey = instances.find(instance => toComparableText(instance.houseKey) === targetHouseKey);
    if (byHouseKey) return byHouseKey;
  }

  const targetRecipientId = toText(input.recipientId);
  if (targetRecipientId) {
    const byRecipientId = instances.find(
      instance =>
        instance.businessAccountId === targetRecipientId ||
        instance.instanceKey === targetRecipientId ||
        toComparableText(instance.username) === toComparableText(targetRecipientId)
    );
    if (byRecipientId) return byRecipientId;
  }

  const targetEntryId = toText(input.entryId);
  if (targetEntryId) {
    const byEntryId = instances.find(
      instance =>
        instance.businessAccountId === targetEntryId ||
        instance.instanceKey === targetEntryId ||
        toComparableText(instance.username) === toComparableText(targetEntryId)
    );
    if (byEntryId) return byEntryId;
  }

  const targetUsername = toComparableText(input.senderUsername).replace(/^@+/, "");
  if (targetUsername) {
    const byUsername = instances.find(instance => toComparableText(instance.username).replace(/^@+/, "") === targetUsername);
    if (byUsername) return byUsername;
  }

  if (collection.defaultInstanceKey) {
    const byDefault = instances.find(instance => instance.instanceKey === collection.defaultInstanceKey);
    if (byDefault) return byDefault;
  }

  return instances.find(instance => instance.enabled) ?? instances[0] ?? null;
}

export function buildInstagramExternalId(instance: Pick<InstagramInstanceConfig, "instanceKey" | "houseKey"> | null | undefined, senderId: string) {
  const normalizedSenderId = toText(senderId);
  if (!normalizedSenderId) return "";
  if (isLegacyScsInstance(instance)) return normalizedSenderId;
  const instanceKey = toText(instance?.instanceKey);
  if (!instanceKey) return normalizedSenderId;
  return `${instanceKey}:${normalizedSenderId}`;
}

export function extractInstagramSenderId(externalId: string) {
  const normalizedExternalId = toText(externalId);
  if (!normalizedExternalId) return "";
  const separatorIndex = normalizedExternalId.indexOf(":");
  if (separatorIndex <= 0) return normalizedExternalId;
  const prefix = normalizedExternalId.slice(0, separatorIndex);
  if (!prefix.startsWith("instagram_")) return normalizedExternalId;
  return normalizedExternalId.slice(separatorIndex + 1).trim() || normalizedExternalId;
}

export function normalizeInstagramInstanceConfig(
  config: Record<string, unknown> | null | undefined,
  legacySettings?: LegacyInstagramSettings
): InstagramInstanceConfigCollection {
  const instancesValue = config && isRecord(config) ? config.instances : null;
  const defaultInstanceKey = config && isRecord(config) ? toNullableText(config.defaultInstanceKey) : null;

  const instances = Array.isArray(instancesValue)
    ? instancesValue
        .map((item, index) => normalizeInstagramInstanceShape(item, `instagram_instance_${index + 1}`))
        .filter((item): item is InstagramInstanceConfig => Boolean(item))
    : [];

  if (instances.length) {
    return {
      source: "config",
      defaultInstanceKey: defaultInstanceKey || instances[0]?.instanceKey || null,
      instances,
    };
  }

  const legacyInstance = legacySettings ? buildLegacyInstagramInstance(legacySettings) : null;
  return {
    source: "legacy",
    defaultInstanceKey: legacyInstance?.instanceKey ?? null,
    instances: legacyInstance ? [legacyInstance] : [],
  };
}
