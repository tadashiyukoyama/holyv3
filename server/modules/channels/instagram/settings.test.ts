import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../../../db/schema";

const { dbMock, getSettingsMapMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
    insert: vi.fn(),
  };
  return {
    dbMock,
    getSettingsMapMock: vi.fn(),
  };
});

vi.mock("../../../db", () => ({
  db: dbMock,
  schema,
}));

vi.mock("../../../messaging/settings", () => ({
  getSettingsMap: getSettingsMapMock,
}));

import {
  buildInstagramChannelConfigForSettings,
  mergeInstagramChannelConfigForPersist,
  upsertInstagramChannelConfig,
} from "./settings";

beforeEach(() => {
  dbMock.select.mockReset();
  dbMock.insert.mockReset();
  getSettingsMapMock.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function mockCurrentInstagramRow(row: Record<string, unknown> | null) {
  dbMock.select.mockReturnValueOnce({
    from: vi.fn(() => ({
      where: vi.fn(() => ({
        limit: vi.fn(async () => (row ? [row] : [])),
      })),
    })),
  });
}

function mockInsertChain() {
  const onDuplicateKeyUpdate = vi.fn(async () => undefined);
  const values = vi.fn(() => ({ onDuplicateKeyUpdate }));

  dbMock.insert.mockReturnValue({
    values,
  });

  return { values, onDuplicateKeyUpdate };
}

describe("instagram settings boundary", () => {
  it("builds the channel config from legacy settings without exposing secrets", () => {
    const config = buildInstagramChannelConfigForSettings(
      {
        instagram_enabled: "true",
        instagram_username: "cervejariaholywater",
        instagram_access_token: "legacy-token",
        instagram_business_account_id: "17841449236124079",
        instagram_webhook_url: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
        instagram_app_secret: "legacy-secret",
      },
      null
    );

    expect(config).toMatchObject({
      enabledSetting: "true",
      username: "cervejariaholywater",
      accessToken: "legacy-token",
      businessAccountId: "17841449236124079",
      webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
      appSecret: "legacy-secret",
      defaultInstanceKey: "instagram_scs",
      instances: [
        {
          instanceKey: "instagram_scs",
          houseKey: "scs",
          username: "cervejariaholywater",
          businessAccountId: "17841449236124079",
          accessToken: "legacy-token",
          appSecret: "legacy-secret",
          webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
          enabled: true,
        },
      ],
    });
  });

  it("preserves existing instagram secrets when secret markers are submitted", () => {
    const persisted = mergeInstagramChannelConfigForPersist(
      {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          {
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
            username: "cervejariaholywater_jundiai",
            businessAccountId: "27284142694523111",
            accessToken: "__configured__",
            appSecret: "__configured__",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
        ],
      },
      {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          {
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
            username: "cervejariaholywater_jundiai",
            businessAccountId: "27284142694523111",
            accessToken: "persisted-token",
            appSecret: "persisted-secret",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
        ],
      },
      {
        instagram_enabled: "true",
      }
    ) as Record<string, unknown>;

    expect(persisted).toMatchObject({
      defaultInstanceKey: "instagram_jundiai",
      instances: [
        {
          instanceKey: "instagram_jundiai",
          accessToken: "persisted-token",
          appSecret: "persisted-secret",
        },
      ],
    });
  });

  it("upserts the instagram channel with preserved config values", async () => {
    getSettingsMapMock.mockResolvedValueOnce({
      instagram_enabled: "true",
    });
    mockCurrentInstagramRow({
      code: "instagram",
      enabled: true,
      name: "Instagram",
      kind: "public",
      provider: "meta",
      config: {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          {
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
            username: "cervejariaholywater_jundiai",
            businessAccountId: "27284142694523111",
            accessToken: "persisted-token",
            appSecret: "persisted-secret",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
        ],
      },
    });
    const insertChain = mockInsertChain();
    mockCurrentInstagramRow({
      code: "instagram",
      enabled: true,
      name: "Instagram",
      kind: "public",
      provider: "meta",
      config: {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          {
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
            username: "cervejariaholywater_jundiai",
            businessAccountId: "27284142694523111",
            accessToken: "persisted-token",
            appSecret: "persisted-secret",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
        ],
      },
    });

    const result = await upsertInstagramChannelConfig({
      enabled: true,
      config: {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          {
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
            username: "cervejariaholywater_jundiai",
            businessAccountId: "27284142694523111",
            accessToken: "__configured__",
            appSecret: "__configured__",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
        ],
      },
    });

    expect(insertChain.values).toHaveBeenCalledTimes(1);
    expect(insertChain.values.mock.calls[0]?.[0]).toMatchObject({
      code: "instagram",
      enabled: true,
      config: {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          {
            instanceKey: "instagram_jundiai",
            accessToken: "persisted-token",
            appSecret: "persisted-secret",
          },
        ],
      },
    });
    expect(result).toMatchObject({
      code: "instagram",
      enabled: true,
    });
  });
});
