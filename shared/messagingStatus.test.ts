import { describe, expect, it } from "vitest";
import {
  toPublicInstagramInstanceCollection,
  toPublicMessagingChannel,
} from "./messagingStatus";

describe("messagingStatus", () => {
  it("strips Instagram secrets from the public instance collection", () => {
    const payload = toPublicInstagramInstanceCollection({
      source: "config",
      defaultInstanceKey: "instagram_scs",
      instances: [
        {
          instanceKey: "instagram_scs",
          houseKey: "scs",
          username: "cervejariaholywater",
          businessAccountId: "17841449236124079",
          accessToken: "token-live",
          appSecret: "app-secret-live",
          webhookUrl: "https://example.com/webhooks/messaging/instagram",
          enabled: true,
        },
      ],
    });

    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain("token-live");
    expect(serialized).not.toContain("app-secret-live");
    expect(serialized).not.toContain("accessToken\":\"");
    expect(serialized).not.toContain("appSecret\":\"");
    expect(payload.instances[0]).toMatchObject({
      instanceKey: "instagram_scs",
      houseKey: "scs",
      username: "cervejariaholywater",
      businessAccountId: "17841449236124079",
      webhookUrl: "https://example.com/webhooks/messaging/instagram",
      enabled: true,
      configured: true,
      accessTokenConfigured: true,
      appSecretConfigured: true,
    });
  });

  it("keeps the public channel payload free of config blobs", () => {
    const payload = toPublicMessagingChannel({
      code: "instagram",
      name: "Instagram",
      kind: "public",
      provider: "meta",
      enabled: true,
    });

    expect(payload).toEqual({
      code: "instagram",
      name: "Instagram",
      kind: "public",
      provider: "meta",
      enabled: true,
    });
    expect(JSON.stringify(payload)).not.toContain("config");
    expect(JSON.stringify(payload)).not.toContain("accessToken");
    expect(JSON.stringify(payload)).not.toContain("appSecret");
  });
});
