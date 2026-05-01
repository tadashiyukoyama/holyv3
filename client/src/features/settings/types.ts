export type SettingsDraft = Record<string, string>;
export type AnyRow = Record<string, any>;

export type InstagramInstanceDraft = {
  instanceKey: string;
  houseKey: string;
  username: string;
  businessAccountId: string;
  accessToken: string;
  appSecret: string;
  webhookUrl: string;
  enabled: boolean;
};

export type InstagramConfigDraft = {
  defaultInstanceKey: string;
  instances: InstagramInstanceDraft[];
};

export type StoredInstagramConfigDraft = {
  baseSignature: string;
  draft: InstagramConfigDraft;
};
