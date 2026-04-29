import { SECRET_SETTINGS_MARKER } from "./settingsSecrets";

export type PublicMessagingChannel = {
  code: string;
  name: string;
  kind: string;
  provider: string;
  enabled: boolean;
};

export type PublicInstagramInstanceStatus = {
  instanceKey: string;
  houseKey: string | null;
  username: string;
  businessAccountId: string;
  webhookUrl: string;
  enabled: boolean;
  configured: boolean;
  accessTokenConfigured: boolean;
  appSecretConfigured: boolean;
};

export type PublicInstagramInstanceCollection = {
  source: "legacy" | "config";
  defaultInstanceKey: string | null;
  instances: PublicInstagramInstanceStatus[];
};

export type PublicMessagingStatus = {
  channels: PublicMessagingChannel[];
  diagnostics: Array<Record<string, unknown>>;
  instagramInstances: PublicInstagramInstanceCollection;
  counts: {
    contacts: number;
    conversations: number;
    messages: number;
    alerts: number;
    tasks: number;
    documents: number;
    managerContacts: number;
  };
};

type InstagramInstanceLike = {
  instanceKey: string;
  houseKey: string | null;
  username: string;
  businessAccountId: string;
  accessToken?: string | null;
  appSecret?: string | null;
  webhookUrl: string;
  enabled: boolean;
};

function toText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function isConfiguredValue(value: unknown) {
  const normalized = toText(value);
  return Boolean(normalized) && normalized !== SECRET_SETTINGS_MARKER;
}

export function toPublicMessagingChannel(channel: Pick<PublicMessagingChannel, "code" | "name" | "kind" | "provider" | "enabled">): PublicMessagingChannel {
  return {
    code: toText(channel.code),
    name: toText(channel.name),
    kind: toText(channel.kind),
    provider: toText(channel.provider),
    enabled: Boolean(channel.enabled),
  };
}

export function toPublicInstagramInstanceStatus(instance: InstagramInstanceLike): PublicInstagramInstanceStatus {
  const accessTokenConfigured = isConfiguredValue(instance.accessToken);
  const appSecretConfigured = isConfiguredValue(instance.appSecret);

  return {
    instanceKey: toText(instance.instanceKey),
    houseKey: toText(instance.houseKey) || null,
    username: toText(instance.username),
    businessAccountId: toText(instance.businessAccountId),
    webhookUrl: toText(instance.webhookUrl),
    enabled: Boolean(instance.enabled),
    configured: Boolean(
      toText(instance.username) &&
        toText(instance.businessAccountId) &&
        toText(instance.webhookUrl) &&
        accessTokenConfigured &&
        appSecretConfigured
    ),
    accessTokenConfigured,
    appSecretConfigured,
  };
}

export function toPublicInstagramInstanceCollection(collection: {
  source: "legacy" | "config";
  defaultInstanceKey: string | null;
  instances: InstagramInstanceLike[];
}): PublicInstagramInstanceCollection {
  return {
    source: collection.source,
    defaultInstanceKey: collection.defaultInstanceKey,
    instances: collection.instances.map(toPublicInstagramInstanceStatus),
  };
}
