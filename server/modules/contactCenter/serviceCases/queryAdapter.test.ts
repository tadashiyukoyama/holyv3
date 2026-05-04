import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildServiceCaseReadModelInputFromAlertRow,
  buildServiceCaseReadModelInputFromConversationRow,
  buildServiceCaseReadModelInputFromReservationRow,
  getDerivedServiceCaseByIdReadOnly,
  getDerivedServiceCaseByProtocolReadOnly,
  listDerivedServiceCasesReadOnly,
  type MessagingAlertRow,
  type MessagingConversationRow,
  type MessagingMessageRow,
  type MessagingReservationRow,
  type ServiceCaseReadOnlyQuerySource,
} from "./queryAdapter";

function conversationRow(overrides: Partial<MessagingConversationRow> = {}): MessagingConversationRow {
  return {
    id: "conv_abc123",
    contactId: "contact_1",
    channelCode: "whatsapp",
    status: "open",
    summary: "Reclamacao do atendimento",
    reservationId: null,
    metadata: {
      intent: "complaint",
      houseKey: "jundiai",
      shortConversationId: "abc123",
      coverageIds: ["REC-001"],
    },
    createdAt: "2026-05-03T10:00:00.000Z",
    updatedAt: "2026-05-03T10:05:00.000Z",
    ...overrides,
  };
}

function reservationRow(overrides: Partial<MessagingReservationRow> = {}): MessagingReservationRow {
  return {
    id: "res_abc123",
    code: "ABC123",
    customerId: "customer_1",
    customerName: "Cliente Teste",
    customerPhone: "(11) 99999-9999",
    roomId: "room_jundiai",
    reservationDate: "2026-05-04",
    reservationTime: "19:30:00",
    partySize: 2,
    status: "confirmed",
    notes: "Reserva de teste",
    source: "manual",
    sourceChannel: "whatsapp",
    houseKey: "jundiai",
    createdAt: "2026-05-03T11:00:00.000Z",
    updatedAt: "2026-05-03T11:05:00.000Z",
    ...overrides,
  };
}

function alertRow(overrides: Partial<MessagingAlertRow> = {}): MessagingAlertRow {
  return {
    id: "alert_001",
    alertType: "service_followup",
    severity: "info",
    title: "Acompanhamento",
    message: "Gerente precisa olhar",
    deliveryChannel: "telegram",
    contactId: "contact_1",
    conversationId: "conv_abc123",
    reservationId: null,
    status: "open",
    payload: {
      intent: "general_request",
      coverageIds: ["SOL-001"],
    },
    sourceChannel: "site_chat",
    houseKey: "scs",
    createdAt: "2026-05-03T12:00:00.000Z",
    updatedAt: "2026-05-03T12:02:00.000Z",
    ...overrides,
  };
}

function messageRow(overrides: Partial<MessagingMessageRow> = {}): MessagingMessageRow {
  return {
    id: "msg_1",
    conversationId: "conv_abc123",
    direction: "inbound",
    role: "customer",
    content: "Quero reclamar do atendimento",
    createdAt: "2026-05-03T10:01:00.000Z",
    ...overrides,
  };
}

function buildSource(overrides: Partial<ServiceCaseReadOnlyQuerySource> = {}): ServiceCaseReadOnlyQuerySource {
  return {
    conversations: [conversationRow()],
    contacts: [
      {
        id: "contact_1",
        customerId: "customer_1",
        displayName: "Cliente Teste",
        phone: "(11) 99999-9999",
        sourceChannel: "whatsapp",
        profile: {
          houseKey: "jundiai",
          coverageIds: ["REC-001"],
        },
        createdAt: "2026-05-03T09:00:00.000Z",
        updatedAt: "2026-05-03T09:10:00.000Z",
      },
    ],
    messages: [messageRow()],
    reservations: [reservationRow()],
    alerts: [alertRow()],
    ...overrides,
  };
}

describe("contactCenter serviceCases queryAdapter", () => {
  it("builds a complaint case from a conversation row", () => {
    const input = buildServiceCaseReadModelInputFromConversationRow(conversationRow());

    expect(input?.sourceKind).toBe("conversation");
    expect(input?.sourceChannel).toBe("whatsapp");
    expect(input?.intent).toBe("complaint");
  });

  it("builds a reservation input from a linked reservation", () => {
    const input = buildServiceCaseReadModelInputFromReservationRow(reservationRow(), {
      sourceChannel: "whatsapp",
      contact: buildSource().contacts?.[0] ?? null,
    });

    expect(input?.sourceKind).toBe("reservation");
    expect(input?.reservation?.code).toBe("ABC123");
    expect(input?.reservation?.status).toBe("confirmed");
  });

  it("builds a resolved reservation case from a conversation linked to a confirmed reservation", () => {
    const source = buildSource({
      conversations: [
        conversationRow({
          reservationId: "res_abc123",
          metadata: {
            intent: "complaint",
            houseKey: "jundiai",
            shortConversationId: "abc123",
            coverageIds: ["REC-001"],
          },
        }),
      ],
      reservations: [reservationRow({ status: "confirmed" })],
      alerts: [],
    });

    const list = listDerivedServiceCasesReadOnly(source);
    const caseByProtocol = list.find(item => item.protocol.code === "RES-ABC123");

    expect(caseByProtocol).toMatchObject({
      canonical: false,
      persistence: "derived",
      type: "reservation",
      status: "resolved",
      priority: "normal",
    });
  });

  it("builds an alert input only when the alert is linked", () => {
    const input = buildServiceCaseReadModelInputFromAlertRow(alertRow(), {
      conversation: conversationRow(),
      contact: buildSource().contacts?.[0] ?? null,
    });

    expect(input?.sourceKind).toBe("alert");
    expect(input?.sourceId).toBe("alert_001");
    expect(input?.conversationId).toBe("conv_abc123");
  });

  it("keeps the conversation case when an alert duplicates the same protocol code", () => {
    const source = buildSource({
      conversations: [
        conversationRow({
          id: "conv_abc123",
          summary: "Conversation complaint",
          updatedAt: "2026-05-03T10:05:00.000Z",
          metadata: {
            intent: "complaint",
            houseKey: "jundiai",
            shortConversationId: "abc123",
            coverageIds: ["REC-001"],
          },
        }),
      ],
      alerts: [
        alertRow({
          conversationId: "conv_abc123",
          updatedAt: "2026-05-03T12:30:00.000Z",
          payload: {
            intent: "complaint",
            coverageIds: ["REC-001"],
          },
        }),
      ],
      reservations: [],
      messages: [],
    });

    const list = listDerivedServiceCasesReadOnly(source);

    expect(list).toHaveLength(1);
    expect(list[0].sourceKind).toBe("conversation");
    expect(list[0].protocol.code.startsWith("REC-")).toBe(true);
  });

  it("excludes an alert without a linked conversation or reservation", () => {
    const input = buildServiceCaseReadModelInputFromAlertRow(
      alertRow({
        conversationId: null,
        reservationId: null,
        sourceChannel: null,
      }),
      {},
    );

    expect(input).toBeNull();
  });

  it("projects a linked alert normally when it is the only available case", () => {
    const input = buildServiceCaseReadModelInputFromAlertRow(
      alertRow({
        conversationId: "conv_alert_only",
        reservationId: null,
        sourceChannel: "site_chat",
      }),
      { sourceChannel: "site_chat" },
    );

    expect(input?.sourceKind).toBe("alert");
    expect(input?.sourceId).toBe("alert_001");
    expect(input?.sourceChannel).toBe("site_chat");
    expect(input?.conversationId).toBe("conv_alert_only");
  });

  it("projects complaint, reservation and alert cases read-only from fixtures", () => {
    const source = buildSource();
    const list = listDerivedServiceCasesReadOnly(source);

    expect(list).toHaveLength(3);
    expect(list[0].status).toBe("waiting_manager");
    expect(list.some(item => item.protocol.code === "RES-ABC123")).toBe(true);
    expect(list.some(item => item.protocol.code.startsWith("REC-"))).toBe(true);
    expect(list.some(item => item.protocol.code.startsWith("SOL-"))).toBe(true);
  });

  it("uses the default limit of 30 and the max limit of 100", () => {
    const conversations = Array.from({ length: 120 }, (_, index) =>
      conversationRow({
        id: `conv_${index.toString().padStart(3, "0")}`,
        contactId: `contact_${index}`,
        summary: `Caso ${index}`,
        metadata: {
          intent: "general_request",
          shortConversationId: `c${index}`,
        },
        updatedAt: `2026-05-03T10:${index.toString().padStart(2, "0")}:00.000Z`,
      }),
    );

    const source = buildSource({
      conversations,
      contacts: conversations.map((conversation, index) => ({
        id: `contact_${index}`,
        customerId: `customer_${index}`,
        displayName: `Cliente ${index}`,
        sourceChannel: "whatsapp",
        profile: { houseKey: index % 2 === 0 ? "jundiai" : "scs" },
        createdAt: "2026-05-03T09:00:00.000Z",
        updatedAt: "2026-05-03T09:10:00.000Z",
      })),
      messages: [],
      reservations: [],
      alerts: [],
    });

    expect(listDerivedServiceCasesReadOnly(source)).toHaveLength(30);
    expect(listDerivedServiceCasesReadOnly(source, { limit: 200 })).toHaveLength(100);
  });

  it("sorts by updatedAt desc and supports filters", () => {
    const source = buildSource({
      conversations: [
        conversationRow({
          id: "conv_b",
          contactId: "contact_2",
          channelCode: "instagram",
          status: "open",
          summary: "B",
          updatedAt: "2026-05-03T10:30:00.000Z",
          metadata: { intent: "complaint", houseKey: "scs", shortConversationId: "b" },
        }),
        conversationRow({
          id: "conv_a",
          contactId: "contact_1",
          status: "needs_human",
          summary: "A",
          updatedAt: "2026-05-03T10:10:00.000Z",
          metadata: { intent: "manager_request", houseKey: "jundiai", shortConversationId: "a" },
        }),
      ],
      contacts: [
        {
          id: "contact_1",
          customerId: "customer_1",
          displayName: "Cliente 1",
          sourceChannel: "whatsapp",
          profile: { houseKey: "jundiai" },
          createdAt: "2026-05-03T09:00:00.000Z",
          updatedAt: "2026-05-03T09:10:00.000Z",
        },
        {
          id: "contact_2",
          customerId: "customer_2",
          displayName: "Cliente 2",
          sourceChannel: "instagram",
          profile: { houseKey: "scs" },
          createdAt: "2026-05-03T09:00:00.000Z",
          updatedAt: "2026-05-03T09:10:00.000Z",
        },
      ],
      reservations: [],
      messages: [],
      alerts: [],
    });

    const list = listDerivedServiceCasesReadOnly(source);
    expect(list[0].updatedAt).toBe("2026-05-03T10:30:00.000Z");
    expect(listDerivedServiceCasesReadOnly(source, { status: "waiting_human" })).toHaveLength(1);
    expect(listDerivedServiceCasesReadOnly(source, { sourceChannel: "instagram" })).toHaveLength(1);
    expect(listDerivedServiceCasesReadOnly(source, { houseKey: "jundiai" })).toHaveLength(1);
  });

  it("supports lookup by id and protocol code", () => {
    const source = buildSource();
    const list = listDerivedServiceCasesReadOnly(source);
    const byId = getDerivedServiceCaseByIdReadOnly(source, list[0].id);
    const byProtocol = getDerivedServiceCaseByProtocolReadOnly(source, list[0].protocol.code);

    expect(byId?.id).toBe(list[0].id);
    expect(byProtocol?.protocol.code).toBe(list[0].protocol.code);
  });

  it("does not mutate rows or depend on runtime modules", () => {
    const source = buildSource();
    const snapshot = structuredClone(source);

    listDerivedServiceCasesReadOnly(source);

    expect(source).toEqual(snapshot);
  });

  it("does not write and does not import routes or messaging service", () => {
    const files = [
      "server/modules/contactCenter/serviceCases/queryAdapter.ts",
      "server/modules/contactCenter/serviceCases/queryAdapter.test.ts",
      "server/modules/contactCenter/serviceCases/index.ts",
    ];

    for (const file of files) {
      const source = fs.readFileSync(path.join(process.cwd(), file), "utf8");
      expect(source).not.toMatch(/\binsert\s*\(/);
      expect(source).not.toMatch(/\bupdate\s*\(/);
      expect(source).not.toMatch(/\bdelete\s*\(/);
      expect(source).not.toMatch(/\bupsert\b/i);
      expect(source).not.toMatch(/\bdispatch\b/i);
      expect(source).not.toMatch(/\benqueue\b/i);
      expect(source).not.toMatch(/\boutbox\b/i);
      expect(source).not.toMatch(/server\/routes\//);
      expect(source).not.toMatch(/server\/messaging\/service\.ts/);
      expect(source).not.toMatch(/\bfetch\s*\(/);
      expect(source).not.toMatch(/process\.env/);
    }
  });
});
