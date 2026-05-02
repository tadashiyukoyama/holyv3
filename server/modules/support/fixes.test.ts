import { beforeEach, describe, expect, it, vi } from "vitest";

const { scanSupportStateMock, syncMessagingChannelsFromSettingsMock } = vi.hoisted(() => ({
  scanSupportStateMock: vi.fn(),
  syncMessagingChannelsFromSettingsMock: vi.fn(),
}));

vi.mock("./scan", () => ({
  scanSupportState: scanSupportStateMock,
}));

vi.mock("../../messaging/service", () => ({
  syncMessagingChannelsFromSettings: syncMessagingChannelsFromSettingsMock,
}));

import { fixSupportInconsistencies } from "./fixes";
import type { SupportScanResult } from "./types";

const scanResult: SupportScanResult = {
  counts: {
    tables: 1,
    reservations: 2,
    waitlist: 0,
    customers: 5,
    channels: 2,
    activeChannels: 1,
  },
  alerts: [],
};

beforeEach(() => {
  scanSupportStateMock.mockReset();
  syncMessagingChannelsFromSettingsMock.mockReset();
  scanSupportStateMock.mockResolvedValue(scanResult);
  syncMessagingChannelsFromSettingsMock.mockResolvedValue([
    { code: "whatsapp", enabled: true },
    { code: "instagram", enabled: false },
  ]);
});

describe("support fixes boundary", () => {
  it("keeps the existing channel sync repair and scan summary intact", async () => {
    const result = await fixSupportInconsistencies();

    expect(syncMessagingChannelsFromSettingsMock).toHaveBeenCalledTimes(1);
    expect(scanSupportStateMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      ok: true,
      repairs: [
        {
          id: "channel_sync",
          channels: [
            { code: "whatsapp", enabled: true },
            { code: "instagram", enabled: false },
          ],
        },
      ],
      scan: scanResult,
    });
  });
});
