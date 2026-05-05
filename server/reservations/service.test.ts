import { beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../db/schema";

const { dbMock, alertMock, remindersMock, rulesMock, operationalMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
    insert: vi.fn(),
  };
  const alertMock = vi.fn().mockResolvedValue(undefined);
  const remindersMock = vi.fn().mockResolvedValue([]);
  const operationalMock = {
    loadReservationOperationalSnapshot: vi.fn(),
  };
  const rulesMock = {
    loadReservationEffectiveMinutes: vi.fn().mockResolvedValue(60),
    isSCSReservationDateAllowed: vi.fn().mockReturnValue(true),
    isWithinOperatingHours: vi.fn().mockReturnValue(true),
    isReservationEndingWithinOperatingHours: vi.fn().mockReturnValue(true),
    getRoomCapacityAvailability: vi.fn().mockResolvedValue({
      avgMinutes: 90,
      selectedMinutes: 1140,
      availability: [
        {
          table: {
            id: "table-small",
            capacity: 2,
            status: "available",
          },
          activeReservation: null,
        },
      ],
      availableTables: [
        {
          id: "table-small",
          capacity: 8,
          status: "available",
        },
      ],
      availableSeats: 8,
    }),
    pickBestTable: vi.fn().mockReturnValue(null),
    ReservationSlotBusyError: class ReservationSlotBusyError extends Error {},
    upsertReservationCustomer: vi.fn().mockResolvedValue({
      id: "customer-1",
      phone: "11999999999",
      name: "Ana",
    }),
    withReservationDayLock: vi.fn(async (_date: string, handler: () => Promise<unknown>) => handler()),
  };
  return { dbMock, alertMock, remindersMock, rulesMock, operationalMock };
});

function makeOperationalSnapshot(overrides: Record<string, unknown> = {}) {
  return {
    config: { version: 1, units: {} },
    houseKey: "jundiai",
    date: "2026-04-16",
    unit: {
      reservationsEnabled: true,
      maxPartySize: 200,
      averageStayMinutes: 60,
      capacityCapPercent: 100,
      weeklyHours: {},
      dateOverrides: [],
    },
    window: {
      houseKey: "jundiai",
      date: "2026-04-16",
      weekday: "thursday",
      openTime: "11:30",
      closeTime: "22:00",
      openMinutes: 690,
      closeMinutes: 1320,
      label: "Todos os dias · 11h30 as 22h00",
      notes: null,
      isClosed: false,
      source: "weekly",
    },
    averageStayMinutes: 60,
    capacityCapPercent: 100,
    ...overrides,
  };
}

vi.mock("../db", () => ({
  db: dbMock,
  schema,
}));

vi.mock("../modules/operationalConfig/service", () => operationalMock);
vi.mock("../modules/reservations/rules", () => rulesMock);
vi.mock("../modules/reservations/capacity", () => ({
  getRoomCapacityAvailability: rulesMock.getRoomCapacityAvailability,
  getTableAvailability: vi.fn(),
  pickBestTable: rulesMock.pickBestTable,
}));
vi.mock("../modules/reservations/reminders", () => ({
  scheduleReservationRemindersForReservation: remindersMock,
}));
vi.mock("../messaging/service", () => ({
  createTelegramAlertSafe: alertMock,
}));

import { ReservationStatus, createReservationRecord } from "./service";

describe("createReservationRecord", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    operationalMock.loadReservationOperationalSnapshot.mockResolvedValue(makeOperationalSnapshot());

    const reservationRow = {
      id: "reservation-1",
      code: "R-TEST01",
      customerId: "customer-1",
      customerName: "Ana",
      customerPhone: "11999999999",
      roomId: "room-jundiai-1",
      reservationDate: "2026-04-16",
      reservationTime: "19:00:00",
      partySize: 4,
      status: "pending",
      tableId: null,
      tableAssignedAt: null,
      notes: "Mesa perto da janela",
      source: "manual",
      createdAt: new Date("2026-04-15T12:00:00.000Z"),
      updatedAt: new Date("2026-04-15T12:00:00.000Z"),
    };

    dbMock.select.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => ({
          limit: async () => {
            if (table === schema.diningRooms) {
              return [{ id: "room-jundiai-1", houseKey: "jundiai", name: "Holy Water Jundiai" }];
            }
            if (table === schema.reservations) return [reservationRow];
            return [];
          },
        }),
      }),
    }));

    dbMock.insert.mockReturnValue({
      values: () => ({
        $returningId: async () => [{ id: "reservation-1" }],
      }),
    });
  });

  it("creates a reservation with a selected room without assigning a table", async () => {
    const result = await createReservationRecord({
      customerName: "Ana",
      customerPhone: "11999999999",
      roomId: "room-jundiai-1",
      reservationDate: "2026-04-16",
      reservationTime: "19:00",
      partySize: 4,
      notes: "Mesa perto da janela",
      source: "web",
    });

    expect(result.tableAssigned).toBeNull();
    expect(result.status).toBe("pending");
    expect(result.reservation.tableId).toBeNull();
    expect(result.reservation.tableAssignedAt).toBeNull();
    expect(result.reservation.notes).toBe("Mesa perto da janela");
    expect(operationalMock.loadReservationOperationalSnapshot).toHaveBeenCalledWith({
      houseKey: "jundiai",
      date: "2026-04-16",
    });
    expect(rulesMock.getRoomCapacityAvailability).toHaveBeenCalledWith(
      "2026-04-16",
      "19:00",
      "room-jundiai-1",
      60,
    );
    expect(rulesMock.pickBestTable).not.toHaveBeenCalled();
    expect(alertMock).not.toHaveBeenCalled();
    expect(remindersMock).toHaveBeenCalledTimes(1);
  });

  it("rejects reservations when the room has fewer free seats than requested", async () => {
    rulesMock.getRoomCapacityAvailability.mockResolvedValueOnce({
      avgMinutes: 90,
      selectedMinutes: 1140,
      availability: [
        {
          table: {
            id: "table-small",
            capacity: 2,
            status: "available",
          },
          activeReservation: null,
        },
      ],
      availableTables: [
        {
          id: "table-small",
          capacity: 2,
          status: "available",
        },
      ],
      availableSeats: 2,
    });

    await expect(
      createReservationRecord({
        customerName: "Ana",
        customerPhone: "11999999999",
        roomId: "room-jundiai-1",
        reservationDate: "2026-04-16",
        reservationTime: "19:00",
        partySize: 4,
        notes: "Mesa perto da janela",
        source: "web",
      })
    ).rejects.toMatchObject({
      name: "ReservationRouteError",
      code: "room_capacity_insufficient",
      status: 409,
      details: expect.objectContaining({
        availableSeats: 2,
        missingSeats: 2,
      }),
    });

    expect(alertMock).toHaveBeenCalledWith(expect.objectContaining({
      alertType: "capacity_warning",
      severity: "warn",
      reservationId: null,
      message: expect.stringContaining("Faltam 2 lugares"),
      payload: expect.objectContaining({
        availableSeats: 2,
        missingSeats: 2,
        blocked: true,
      }),
    }));
    expect(dbMock.insert).not.toHaveBeenCalled();
    expect(rulesMock.upsertReservationCustomer).not.toHaveBeenCalled();
    expect(remindersMock).not.toHaveBeenCalled();
  });

  it("rejects reservations when the room has no available capacity", async () => {
    rulesMock.getRoomCapacityAvailability.mockResolvedValueOnce({
      avgMinutes: 90,
      selectedMinutes: 1140,
      availability: [],
      availableTables: [],
      availableSeats: 0,
    });

    await expect(
      createReservationRecord({
        customerName: "Ana",
        customerPhone: "11999999999",
        roomId: "room-jundiai-1",
        reservationDate: "2026-04-16",
        reservationTime: "19:00",
        partySize: 4,
        notes: "Mesa perto da janela",
        source: "web",
      })
    ).rejects.toMatchObject({
      name: "ReservationRouteError",
      code: "room_capacity_insufficient",
      status: 409,
    });

    expect(dbMock.insert).not.toHaveBeenCalled();
  });

  it("rejects Sunday reservations in SCS outside the allowed Sunday hours", async () => {
    operationalMock.loadReservationOperationalSnapshot.mockResolvedValueOnce(makeOperationalSnapshot({
      houseKey: "scs",
      date: "2026-05-17",
      unit: {
        reservationsEnabled: true,
        maxPartySize: 80,
        averageStayMinutes: 60,
        capacityCapPercent: 100,
        weeklyHours: {},
        dateOverrides: [],
      },
      window: {
        houseKey: "scs",
        date: "2026-05-17",
        weekday: "sunday",
        openTime: "12:00",
        closeTime: "17:00",
        openMinutes: 720,
        closeMinutes: 1020,
        label: "Domingo · 12h as 17h",
        notes: null,
        isClosed: false,
        source: "weekly",
      },
      averageStayMinutes: 60,
      capacityCapPercent: 100,
    }) as never);
    rulesMock.isWithinOperatingHours.mockReturnValueOnce(false);
    dbMock.select.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => ({
          limit: async () => {
            if (table === schema.diningRooms) {
              return [{ id: "room-scs-1", houseKey: "scs", name: "Holy Water Sao Caetano do Sul" }];
            }
            return [];
          },
        }),
      }),
    }));

    await expect(
      createReservationRecord({
        customerName: "Ana",
        customerPhone: "11999999999",
        roomId: "room-scs-1",
        reservationDate: "2026-05-17",
        reservationTime: "18:00",
        partySize: 4,
        source: "web",
      })
    ).rejects.toMatchObject({
      name: "ReservationRouteError",
      code: "outside_business_hours",
      status: 400,
      details: expect.objectContaining({
        open: "12:00",
        close: "17:00",
      }),
    });

    expect(dbMock.insert).not.toHaveBeenCalled();
  });

  it("rejects reservations in SCS when the temporary block toggle is active", async () => {
    operationalMock.loadReservationOperationalSnapshot.mockResolvedValueOnce(makeOperationalSnapshot({
      houseKey: "scs",
      date: "2026-05-17",
      unit: {
        reservationsEnabled: false,
        maxPartySize: 80,
        averageStayMinutes: 60,
        capacityCapPercent: 100,
        weeklyHours: {},
        dateOverrides: [],
      },
      window: {
        houseKey: "scs",
        date: "2026-05-17",
        weekday: "sunday",
        openTime: "12:00",
        closeTime: "17:00",
        openMinutes: 720,
        closeMinutes: 1020,
        label: "Domingo · 12h as 17h",
        notes: null,
        isClosed: false,
        source: "weekly",
      },
      averageStayMinutes: 60,
      capacityCapPercent: 100,
    }) as never);

    await expect(
      createReservationRecord({
        customerName: "Ana",
        customerPhone: "11999999999",
        roomId: "room-scs-1",
        reservationDate: "2026-05-17",
        reservationTime: "14:00",
        partySize: 4,
        source: "web",
      })
    ).rejects.toMatchObject({
      name: "ReservationRouteError",
      code: "house_reservations_blocked",
      status: 409,
    });

    expect(dbMock.insert).not.toHaveBeenCalled();
  });

  it("rejects reservations in Jundiai when the temporary block toggle is active", async () => {
    operationalMock.loadReservationOperationalSnapshot.mockResolvedValueOnce(makeOperationalSnapshot({
      houseKey: "jundiai",
      date: "2026-05-17",
      unit: {
        reservationsEnabled: false,
        maxPartySize: 200,
        averageStayMinutes: 60,
        capacityCapPercent: 100,
        weeklyHours: {},
        dateOverrides: [],
      },
      window: {
        houseKey: "jundiai",
        date: "2026-05-17",
        weekday: "sunday",
        openTime: "11:30",
        closeTime: "22:00",
        openMinutes: 690,
        closeMinutes: 1320,
        label: "Todos os dias · 11h30 as 22h00",
        notes: null,
        isClosed: false,
        source: "weekly",
      },
      averageStayMinutes: 60,
      capacityCapPercent: 100,
    }) as never);

    await expect(
      createReservationRecord({
        customerName: "Ana",
        customerPhone: "11999999999",
        roomId: "room-jundiai-1",
        reservationDate: "2026-05-17",
        reservationTime: "14:00",
        partySize: 4,
        source: "web",
      })
    ).rejects.toMatchObject({
      name: "ReservationRouteError",
      code: "house_reservations_blocked",
      status: 409,
      details: expect.objectContaining({
        houseKey: "jundiai",
      }),
    });

    expect(dbMock.insert).not.toHaveBeenCalled();
  });

  it("accepts checked_in as a reservation status", () => {
    expect(ReservationStatus.parse("checked_in")).toBe("checked_in");
  });

  it("accepts a reservation that ends exactly at closing time", async () => {
    operationalMock.loadReservationOperationalSnapshot.mockResolvedValueOnce(makeOperationalSnapshot({
      window: {
        houseKey: "jundiai",
        date: "2026-04-16",
        weekday: "thursday",
        openTime: "11:30",
        closeTime: "23:00",
        openMinutes: 690,
        closeMinutes: 1380,
        label: "Todos os dias · 11h30 as 23h00",
        notes: null,
        isClosed: false,
        source: "weekly",
      },
    }) as never);

    await expect(
      createReservationRecord({
        customerName: "Ana",
        customerPhone: "11999999999",
        roomId: "room-jundiai-1",
        reservationDate: "2026-04-16",
        reservationTime: "22:00",
        partySize: 4,
        notes: "Mesa perto da janela",
        source: "web",
      })
    ).resolves.toMatchObject({
      status: "pending",
    });

    expect(rulesMock.isReservationEndingWithinOperatingHours).toHaveBeenCalledWith(
      "22:00",
      expect.objectContaining({
        openTime: "11:30",
        closeTime: "23:00",
      }),
      60,
    );
  });

  it("rejects a reservation that would end after closing time", async () => {
    operationalMock.loadReservationOperationalSnapshot.mockResolvedValueOnce(makeOperationalSnapshot({
      window: {
        houseKey: "jundiai",
        date: "2026-04-16",
        weekday: "thursday",
        openTime: "11:30",
        closeTime: "23:00",
        openMinutes: 690,
        closeMinutes: 1380,
        label: "Todos os dias · 11h30 as 23h00",
        notes: null,
        isClosed: false,
        source: "weekly",
      },
    }) as never);
    rulesMock.isReservationEndingWithinOperatingHours.mockReturnValueOnce(false);

    await expect(
      createReservationRecord({
        customerName: "Ana",
        customerPhone: "11999999999",
        roomId: "room-jundiai-1",
        reservationDate: "2026-04-16",
        reservationTime: "22:30",
        partySize: 4,
        notes: "Mesa perto da janela",
        source: "web",
      })
    ).rejects.toMatchObject({
      name: "ReservationRouteError",
      code: "outside_business_hours",
      status: 400,
      details: expect.objectContaining({
        effectiveDurationMinutes: 60,
      }),
    });

    expect(rulesMock.isReservationEndingWithinOperatingHours).toHaveBeenCalledWith(
      "22:30",
      expect.objectContaining({
        openTime: "11:30",
        closeTime: "23:00",
      }),
      60,
    );
    expect(dbMock.insert).not.toHaveBeenCalled();
  });
});
