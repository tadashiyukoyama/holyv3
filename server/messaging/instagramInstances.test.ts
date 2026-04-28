import { describe, expect, it } from "vitest";
import {
  buildInstagramChannelConfig,
  buildInstagramExternalId,
  extractInstagramSenderId,
  normalizeInstagramInstanceConfig,
  resolveInstagramInstance,
} from "./instagramInstances";

describe("normalizeInstagramInstanceConfig", () => {
  it("normalizes the legacy single-instance Instagram settings into a safe fallback instance", () => {
    const result = normalizeInstagramInstanceConfig(undefined, {
      instagram_enabled: "true",
      instagram_username: "cervejariaholywater",
      instagram_access_token: "token-legacy",
      instagram_business_account_id: "17841449236124079",
      instagram_webhook_url: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
      instagram_app_secret: "app-secret",
    });

    expect(result.source).toBe("legacy");
    expect(result.defaultInstanceKey).toBe("instagram_scs");
    expect(result.instances).toEqual([
      {
        instanceKey: "instagram_scs",
        houseKey: "scs",
        username: "cervejariaholywater",
        businessAccountId: "17841449236124079",
        accessToken: "token-legacy",
        appSecret: "app-secret",
        webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
        enabled: true,
      },
    ]);
  });

  it("normalizes multiple configured instances with a stable default instance key", () => {
    const result = normalizeInstagramInstanceConfig(
      {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          {
            instanceKey: "instagram_scs",
            houseKey: "scs",
            username: "cervejariaholywater",
            businessAccountId: "17841449236124079",
            accessToken: "token-scs",
            appSecret: "app-secret",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
          {
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
            username: "cervejariaholywater_jundiai",
            businessAccountId: "27284142694523111",
            accessToken: "token-jundiai",
            appSecret: "app-secret",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: "on",
          },
        ],
      },
      {
        instagram_enabled: "true",
        instagram_username: "legacy-ignored",
        instagram_access_token: "legacy-ignored",
        instagram_business_account_id: "legacy-ignored",
        instagram_webhook_url: "https://legacy.invalid",
      }
    );

    expect(result.source).toBe("config");
    expect(result.defaultInstanceKey).toBe("instagram_jundiai");
    expect(result.instances).toHaveLength(2);
    expect(result.instances[1]).toMatchObject({
      instanceKey: "instagram_jundiai",
      houseKey: "jundiai",
      enabled: true,
    });
  });

  it("ignores incomplete config entries and falls back to legacy data when needed", () => {
    const result = normalizeInstagramInstanceConfig(
      {
        instances: [
          {
            instanceKey: "broken",
            houseKey: "scs",
            username: "",
            businessAccountId: "",
            accessToken: "",
            webhookUrl: "",
            enabled: false,
          },
        ],
      },
      {
        instagram_enabled: "1",
        instagram_username: "cervejariaholywater",
        instagram_access_token: "token-legacy",
        instagram_business_account_id: "17841449236124079",
        instagram_webhook_url: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
      }
    );

    expect(result.source).toBe("legacy");
    expect(result.instances).toHaveLength(1);
    expect(result.instances[0].instanceKey).toBe("instagram_scs");
  });

  it("builds a legacy-compatible channel config that mirrors the active default instance", () => {
    const result = buildInstagramChannelConfig(
      {
        instagram_enabled: "true",
        instagram_username: "cervejariaholywater",
        instagram_access_token: "token-legacy",
        instagram_business_account_id: "17841449236124079",
        instagram_webhook_url: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
        instagram_app_secret: "app-secret",
      },
      {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          {
            instanceKey: "instagram_scs",
            houseKey: "scs",
            username: "cervejariaholywater",
            businessAccountId: "17841449236124079",
            accessToken: "token-scs",
            appSecret: "app-secret",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
          {
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
            username: "cervejariaholywater_jundiai",
            businessAccountId: "27284142694523111",
            accessToken: "token-jundiai",
            appSecret: "app-secret",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
        ],
      }
    );

    expect(result).not.toBeNull();
    expect(result).toMatchObject({
      enabledSetting: "true",
      username: "cervejariaholywater_jundiai",
      businessAccountId: "27284142694523111",
      accessToken: "token-jundiai",
      webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
      appSecret: "app-secret",
      defaultInstanceKey: "instagram_jundiai",
    });
    expect(result?.instances).toHaveLength(2);
    expect(result?.instances[1]).toMatchObject({
      instanceKey: "instagram_jundiai",
      houseKey: "jundiai",
    });
  });

  it("resolves the matching Instagram instance by recipient id, entry id or username", () => {
    const collection = normalizeInstagramInstanceConfig(
      {
        defaultInstanceKey: "instagram_scs",
        instances: [
          {
            instanceKey: "instagram_scs",
            houseKey: "scs",
            username: "cervejariaholywater",
            businessAccountId: "17841449236124079",
            accessToken: "token-scs",
            appSecret: "app-secret",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
          {
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
            username: "@cervejariaholywater_jundiai",
            businessAccountId: "27284142694523111",
            accessToken: "token-jundiai",
            appSecret: "app-secret",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: false,
          },
        ],
      },
      undefined
    );

    expect(
      resolveInstagramInstance(collection, {
        recipientId: "27284142694523111",
      })?.instanceKey
    ).toBe("instagram_jundiai");

    expect(
      resolveInstagramInstance(collection, {
        entryId: "17841449236124079",
      })?.instanceKey
    ).toBe("instagram_scs");

    expect(
      resolveInstagramInstance(collection, {
        senderUsername: "@cervejariaholywater",
      })?.instanceKey
    ).toBe("instagram_scs");
  });

  it("builds legacy-safe external ids for SCS and prefixed ids for other instances", () => {
    expect(buildInstagramExternalId({ instanceKey: "instagram_scs", houseKey: "scs" }, "123456")).toBe("123456");
    expect(buildInstagramExternalId({ instanceKey: "instagram_jundiai", houseKey: "jundiai" }, "123456")).toBe(
      "instagram_jundiai:123456"
    );
  });

  it("extracts sender ids from prefixed external ids while keeping raw ids intact", () => {
    expect(extractInstagramSenderId("instagram_jundiai:123456")).toBe("123456");
    expect(extractInstagramSenderId("123456")).toBe("123456");
    expect(extractInstagramSenderId("")).toBe("");
  });
});
