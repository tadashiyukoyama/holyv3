import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../db/schema";

const { dbMock, actionOutboxMock, serviceMock } = vi.hoisted(() => ({
  dbMock: {
    select: vi.fn(),
    update: vi.fn(),
  },
  actionOutboxMock: {
    enqueueMessagingActionOutbox: vi.fn(),
    drainMessagingActionOutbox: vi.fn(),
  },
  serviceMock: {
    sendPublicOutboundMessage: vi.fn(),
    retryPublicOutboundMessage: vi.fn(),
  },
}));

vi.mock("../db", () => ({
  db: dbMock,
  schema,
}));

vi.mock("./actionOutbox", () => ({
  enqueueMessagingActionOutbox: actionOutboxMock.enqueueMessagingActionOutbox,
  drainMessagingActionOutbox: actionOutboxMock.drainMessagingActionOutbox,
}));

vi.mock("./service", () => ({
  sendPublicOutboundMessage: serviceMock.sendPublicOutboundMessage,
  retryPublicOutboundMessage: serviceMock.retryPublicOutboundMessage,
}));

import {
  RESERVATION_REMINDER_ACTION,
  buildReservationReminderDedupeKey,
  buildReservationReminderSchedules,
  enqueueReservationRemindersForReservation,
  processReservationReminderOutboxItem,
} from "./reservationReminders";

function buildSelectChain(rows: unknown[]) {
  const limit = vi.fn().mockResolvedValue(rows);
  const orderBy = vi.fn().mockReturnValue({ limit });
  const where = vi.fn().mockReturnValue({ orderBy, limit });
  return {
    from: vi.fn().mockReturnValue({ where, orderBy, limit }),
  };
}

describe("reservation reminders", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-24T15:00:00.000Z"));
    dbMock.select.mockReset();
    dbMock.update.mockReset();
    actionOutboxMock.enqueueMessagingActionOutbox.mockReset();
    actionOutboxMock.drainMessagingActionOutbox.mockReset();
    serviceMock.sendPublicOutboundMessage.mockReset();
    serviceMock.retryPublicOutboundMessage.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("schedules same-day and one-hour reminders for future WhatsApp reservations", () => {
    const schedules = buildReservationReminderSchedules(
      {
        id: "res-1",
        code: "R-ABC123",
        customerId: "customer-1",
        customerName: "Cesar",
        customerPhone: "11961240197",
        roomId: "room-1",
        reservationDate: "2026-04-25",
        reservationTime: "20:30:00",
        partySize: 4,
        status: "pending",
        tableId: null,
        tableAssignedAt: null,
        notes: null,
        source: "whatsapp",
        createdAt: new Date("2026-04-24T15:00:00.000Z"),
        updatedAt: new Date("2026-04-24T15:00:00.000Z"),
      },
      new Date("2026-04-24T15:00:00.000Z")
    );

    expect(schedules).toHaveLength(2);
    expect(schedules[0]?.kind).toBe("same_day");
    expect(schedules[1]?.kind).toBe("one_hour_before");
    expect(schedules[0]?.availableAt.toISOString()).toBe("2026-04-25T13:00:00.000Z");
    expect(schedules[1]?.availableAt.toISOString()).toBe("2026-04-25T22:30:00.000Z");
  });

  it("does not schedule reminders for non-whatsapp reservations", () => {
    const schedules = buildReservationReminderSchedules(
      {
        id: "res-2",
        code: "R-ABC123",
        customerId: "customer-1",
        customerName: "Cesar",
        customerPhone: "11961240197",
        roomId: "room-1",
        reservationDate: "2026-04-25",
        reservationTime: "20:30:00",
        partySize: 4,
        status: "pending",
        tableId: null,
        tableAssignedAt: null,
        notes: null,
        source: "site_chat",
        createdAt: new Date("2026-04-24T15:00:00.000Z"),
        updatedAt: new Date("2026-04-24T15:00:00.000Z"),
      },
      new Date("2026-04-24T15:00:00.000Z")
    );

    expect(schedules).toEqual([]);
  });

  it("enqueues both reminder actions with deterministic dedupe keys", async () => {
    actionOutboxMock.enqueueMessagingActionOutbox
      .mockResolvedValueOnce({ id: "outbox-1" })
      .mockResolvedValueOnce({ id: "outbox-2" });

    const reservation = {
      id: "res-3",
      code: "R-ABC123",
      customerId: "customer-1",
      customerName: "Cesar",
      customerPhone: "11961240197",
      roomId: "room-1",
      reservationDate: "2026-04-25",
      reservationTime: "20:30:00",
      partySize: 4,
      status: "pending",
      tableId: null,
      tableAssignedAt: null,
      notes: null,
      source: "whatsapp",
      createdAt: new Date("2026-04-24T15:00:00.000Z"),
      updatedAt: new Date("2026-04-24T15:00:00.000Z"),
    } as const;

    await enqueueReservationRemindersForReservation(reservation, new Date("2026-04-24T15:00:00.000Z"));

    expect(actionOutboxMock.enqueueMessagingActionOutbox).toHaveBeenCalledTimes(2);
    expect(actionOutboxMock.enqueueMessagingActionOutbox).toHaveBeenNthCalledWith(1, expect.objectContaining({
      actionType: RESERVATION_REMINDER_ACTION,
      dedupeKey: buildReservationReminderDedupeKey("res-3", "same_day"),
    }));
    expect(actionOutboxMock.enqueueMessagingActionOutbox).toHaveBeenNthCalledWith(2, expect.objectContaining({
      actionType: RESERVATION_REMINDER_ACTION,
      dedupeKey: buildReservationReminderDedupeKey("res-3", "one_hour_before"),
    }));
  });

  it("sends a new reminder when no previous outbound exists", async () => {
    dbMock.select
      .mockReturnValueOnce(buildSelectChain([{
        id: "res-4",
        code: "R-REMIND1",
        customerId: null,
        customerName: "Cesar",
        customerPhone: "11961240197",
        roomId: "room-1",
        reservationDate: "2026-04-25",
        reservationTime: "20:30:00",
        partySize: 4,
        status: "pending",
        tableId: null,
        tableAssignedAt: null,
        notes: null,
        source: "whatsapp",
        createdAt: new Date("2026-04-24T15:00:00.000Z"),
        updatedAt: new Date("2026-04-24T15:00:00.000Z"),
      }]))
      .mockReturnValueOnce(buildSelectChain([]))
      .mockReturnValueOnce(buildSelectChain([]))
      .mockReturnValueOnce(buildSelectChain([{ id: "contact-1" }]))
      .mockReturnValueOnce(buildSelectChain([{ id: "conv-1" }]))
      .mockReturnValueOnce(buildSelectChain([{ houseKey: "jundiai", name: "Holy Water Jundiaí" }]));

    dbMock.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      }),
    });

    serviceMock.sendPublicOutboundMessage.mockResolvedValue({
      conversationId: "conv-1",
      message: {
        id: "msg-1",
        status: "sent",
        payload: {
          deliveryState: "sent",
        },
      },
    });

    const result = await processReservationReminderOutboxItem({
      id: "outbox-1",
      actionType: RESERVATION_REMINDER_ACTION,
      status: "queued",
      dedupeKey: "reservation_reminder:res-4:same_day",
      payload: {
        reservationId: "res-4",
        kind: "same_day",
      },
      attemptCount: 0,
      lastError: null,
      availableAt: new Date("2026-04-25T13:00:00.000Z"),
      processedAt: null,
      createdAt: new Date("2026-04-24T15:00:00.000Z"),
      updatedAt: new Date("2026-04-24T15:00:00.000Z"),
    });

    expect(result).toEqual({ ok: true });
    expect(serviceMock.sendPublicOutboundMessage).toHaveBeenCalledTimes(1);
    expect(serviceMock.sendPublicOutboundMessage).toHaveBeenCalledWith(expect.objectContaining({
      channelCode: "whatsapp",
      externalMessageId: "reservation_reminder:res-4:same_day",
    }));
  });

  it("retries an existing failed reminder message instead of creating another one", async () => {
    dbMock.select
      .mockReturnValueOnce(buildSelectChain([{
        id: "res-5",
        code: "R-REMIND2",
        customerId: "customer-1",
        customerName: "Cesar",
        customerPhone: "11961240197",
        roomId: "room-1",
        reservationDate: "2026-04-25",
        reservationTime: "20:30:00",
        partySize: 4,
        status: "pending",
        tableId: null,
        tableAssignedAt: null,
        notes: null,
        source: "whatsapp",
        createdAt: new Date("2026-04-24T15:00:00.000Z"),
        updatedAt: new Date("2026-04-24T15:00:00.000Z"),
      }]))
      .mockReturnValueOnce(buildSelectChain([{
        id: "msg-failed-1",
        conversationId: "conv-1",
        direction: "outbound",
        role: "restaurant",
        externalMessageId: "reservation_reminder:res-5:one_hour_before",
        content: "oi",
        payload: {
          deliveryState: "failed",
          deliveryReason: "transport_http_401",
        },
        status: "failed",
        createdAt: new Date("2026-04-25T20:00:00.000Z"),
      }]))
      .mockReturnValueOnce(buildSelectChain([{ houseKey: "jundiai", name: "Holy Water Jundiaí" }]));

    serviceMock.retryPublicOutboundMessage.mockResolvedValue({
      id: "msg-failed-1",
      status: "sent",
      payload: {
        deliveryState: "sent",
      },
    });

    const result = await processReservationReminderOutboxItem({
      id: "outbox-2",
      actionType: RESERVATION_REMINDER_ACTION,
      status: "failed",
      dedupeKey: "reservation_reminder:res-5:one_hour_before",
      payload: {
        reservationId: "res-5",
        kind: "one_hour_before",
      },
      attemptCount: 1,
      lastError: "transport_http_401",
      availableAt: new Date("2026-04-25T22:30:00.000Z"),
      processedAt: null,
      createdAt: new Date("2026-04-24T15:00:00.000Z"),
      updatedAt: new Date("2026-04-24T15:00:00.000Z"),
    });

    expect(result).toEqual({ ok: true });
    expect(serviceMock.retryPublicOutboundMessage).toHaveBeenCalledWith({ messageId: "msg-failed-1" });
    expect(serviceMock.sendPublicOutboundMessage).not.toHaveBeenCalled();
  });
});
