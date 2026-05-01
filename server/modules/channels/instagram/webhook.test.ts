import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../../../db/schema";

const { dbMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
  };

  return {
    dbMock,
  };
});

vi.mock("../../../db", () => ({
  db: dbMock,
  schema,
}));

import { normalizeInstagramWebhookMessages } from "./webhook";

beforeEach(() => {
  dbMock.select.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mockInstagramChannelRows(rows: Array<Record<string, unknown>>) {
  dbMock.select.mockReturnValueOnce({
    from: vi.fn(() => ({
      where: vi.fn(() => ({
        limit: vi.fn(async () => rows),
      })),
    })),
  });
}

describe("normalizeInstagramWebhookMessages", () => {
  it("normalizes and enriches instagram webhook messages through the module boundary", async () => {
    const secret = "synthetic-instagram-meta-secret-1234567890";
    mockInstagramChannelRows([
      {
        config: {
          defaultInstanceKey: "instagram_jundiai",
          instances: [
            {
              instanceKey: "instagram_scs",
              houseKey: "scs",
              username: "cervejariaholywater",
              businessAccountId: "17841449236124079",
              accessToken: "token-scs",
              appSecret: secret,
              webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
              enabled: true,
            },
            {
              instanceKey: "instagram_jundiai",
              houseKey: "jundiai",
              username: "cervejariaholywater_jundiai",
              businessAccountId: "27284142694523111",
              accessToken: "token-jundiai",
              appSecret: secret,
              webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
              enabled: true,
            },
          ],
        },
      },
    ]);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          id: "ig-sender-1",
          username: "cliente.instagram",
          name: "Cliente Instagram",
        }),
      })
    );

    const result = await normalizeInstagramWebhookMessages(
      {
        object: "instagram",
        entry: [
          {
            id: "ig-entry-1",
            messaging: [
              {
                sender: {
                  id: "ig-sender-1",
                  username: "cliente.instagram",
                },
                recipient: {
                  id: "27284142694523111",
                },
                timestamp: "1710000001",
                message: {
                  mid: "mid.1",
                  text: "Oi, queria saber do horario",
                },
              },
            ],
          },
        ],
      },
      {
        instagram_access_token: secret,
      }
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      externalId: "instagram_jundiai:ig-sender-1",
      messageId: "mid.1",
      displayName: "Cliente Instagram",
      message: "Oi, queria saber do horario",
      metadata: {
        provider: "instagram",
        instagramInstanceKey: "instagram_jundiai",
        instagramHouseKey: "jundiai",
        instagramBusinessAccountId: "27284142694523111",
        instagramSenderId: "ig-sender-1",
        instagramExternalId: "instagram_jundiai:ig-sender-1",
      },
    });
  });
});
