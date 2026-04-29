export type InstagramDraftInstance = {
  instanceKey: string;
  houseKey: string;
  username: string;
  businessAccountId: string;
  accessToken: string;
  appSecret: string;
  webhookUrl: string;
  enabled: boolean;
};

export type InstagramDraftConfig = {
  defaultInstanceKey: string;
  instances: InstagramDraftInstance[];
};

function toText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function hashText(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function sanitizeInstagramDraftInstance(value: unknown, fallback: InstagramDraftInstance): InstagramDraftInstance {
  const record = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  return {
    instanceKey: typeof record.instanceKey === "string" && record.instanceKey.trim() ? record.instanceKey.trim() : fallback.instanceKey,
    houseKey: typeof record.houseKey === "string" ? record.houseKey.trim() : fallback.houseKey,
    username: typeof record.username === "string" ? record.username : fallback.username,
    businessAccountId: typeof record.businessAccountId === "string" ? record.businessAccountId : fallback.businessAccountId,
    accessToken: "",
    appSecret: "",
    webhookUrl: typeof record.webhookUrl === "string" ? record.webhookUrl : fallback.webhookUrl,
    enabled: typeof record.enabled === "boolean" ? record.enabled : fallback.enabled,
  };
}

export function stripInstagramDraftSecrets(config: InstagramDraftConfig): InstagramDraftConfig {
  return {
    ...config,
    instances: config.instances.map(instance => ({
      ...instance,
      accessToken: "",
      appSecret: "",
    })),
  };
}

export function computeInstagramDraftSignature(config: Pick<InstagramDraftConfig, "defaultInstanceKey" | "instances">) {
  return hashText(
    JSON.stringify({
      defaultInstanceKey: config.defaultInstanceKey,
      instances: config.instances.map(instance => ({
        instanceKey: toText(instance.instanceKey),
        houseKey: toText(instance.houseKey),
        username: toText(instance.username),
        businessAccountId: toText(instance.businessAccountId),
        webhookUrl: toText(instance.webhookUrl),
        enabled: instance.enabled,
      })),
    })
  );
}
