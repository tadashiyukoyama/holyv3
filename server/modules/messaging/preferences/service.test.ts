import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  deletePreferencesMock,
  upsertPreferenceMock,
} = vi.hoisted(() => ({
  deletePreferencesMock: vi.fn(),
  upsertPreferenceMock: vi.fn(),
}));

vi.mock("./repository", () => ({
  deletePreferences: deletePreferencesMock,
  upsertPreference: upsertPreferenceMock,
}));

const {
  buildLatestPreferenceMap,
  clearPreferences,
  clearPublicConversationDrafts,
  savePreferences,
} = await import("./service");

beforeEach(() => {
  vi.clearAllMocks();
});
describe("preferences service", () => {
  it("keeps the newest preference value for each key", () => {
    const map = buildLatestPreferenceMap([
      { prefKey: "tone", prefValue: "premium" },
      { prefKey: "tone", prefValue: "legacy" },
      { prefKey: "locale", prefValue: "pt" },
    ]);

    expect(map).toEqual({
      tone: "premium",
      locale: "pt",
    });
  });

  it("saves only non-empty preference entries with the expected metadata", async () => {
    await savePreferences(
      "contact-1",
      {
        tone: "premium",
        retryCount: 0,
        enabled: false,
        empty: "",
        missing: null,
        absent: undefined,
      },
      "whatsapp"
    );

    expect(upsertPreferenceMock).toHaveBeenCalledTimes(3);
    expect(upsertPreferenceMock).toHaveBeenNthCalledWith(1, {
      contactId: "contact-1",
      prefKey: "tone",
      prefValue: "premium",
      sourceChannel: "whatsapp",
      confidence: 100,
    });
    expect(upsertPreferenceMock).toHaveBeenNthCalledWith(2, {
      contactId: "contact-1",
      prefKey: "retryCount",
      prefValue: "0",
      sourceChannel: "whatsapp",
      confidence: 100,
    });
    expect(upsertPreferenceMock).toHaveBeenNthCalledWith(3, {
      contactId: "contact-1",
      prefKey: "enabled",
      prefValue: "false",
      sourceChannel: "whatsapp",
      confidence: 100,
    });
  });

  it("delegates preference cleanup only when there is something to clear", async () => {
    await clearPreferences("contact-1", []);
    await clearPublicConversationDrafts("contact-2");

    expect(deletePreferencesMock).toHaveBeenCalledTimes(1);
    expect(deletePreferencesMock).toHaveBeenCalledWith("contact-2", [
      "reservation_draft",
      "service_capture_draft",
      "career_application_draft",
    ]);
  });
});
