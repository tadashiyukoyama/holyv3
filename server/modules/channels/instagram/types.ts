import type { MetaWebhookNormalizedMessage } from "../../../messaging/meta";

export type InstagramSettingsMap = Record<string, string | undefined>;
export type InstagramWebhookSettingsMap = InstagramSettingsMap;

export type InstagramWebhookNormalizedMessage = MetaWebhookNormalizedMessage;
