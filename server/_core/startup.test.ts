import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  runMigrationsIfEnabledMock,
  ensureAdminUserMock,
  ensureMessagingChannelsMock,
  ensureReservationRoomsMock,
  refreshOpenAIConfigCacheFromSettingsMock,
} = vi.hoisted(() => ({
  runMigrationsIfEnabledMock: vi.fn(),
  ensureAdminUserMock: vi.fn(),
  ensureMessagingChannelsMock: vi.fn(),
  ensureReservationRoomsMock: vi.fn(),
  refreshOpenAIConfigCacheFromSettingsMock: vi.fn(),
}));

vi.mock("../db/migrate", () => ({
  runMigrationsIfEnabled: runMigrationsIfEnabledMock,
}));

vi.mock("../auth/seed", () => ({
  ensureAdminUser: ensureAdminUserMock,
}));

vi.mock("../messaging/service", () => ({
  ensureMessagingChannels: ensureMessagingChannelsMock,
}));

vi.mock("../reservations/rooms", () => ({
  ensureReservationRooms: ensureReservationRoomsMock,
}));

vi.mock("../modules/settings/openaiRuntime", () => ({
  refreshOpenAIConfigCacheFromSettings: refreshOpenAIConfigCacheFromSettingsMock,
  clearOpenAIConfigCache: vi.fn(),
}));

import { runStartupSequence } from "./startup";
import { getStartupState, resetStartupState } from "./startupState";

describe("runStartupSequence", () => {
  beforeEach(() => {
    resetStartupState();
    runMigrationsIfEnabledMock.mockReset();
    ensureAdminUserMock.mockReset();
    ensureMessagingChannelsMock.mockReset();
    ensureReservationRoomsMock.mockReset();
    refreshOpenAIConfigCacheFromSettingsMock.mockReset();
    runMigrationsIfEnabledMock.mockResolvedValue({ enabled: false });
    ensureAdminUserMock.mockResolvedValue(undefined);
    ensureMessagingChannelsMock.mockResolvedValue(undefined);
    ensureReservationRoomsMock.mockResolvedValue(undefined);
    refreshOpenAIConfigCacheFromSettingsMock.mockResolvedValue({ apiKey: null, model: "gpt-4o-mini" });
  });

  it("marks startup ready and records migrations disabled when bootstrap succeeds", async () => {
    const logger = { info: vi.fn(), error: vi.fn() };

    const result = await runStartupSequence({ isDev: false, logger });

    expect(result).toEqual({ ok: true });
    expect(getStartupState()).toMatchObject({
      phase: "ready",
      migrationMode: "disabled",
      error: null,
    });
    expect(logger.info).toHaveBeenCalledWith("[startup] bootstrap completed");
  });

  it("keeps dev startup alive but marks failure when bootstrap fails", async () => {
    const error = new Error("db unavailable");
    runMigrationsIfEnabledMock.mockRejectedValueOnce(error);
    const logger = { info: vi.fn(), error: vi.fn() };

    const result = await runStartupSequence({ isDev: true, logger });

    expect(result).toEqual({ ok: false, error });
    expect(getStartupState()).toMatchObject({
      phase: "failed",
      error: "db unavailable",
    });
    expect(logger.error).toHaveBeenCalledWith("[startup] bootstrap failed", error);
  });

  it("throws in non-dev when bootstrap fails", async () => {
    const error = new Error("migration failed");
    runMigrationsIfEnabledMock.mockRejectedValueOnce(error);
    const logger = { info: vi.fn(), error: vi.fn() };

    await expect(runStartupSequence({ isDev: false, logger })).rejects.toThrow("migration failed");
    expect(getStartupState()).toMatchObject({
      phase: "failed",
      error: "migration failed",
    });
  });
});
