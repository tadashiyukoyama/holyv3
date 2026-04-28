import { describe, expect, it } from "vitest";
import {
  buildClosedConversationMetadata,
  extractConversationDialogState,
  mergeConversationDialogState,
  mapPublicIntentToConversationIntentKey,
  shouldUseOpeningGreeting,
  upsertConversationIntentState,
} from "./conversationState";

describe("conversation state", () => {
  it("preserves explicit state fields when merging metadata", () => {
    const merged = mergeConversationDialogState(
      { selectedHouseKey: "scs" },
      {
        houseKey: "scs",
        serviceSector: "reservation",
        lastGreetingAt: "2026-04-19T12:00:00.000Z",
      }
    );

    const state = extractConversationDialogState(merged);

    expect(state?.houseKey).toBe("scs");
    expect(state?.serviceSector).toBe("reservation");
    expect(state?.lastGreetingAt).toBe("2026-04-19T12:00:00.000Z");
  });

  it("suppresses opening greeting after the assistant already replied", () => {
    expect(
      shouldUseOpeningGreeting({
        dialogState: {
          version: 1,
          houseKey: null,
          serviceSector: null,
          preferredLanguage: null,
          intentStates: {},
          lastIntent: null,
          lastAction: null,
          lastGreetingAt: "2026-04-19T12:00:00.000Z",
          lastAssistantAt: "2026-04-19T12:00:00.000Z",
          lastUserAt: "2026-04-19T12:00:00.000Z",
          lastReservationStep: null,
          lastReservationDate: null,
          lastReservationTime: null,
          lastUpdatedAt: "2026-04-19T12:00:00.000Z",
        },
        recentMessages: [{ direction: "outbound" }],
      })
    ).toBe(false);
  });

  it("suppresses opening greeting when the dialog state already has an assistant timestamp", () => {
    expect(
      shouldUseOpeningGreeting({
        dialogState: {
          version: 1,
          houseKey: null,
          serviceSector: null,
          preferredLanguage: null,
          intentStates: {},
          lastIntent: null,
          lastAction: null,
          lastGreetingAt: null,
          lastAssistantAt: "2026-04-19T12:00:00.000Z",
          lastUserAt: "2026-04-19T12:00:00.000Z",
          lastReservationStep: null,
          lastReservationDate: null,
          lastReservationTime: null,
          lastUpdatedAt: "2026-04-19T12:00:00.000Z",
        },
        recentMessages: [],
      })
    ).toBe(false);
  });

  it("clears volatile runtime metadata when the customer closes the conversation", () => {
    const metadata = buildClosedConversationMetadata(
      {
        selectedHouseKey: "scs",
        serviceSector: "reservation",
        publicSessionId: "hw_1",
        lastReservationBridgeId: "reservation-1",
      },
      "2026-04-23T12:00:00.000Z"
    );

    expect(metadata.selectedHouseKey).toBeUndefined();
    expect(metadata.serviceSector).toBeUndefined();
    expect(metadata.lastReservationBridgeId).toBeUndefined();
    expect(metadata.publicSessionId).toBe("hw_1");
    expect(metadata.conversationClosedAt).toBe("2026-04-23T12:00:00.000Z");
    expect(extractConversationDialogState(metadata)?.houseKey).toBeNull();
  });

  it("tracks intent state separately from the global dialog state", () => {
    const state = upsertConversationIntentState(
      {
        version: 1,
        houseKey: "scs",
        serviceSector: "reservation",
        preferredLanguage: null,
        intentStates: {},
        lastIntent: "reservation",
        lastAction: "reservation_continue",
        lastGreetingAt: null,
        lastAssistantAt: null,
        lastUserAt: null,
        lastReservationStep: "partySize",
        lastReservationDate: "2026-04-23",
        lastReservationTime: "20:00:00",
        lastUpdatedAt: "2026-04-23T12:00:00.000Z",
      },
      "menu",
      {
        status: "completed",
        summary: "Cardapio enviado",
      },
      "2026-04-23T12:05:00.000Z"
    );

    expect(state.intentStates?.reservation).toBeUndefined();
    expect(state.intentStates?.menu).toMatchObject({
      status: "completed",
      summary: "Cardapio enviado",
      updatedAt: "2026-04-23T12:05:00.000Z",
    });
    expect(mapPublicIntentToConversationIntentKey("events")).toBe("events");
  });
});

