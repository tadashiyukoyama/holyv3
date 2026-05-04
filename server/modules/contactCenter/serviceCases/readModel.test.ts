import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildDerivedProtocolCode } from "./protocolCode";
import {
  buildDerivedServiceCaseList,
  buildDerivedServiceCaseReadModel,
  lookupDerivedServiceCaseById,
  lookupDerivedServiceCaseByProtocol,
} from "./readModel";
import { buildDerivedServiceCaseTimeline } from "./timelineMapping";
import { mapDerivedServiceCasePriority } from "./priorityMapping";
import { mapDerivedServiceCaseStatus } from "./statusMapping";
import { mapDerivedServiceCaseType } from "./typeMapping";

function conversationFixture(overrides: Partial<Parameters<typeof buildDerivedServiceCaseReadModel>[0]> = {}) {
  return {
    sourceKind: "conversation" as const,
    sourceId: "conv_abc123",
    sourceChannel: "whatsapp" as const,
    conversationId: "conv_abc123",
    houseKey: "jundiai" as const,
    status: "open",
    intent: "complaint",
    title: "Conversa de teste",
    createdAt: "2026-05-03T10:00:00.000Z",
    updatedAt: "2026-05-03T10:05:00.000Z",
    coverageIds: ["REC-TEST-1"],
    messages: [
      {
        id: "msg-1",
        at: "2026-05-03T10:01:00.000Z",
        content: "Quero reclamar do atendimento",
        direction: "inbound" as const,
        role: "customer" as const,
      },
    ],
    ...overrides,
  };
}

function conversationWithReservationFixture(overrides: Partial<Parameters<typeof buildDerivedServiceCaseReadModel>[0]> = {}) {
  return {
    sourceKind: "conversation" as const,
    sourceId: "conv_res_123",
    sourceChannel: "whatsapp" as const,
    conversationId: "conv_res_123",
    reservationId: "res_123",
    houseKey: "jundiai" as const,
    status: "open",
    intent: "reservation",
    title: "Conversa com reserva",
    createdAt: "2026-05-03T15:00:00.000Z",
    updatedAt: "2026-05-03T15:05:00.000Z",
    coverageIds: ["RES-TEST-2"],
    reservation: {
      id: "res_123",
      code: "RES123",
      status: "confirmed",
      createdAt: "2026-05-03T14:30:00.000Z",
      updatedAt: "2026-05-03T15:04:00.000Z",
    },
    ...overrides,
  };
}

function reservationFixture(overrides: Partial<Parameters<typeof buildDerivedServiceCaseReadModel>[0]> = {}) {
  return {
    sourceKind: "reservation" as const,
    sourceId: "res_1",
    sourceChannel: "whatsapp" as const,
    reservationId: "res_1",
    houseKey: "scs" as const,
    status: "confirmed",
    intent: "reservation",
    title: "Reserva de teste",
    createdAt: "2026-05-03T11:00:00.000Z",
    updatedAt: "2026-05-03T11:05:00.000Z",
    coverageIds: ["RES-TEST-1"],
    reservation: {
      id: "res_1",
      code: "ABC123",
      status: "confirmed",
      createdAt: "2026-05-03T10:30:00.000Z",
      updatedAt: "2026-05-03T11:05:00.000Z",
    },
    ...overrides,
  };
}

function alertFixture(overrides: Partial<Parameters<typeof buildDerivedServiceCaseReadModel>[0]> = {}) {
  return {
    sourceKind: "alert" as const,
    sourceId: "alert_001",
    sourceChannel: "site_chat" as const,
    conversationId: "conv_abc123",
    shortConversationId: "abc123",
    houseKey: "scs" as const,
    status: "open",
    intent: "general_request",
    title: "Alerta de teste",
    createdAt: "2026-05-03T12:00:00.000Z",
    updatedAt: "2026-05-03T12:02:00.000Z",
    coverageIds: ["SOL-TEST-1"],
    alert: {
      id: "alert_001",
      status: "open",
      createdAt: "2026-05-03T12:00:00.000Z",
      updatedAt: "2026-05-03T12:02:00.000Z",
    },
    ...overrides,
  };
}

describe("contactCenter serviceCases readModel", () => {
  it("creates a derived complaint case from an open conversation", () => {
    const readModel = buildDerivedServiceCaseReadModel(conversationFixture());

    expect(readModel).not.toBeNull();
    expect(readModel?.canonical).toBe(false);
    expect(readModel?.persistence).toBe("derived");
    expect(readModel?.protocol.prefix).toBe("REC");
    expect(readModel?.status).toBe("in_progress");
    expect(readModel?.priority).toBe("high");
  });

  it("creates a manager request case from a needs_human conversation", () => {
    const readModel = buildDerivedServiceCaseReadModel(
      conversationFixture({
        status: "needs_human",
        intent: "manager_request",
        sourceId: "conv_ger123",
        conversationId: "conv_ger123",
        createdAt: "2026-05-03T13:00:00.000Z",
        updatedAt: "2026-05-03T13:05:00.000Z",
        coverageIds: ["GER-TEST-1"],
      }),
    );

    expect(readModel?.protocol.prefix).toBe("GER");
    expect(readModel?.status).toBe("waiting_human");
    expect(readModel?.priority).toBe("high");
  });

  it("creates a reservation case from a confirmed reservation", () => {
    const readModel = buildDerivedServiceCaseReadModel(reservationFixture());

    expect(readModel?.protocol.code).toBe("RES-ABC123");
    expect(readModel?.type).toBe("reservation");
    expect(readModel?.status).toBe("resolved");
    expect(readModel?.priority).toBe("normal");
  });

  it("creates a reservation case from a conversation with a linked confirmed reservation", () => {
    const readModel = buildDerivedServiceCaseReadModel(conversationWithReservationFixture());

    expect(readModel?.protocol.code).toBe("RES-RES123");
    expect(readModel?.type).toBe("reservation");
    expect(readModel?.status).toBe("resolved");
    expect(readModel?.priority).toBe("normal");
    expect(readModel?.canonical).toBe(false);
    expect(readModel?.persistence).toBe("derived");
  });

  it("treats a linked pending reservation as waiting_customer even when the conversation is open", () => {
    const readModel = buildDerivedServiceCaseReadModel(
      conversationWithReservationFixture({
        reservation: {
          id: "res_123",
          code: "RES123",
          status: "pending",
          createdAt: "2026-05-03T14:30:00.000Z",
          updatedAt: "2026-05-03T15:04:00.000Z",
        },
      }),
    );

    expect(readModel?.status).toBe("waiting_customer");
  });

  it("creates an alert derived from conversation without using the alert id in the protocol", () => {
    const readModel = buildDerivedServiceCaseReadModel(alertFixture());

    expect(readModel?.sourceKind).toBe("alert");
    expect(readModel?.sourceId).toBe("alert_001");
    expect(readModel?.protocol.code).toBe("SOL-20260503-abc123");
    expect(readModel?.status).toBe("waiting_manager");
    expect(readModel?.protocol.code).not.toContain("alert_001");
  });

  it("excludes alerts without linked conversation or reservation", () => {
    const readModel = buildDerivedServiceCaseReadModel({
      sourceKind: "alert",
      sourceId: "alert_002",
      sourceChannel: "whatsapp",
      status: "open",
      title: "Alert gap",
      createdAt: "2026-05-03T14:00:00.000Z",
      updatedAt: "2026-05-03T14:01:00.000Z",
      alert: {
        id: "alert_002",
        status: "open",
        createdAt: "2026-05-03T14:00:00.000Z",
        updatedAt: "2026-05-03T14:01:00.000Z",
      },
    });

    expect(readModel).toBeNull();

    const protocol = buildDerivedProtocolCode({
      sourceKind: "alert",
      sourceId: "alert_002",
      type: "general_request",
      createdAt: "2026-05-03T14:00:00.000Z",
    });

    expect(protocol.code).toBeNull();
    expect(protocol.warning).toBe("SPEC_GAP");
  });

  it("returns a warning for unknown status but keeps in_progress", () => {
    const result = mapDerivedServiceCaseStatus({
      sourceKind: "conversation",
      conversationStatus: null,
      reservationStatus: null,
      alertStatus: null,
    });

    expect(result.status).toBe("in_progress");
    expect(result.warning).toBe("status_unknown");
  });

  it("falls back to general_request when intent is missing", () => {
    const result = mapDerivedServiceCaseType({
      sourceKind: "conversation",
    });

    expect(result.type).toBe("general_request");
    expect(result.warning).toBe("intent_unknown");
  });

  it("maps priorities according to the spec lock", () => {
    const aggressiveComplaint = mapDerivedServiceCasePriority({
      type: "complaint",
      metadata: { risk: "aggressive" },
    });
    const normalComplaint = mapDerivedServiceCasePriority({
      type: "complaint",
      metadata: null,
    });
    const praise = mapDerivedServiceCasePriority({
      type: "praise",
      metadata: null,
    });
    const technicalIssue = mapDerivedServiceCasePriority({
      type: "technical_issue",
      metadata: null,
    });
    const managerRequest = mapDerivedServiceCasePriority({
      type: "manager_request",
      metadata: null,
    });

    expect(normalComplaint.priority).toBe("high");
    expect(aggressiveComplaint.priority).toBe("urgent");
    expect(praise.priority).toBe("low");
    expect(technicalIssue.priority).toBe("high");
    expect(managerRequest.priority).toBe("high");
  });

  it("raises event_quote priority when the party is large or the date is near", () => {
    const highParty = mapDerivedServiceCasePriority({
      type: "event_quote",
      metadata: { partySize: 12 },
      referenceAt: "2026-05-03T00:00:00.000Z",
      eventDate: "2026-06-03",
    });
    const closeDate = mapDerivedServiceCasePriority({
      type: "event_quote",
      metadata: null,
      referenceAt: "2026-05-03T00:00:00.000Z",
      eventDate: "2026-05-05",
    });

    expect(highParty.priority).toBe("high");
    expect(closeDate.priority).toBe("high");
  });

  it("builds the minimum timeline events required by the spec", () => {
    const timeline = buildDerivedServiceCaseTimeline({
      sourceKind: "conversation",
      sourceId: "conv_tl_1",
      sourceChannel: "whatsapp",
      createdAt: "2026-05-03T10:00:00.000Z",
      updatedAt: "2026-05-03T10:05:00.000Z",
      status: "resolved",
      messages: [
        {
          id: "msg-1",
          at: "2026-05-03T10:01:00.000Z",
          content: "Oi, quero reclamar",
          direction: "inbound",
          role: "customer",
        },
      ],
      reservation: {
        id: "res-1",
        code: "ABC123",
        status: "confirmed",
        createdAt: "2026-05-03T09:30:00.000Z",
        updatedAt: "2026-05-03T10:04:00.000Z",
      },
      alert: {
        id: "alert-1",
        status: "open",
        createdAt: "2026-05-03T10:03:00.000Z",
        updatedAt: "2026-05-03T10:04:00.000Z",
      },
      reservationId: "res-1",
      conversationId: "conv_tl_1",
    });

    expect(timeline.map(event => event.type)).toEqual([
      "case_created",
      "customer_message_received",
      "reservation_linked",
      "manager_alerted",
      "case_resolved",
    ]);
  });

  it("builds a list in memory and resolves by id and protocol", () => {
    const list = buildDerivedServiceCaseList([
      reservationFixture({
        sourceId: "res_b",
        reservationId: "res_b",
        reservation: {
          id: "res_b",
          code: "B002",
          status: "confirmed",
          createdAt: "2026-05-03T08:00:00.000Z",
          updatedAt: "2026-05-03T08:10:00.000Z",
        },
        createdAt: "2026-05-03T08:00:00.000Z",
        updatedAt: "2026-05-03T08:10:00.000Z",
      }),
      conversationFixture({
        sourceId: "conv_a",
        conversationId: "conv_a",
        title: "A",
        createdAt: "2026-05-03T09:00:00.000Z",
        updatedAt: "2026-05-03T09:05:00.000Z",
      }),
      alertFixture({
        sourceId: "alert_c",
        sourceChannel: "site_chat",
        conversationId: "conv_c",
        intent: "general_request",
        createdAt: "2026-05-03T10:00:00.000Z",
        updatedAt: "2026-05-03T10:20:00.000Z",
        alert: {
          id: "alert_c",
          status: "open",
          createdAt: "2026-05-03T10:00:00.000Z",
          updatedAt: "2026-05-03T10:20:00.000Z",
        },
        shortConversationId: "conv_c",
      }),
    ]);

    expect(list).toHaveLength(3);
    expect(list[0].updatedAt).toBe("2026-05-03T10:20:00.000Z");
    expect(lookupDerivedServiceCaseById(list, list[1].id)).toBe(list[1]);
    expect(lookupDerivedServiceCaseByProtocol(list, list[0].protocol.code)).toBe(list[0]);
  });

  it("does not mutate the fixture input", () => {
    const fixture = conversationFixture();
    const snapshot = structuredClone(fixture);

    buildDerivedServiceCaseReadModel(fixture);

    expect(fixture).toEqual(snapshot);
  });

  it("does not depend on db env fetch or runtime modules", () => {
    const files = [
      "server/modules/contactCenter/serviceCases/types.ts",
      "server/modules/contactCenter/serviceCases/protocolCode.ts",
      "server/modules/contactCenter/serviceCases/statusMapping.ts",
      "server/modules/contactCenter/serviceCases/typeMapping.ts",
      "server/modules/contactCenter/serviceCases/priorityMapping.ts",
      "server/modules/contactCenter/serviceCases/timelineMapping.ts",
      "server/modules/contactCenter/serviceCases/readModel.ts",
      "server/modules/contactCenter/serviceCases/index.ts",
    ];

    for (const file of files) {
      const source = fs.readFileSync(path.join(process.cwd(), file), "utf8");
      expect(source).not.toMatch(/server\/db/);
      expect(source).not.toMatch(/process\.env/);
      expect(source).not.toMatch(/\bfetch\s*\(/);
      expect(source).not.toMatch(/\boutbox\b/i);
      expect(source).not.toMatch(/server\/messaging\/service\.ts/);
      expect(source).not.toMatch(/server\/routes\//);
    }
  });

  it("keeps alert codes free from alert ids", () => {
    const protocol = buildDerivedProtocolCode({
      sourceKind: "alert",
      sourceId: "alert_999",
      type: "general_request",
      createdAt: "2026-05-03T12:00:00.000Z",
      conversationId: "conv_alert_999",
      shortConversationId: "alert999",
    });

    expect(protocol.code).toBe("SOL-20260503-alert999");
    expect(protocol.code).not.toContain("alert_999");
  });
});
