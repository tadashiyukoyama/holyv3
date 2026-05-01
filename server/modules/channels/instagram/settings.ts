import { eq } from "drizzle-orm";
import { db, schema } from "../../../db";
import { getSettingsMap } from "../../../messaging/settings";
import { isSecretMarker } from "@shared/settingsSecrets";
import { buildInstagramChannelConfig, normalizeInstagramInstanceConfig } from "./instances";
import type { InstagramSettingsMap } from "./types";

function toText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function isTruthySetting(value?: string | null) {
  return value === "true" || value === "1" || value === "on";
}

export function preserveInstagramSecretValue(nextValue: unknown, fallbackValue: string | null | undefined) {
  const nextText = toText(nextValue);
  if (!nextText || isSecretMarker(nextText)) return fallbackValue ?? "";
  return nextText;
}

export function buildInstagramChannelConfigForSettings(
  settings: InstagramSettingsMap,
  existingConfig?: Record<string, unknown> | null
) {
  return (
    buildInstagramChannelConfig(settings, existingConfig) ?? {
      enabledSetting: settings.instagram_enabled ?? "",
      username: settings.instagram_username ?? "",
      accessToken: settings.instagram_access_token ?? "",
      businessAccountId: settings.instagram_business_account_id ?? "",
      webhookUrl: settings.instagram_webhook_url ?? "",
      appSecret: settings.instagram_app_secret ?? "",
      defaultInstanceKey: "instagram_scs",
      instances: [],
    }
  );
}

export function mergeInstagramChannelConfigForPersist(
  incomingConfig: Record<string, unknown>,
  currentConfig: Record<string, unknown> | null | undefined,
  settings: InstagramSettingsMap
) {
  const normalizedCurrent = normalizeInstagramInstanceConfig(currentConfig, settings);
  const currentByKey = new Map(normalizedCurrent.instances.map(instance => [instance.instanceKey, instance]));
  const currentDefault = normalizedCurrent.defaultInstanceKey;
  const incomingInstances = Array.isArray(incomingConfig.instances) ? incomingConfig.instances : [];

  if (!incomingInstances.length) {
    return buildInstagramChannelConfigForSettings(settings, currentConfig);
  }

  const mergedInstances = incomingInstances.map((rawInstance, index) => {
    const record = rawInstance && typeof rawInstance === "object" && !Array.isArray(rawInstance) ? (rawInstance as Record<string, unknown>) : {};
    const instanceKey = toText(record.instanceKey) || currentDefault || `instagram_instance_${index + 1}`;
    const fallbackInstance = currentByKey.get(instanceKey) ?? normalizedCurrent.instances[index] ?? null;

    return {
      instanceKey,
      houseKey: typeof record.houseKey === "string" ? record.houseKey.trim() || null : fallbackInstance?.houseKey ?? null,
      username: typeof record.username === "string" ? record.username.trim() : fallbackInstance?.username ?? "",
      businessAccountId: typeof record.businessAccountId === "string" ? record.businessAccountId.trim() : fallbackInstance?.businessAccountId ?? "",
      accessToken: preserveInstagramSecretValue(record.accessToken, fallbackInstance?.accessToken),
      appSecret: preserveInstagramSecretValue(record.appSecret, fallbackInstance?.appSecret),
      webhookUrl: typeof record.webhookUrl === "string" ? record.webhookUrl.trim() : fallbackInstance?.webhookUrl ?? "",
      enabled: typeof record.enabled === "boolean" ? record.enabled : fallbackInstance?.enabled ?? true,
    };
  });

  const persistedConfig = {
    ...incomingConfig,
    defaultInstanceKey: toText(incomingConfig.defaultInstanceKey) || currentDefault || mergedInstances[0]?.instanceKey || null,
    instances: mergedInstances,
  };

  const validated = normalizeInstagramInstanceConfig(persistedConfig, settings);
  if (!validated.instances.length) {
    return buildInstagramChannelConfigForSettings(settings, currentConfig);
  }

  return persistedConfig;
}

export async function upsertInstagramChannelConfig(input: { config: Record<string, unknown>; enabled?: boolean | null }) {
  const settings = await getSettingsMap();

  const currentRows = await db
    .select()
    .from(schema.messagingChannels)
    .where(eq(schema.messagingChannels.code, "instagram"))
    .limit(1);
  const current = currentRows[0] ?? null;
  const enabled = typeof input.enabled === "boolean" ? input.enabled : current?.enabled ?? isTruthySetting(settings.instagram_enabled ?? "true");
  const incomingConfig = input.config && typeof input.config === "object" && !Array.isArray(input.config) ? input.config : {};
  const persistedConfig = mergeInstagramChannelConfigForPersist(
    incomingConfig,
    (current?.config as Record<string, unknown> | null) ?? null,
    settings
  );

  if (!persistedConfig) {
    throw new Error("invalid_instagram_config");
  }

  await db
    .insert(schema.messagingChannels)
    .values({
      code: "instagram",
      name: current?.name ?? "Instagram",
      kind: current?.kind ?? "public",
      provider: current?.provider ?? "meta",
      enabled,
      config: persistedConfig as Record<string, unknown>,
    })
    .onDuplicateKeyUpdate({
      set: {
        name: current?.name ?? "Instagram",
        kind: current?.kind ?? "public",
        provider: current?.provider ?? "meta",
        enabled,
        config: persistedConfig as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });

  const rows = await db
    .select()
    .from(schema.messagingChannels)
    .where(eq(schema.messagingChannels.code, "instagram"))
    .limit(1);
  return rows[0] ?? null;
}
