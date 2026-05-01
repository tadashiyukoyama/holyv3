import { describe, expect, it } from "vitest";
import { buildInstagramPublicInstanceCollection } from "./diagnostics";

describe("instagram diagnostics boundary", () => {
  it("builds a public instance collection without exposing secret fields", () => {
    const collection = buildInstagramPublicInstanceCollection(
      {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          {
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
            username: "cervejariaholywater_jundiai",
            businessAccountId: "27284142694523111",
            accessToken: "real-token",
            appSecret: "real-secret",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
        ],
      },
      {
        instagram_enabled: "true",
      }
    );

    expect(collection).toEqual({
      source: "config",
      defaultInstanceKey: "instagram_jundiai",
      instances: [
        {
          instanceKey: "instagram_jundiai",
          houseKey: "jundiai",
          username: "cervejariaholywater_jundiai",
          businessAccountId: "27284142694523111",
          webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
          enabled: true,
          configured: true,
          accessTokenConfigured: true,
          appSecretConfigured: true,
        },
      ],
    });
  });
});
