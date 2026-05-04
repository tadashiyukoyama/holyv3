import { beforeEach, describe, expect, it, vi } from "vitest";
import * as actualSchema from "../../../db/schema";

const { dbMock, state } = vi.hoisted(() => {
  return {
    dbMock: {
      select: vi.fn(),
      insert: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      $count: vi.fn(),
    },
    state: {
      conversations: [] as Array<Record<string, unknown>>,
      contacts: [] as Array<Record<string, unknown>>,
      messages: [] as Array<Record<string, unknown>>,
      reservations: [] as Array<Record<string, unknown>>,
      alerts: [] as Array<Record<string, unknown>>,
    },
  };
});

vi.mock("../../../db", () => ({
  db: dbMock,
  schema: actualSchema,
}));

vi.mock("../../../messaging/service", () => {
  throw new Error("endpointService must not import messaging service");
});

vi.mock("../../../routes/messaging", () => {
  throw new Error("endpointService must not import routes");
});

import {
  getServiceCaseByIdEndpointReadOnly,
  getServiceCaseByProtocolEndpointReadOnly,
  listServiceCasesEndpointReadOnly,
} from "./endpointService";

function iso(day: number, hour = "00:00:00") {
  return `2026-05-${String(day).padStart(2, "0")}T${hour}.000Z`;
}

function configureDb() {
  dbMock.select.mockImplementation(() => ({
    from(table: unknown) {
      if (table === actualSchema.messagingConversations) return Promise.resolve(state.conversations);
      if (table === actualSchema.messagingContacts) return Promise.resolve(state.contacts);
      if (table === actualSchema.messagingMessages) return Promise.resolve(state.messages);
      if (table === actualSchema.reservations) return Promise.resolve(state.reservations);
      if (table === actualSchema.messagingAlerts) return Promise.resolve(state.alerts);
      return Promise.resolve([]);
    },
  }));
}

beforeEach(() => {
  state.conversations = [];
  state.contacts = [];
  state.messages = [];
  state.reservations = [];
  state.alerts = [];

  dbMock.select.mockReset();
  dbMock.insert.mockReset();
  dbMock.update.mockReset();
  dbMock.delete.mockReset();
  dbMock.$count.mockReset();
  configureDb();
});

function buildConversation(index: number, overrides: Record<string, unknown> = {}) {
  return {
    id: `conv-${index}`,
    contactId: "contact-1",
    channelCode: "whatsapp",
    status: "open",
    summary: `Conversation ${index}`,
    reservationId: null,
    metadata: {
      intent: "general_request",
      shortConversationId: `abc${index}`,
      houseKey: "scs",
      coverageIds: ["coverage-a"],
    },
    createdAt: iso(index),
    updatedAt: iso(index, `0${index % 9}:00:00`),
    ...overrides,
  };
}

function buildContact(overrides: Record<string, unknown> = {}) {
  return {
    id: "contact-1",
    customerId: "customer-1",
    displayName: "Cliente 1",
    profile: {
      houseKey: "scs",
      coverageIds: ["coverage-a"],
    },
    sourceChannel: "whatsapp",
    createdAt: iso(1),
    updatedAt: iso(1, "01:00:00"),
    ...overrides,
  };
}

function buildReservation(overrides: Record<string, unknown> = {}) {
  return {
    id: "reservation-1",
    code: "HW-1001",
    customerId: "customer-1",
    customerName: "Cliente 1",
    status: "confirmed",
    sourceChannel: "whatsapp",
    houseKey: "scs",
    createdAt: iso(2),
    updatedAt: iso(2, "02:00:00"),
    ...overrides,
  };
}

function buildAlert(overrides: Record<string, unknown> = {}) {
  return {
    id: "alert-1",
    alertType: "manager_request",
    severity: "high",
    title: "Manager alert",
    message: "Manager request",
    deliveryChannel: "telegram",
    conversationId: "conv-1",
    reservationId: null,
    status: "open",
    payload: {
      intent: "manager_request",
      coverageIds: ["coverage-a"],
    },
    sourceChannel: "whatsapp",
    houseKey: "scs",
    createdAt: iso(3),
    updatedAt: iso(3, "03:00:00"),
    ...overrides,
  };
}

describe("service case endpoint service", () => {
  it("lists derived cases with default limit 30 and sorted by updatedAt desc", async () => {
    state.contacts = [buildContact()];
    state.conversations = Array.from({ length: 31 }, (_, index) =>
      buildConversation(index + 1, {
        id: `conv-${index + 1}`,
        metadata: {
          intent: "general_request",
          shortConversationId: `abc${index + 1}`,
          houseKey: "scs",
          coverageIds: ["coverage-a"],
        },
        createdAt: iso((index % 28) + 1),
        updatedAt: iso(((index + 1) % 28) + 1),
      }),
    );

    const result = await listServiceCasesEndpointReadOnly();
    expect(result.pagination).toEqual({ limit: 30, returned: 30, sort: "updatedAt_desc" });
    expect(result.meta).toEqual({ persistence: "derived", canonical: false, readModelVersion: "4C-1" });
    expect(result.data).toHaveLength(30);
    expect(result.data[0]?.updatedAt >= result.data[1]?.updatedAt).toBe(true);
    expect(dbMock.insert).not.toHaveBeenCalled();
    expect(dbMock.update).not.toHaveBeenCalled();
    expect(dbMock.delete).not.toHaveBeenCalled();
  });

  it("applies status sourceChannel houseKey and sourceKind filters", async () => {
    state.contacts = [buildContact()];
    state.conversations = [
      buildConversation(1, {
        id: "conv-1",
        status: "open",
        metadata: { intent: "complaint", shortConversationId: "abc1", houseKey: "scs", coverageIds: ["coverage-a"] },
      }),
      buildConversation(2, {
        id: "conv-2",
        channelCode: "instagram",
        status: "resolved",
        metadata: { intent: "general_request", shortConversationId: "abc2", houseKey: "jundiai", coverageIds: ["coverage-b"] },
      }),
    ];
    state.reservations = [
      buildReservation({
        id: "reservation-1",
        status: "confirmed",
        sourceChannel: "whatsapp",
        houseKey: "scs",
      }),
    ];
    state.alerts = [
      buildAlert({
        id: "alert-1",
        conversationId: "conv-1",
        reservationId: null,
        status: "open",
        sourceChannel: "whatsapp",
        houseKey: "scs",
      }),
    ];

    const statusFiltered = await listServiceCasesEndpointReadOnly({ status: "resolved" });
    expect(statusFiltered.data.every(item => item.status === "resolved")).toBe(true);

    const sourceChannelFiltered = await listServiceCasesEndpointReadOnly({ sourceChannel: "instagram" });
    expect(sourceChannelFiltered.data.every(item => item.sourceChannel === "instagram")).toBe(true);

    const houseKeyFiltered = await listServiceCasesEndpointReadOnly({ houseKey: "scs" });
    expect(houseKeyFiltered.data.every(item => item.houseKey === "scs")).toBe(true);

    const sourceKindFiltered = await listServiceCasesEndpointReadOnly({ sourceKind: "reservation" });
    expect(sourceKindFiltered.data.every(item => item.sourceKind === "reservation")).toBe(true);
  });

  it("looks up cases by id and protocol", async () => {
    state.contacts = [buildContact()];
    state.conversations = [
      buildConversation(1, {
        id: "conv-lookup",
        status: "open",
        metadata: {
          intent: "complaint",
          shortConversationId: "abc123",
          houseKey: "scs",
          coverageIds: ["coverage-a"],
        },
      }),
    ];

    const list = await listServiceCasesEndpointReadOnly();
    const item = list.data[0];
    expect(item).toBeDefined();
    expect(item?.protocol.code.startsWith("REC-")).toBe(true);

    const byId = await getServiceCaseByIdEndpointReadOnly(item!.id);
    expect(byId?.id).toBe(item!.id);

    const byProtocol = await getServiceCaseByProtocolEndpointReadOnly(item!.protocol.code);
    expect(byProtocol?.protocol.code).toBe(item!.protocol.code);
  });

  it("supports conversations with reservation status and alert-only projection", async () => {
    state.contacts = [buildContact()];
    state.conversations = [
      buildConversation(1, {
        id: "conv-reservation",
        reservationId: "reservation-1",
        status: "open",
        metadata: {
          intent: "reservation",
          shortConversationId: "abc777",
          houseKey: "scs",
          coverageIds: ["coverage-a"],
        },
      }),
      buildConversation(2, {
        id: "conv-alert",
        status: "open",
        metadata: {
          intent: "general_request",
          shortConversationId: "abc-alert",
          houseKey: "scs",
          coverageIds: ["coverage-a"],
        },
      }),
    ];
    state.reservations = [
      buildReservation({
        id: "reservation-1",
        status: "confirmed",
        sourceChannel: "whatsapp",
        houseKey: "scs",
      }),
    ];
    state.alerts = [
      buildAlert({
        id: "alert-only",
        conversationId: "conv-alert",
        reservationId: null,
        payload: {
          intent: "manager_request",
          coverageIds: ["coverage-a"],
        },
        status: "open",
        title: "Manager escalation",
        message: "Need manager review",
        sourceChannel: "whatsapp",
        houseKey: "scs",
      }),
    ];

    const result = await listServiceCasesEndpointReadOnly();
    const reservationCase = result.data.find(item => item.type === "reservation" && item.protocol.code === "RES-HW-1001");
    expect(reservationCase?.protocol.code).toBe("RES-HW-1001");
    expect(reservationCase?.status).toBe("resolved");

    const alertCase = result.data.find(item => item.sourceKind === "alert");
    expect(alertCase?.protocol.code.startsWith("GER-")).toBe(true);
    expect(alertCase?.sourceId).toBe("alert-only");
  });

  it("excludes unlinked reservations while keeping reservation linked by alert", async () => {
    state.contacts = [buildContact()];
    state.conversations = [
      buildConversation(1, {
        id: "conv-linked-by-alert",
        status: "open",
        metadata: {
          intent: "general_request",
          shortConversationId: "abc900",
          houseKey: "scs",
          coverageIds: ["coverage-a"],
        },
      }),
    ];
    state.reservations = [
      buildReservation({
        id: "reservation-unlinked",
        code: "HW-UNLINKED",
        status: "confirmed",
        sourceChannel: "whatsapp",
        houseKey: "scs",
      }),
      buildReservation({
        id: "reservation-linked-by-alert",
        code: "HW-LINKED",
        status: "confirmed",
        sourceChannel: "whatsapp",
        houseKey: "scs",
      }),
    ];
    state.alerts = [
      buildAlert({
        id: "alert-linked-reservation",
        conversationId: null,
        reservationId: "reservation-linked-by-alert",
        payload: {
          intent: "manager_request",
          coverageIds: ["coverage-a"],
        },
        status: "open",
        title: "Manager escalation",
        message: "Need manager review",
        sourceChannel: "whatsapp",
        houseKey: "scs",
      }),
    ];

    const result = await listServiceCasesEndpointReadOnly();
    expect(result.data.some(item => item.sourceId === "reservation-unlinked")).toBe(false);

    const linkedReservationCase = result.data.find(item => item.sourceId === "reservation-linked-by-alert");
    expect(linkedReservationCase?.sourceKind).toBe("reservation");
    expect(linkedReservationCase?.protocol.code).toBe("RES-HW-LINKED");
  });
});
