import { describe, expect, it } from "vitest";
import {
  buildHealthCards,
  buildMessagingCards,
  buildOperationalAlerts,
  buildReservationCounts,
} from "@shared/operationalDashboard";

describe("operational dashboard helpers", () => {
  it("summarizes reservation pressure for the day", () => {
    const counts = buildReservationCounts([
      {
        id: "res-1",
        status: "pending",
        partySize: 12,
        tableId: null,
      },
      {
        id: "res-2",
        status: "confirmed",
        partySize: 4,
        tableId: "table-1",
      },
      {
        id: "res-3",
        status: "checked_in",
        partySize: 3,
        tableId: null,
      },
      {
        id: "res-4",
        status: "cancelled",
        partySize: 2,
      },
    ]);

    expect(counts).toEqual({
      total: 4,
      confirmed: 1,
      pending: 1,
      checkedIn: 1,
      seated: 0,
      cancelled: 1,
      completed: 0,
      largeGroups: 1,
      attention: 2,
      unassigned: 3,
    });
  });

  it("builds health and messaging status cards from existing API snapshots", () => {
    const healthCards = buildHealthCards({
      ok: true,
      ready: true,
      live: true,
      db: true,
      startup: { phase: "ready", migrationMode: "disabled" },
    });

    expect(healthCards).toEqual([
      expect.objectContaining({
        key: "health-app",
        label: "App/API",
        value: "Saudavel",
        tone: "emerald",
      }),
      expect.objectContaining({
        key: "health-db",
        label: "Banco",
        value: "Saudavel",
        tone: "emerald",
      }),
      expect.objectContaining({
        key: "health-startup",
        label: "Startup",
        value: "ready",
        tone: "emerald",
      }),
    ]);

    const messagingCards = buildMessagingCards({
      counts: {
        contacts: 9,
        conversations: 4,
        messages: 18,
        alerts: 2,
        tasks: 1,
        documents: 3,
        managerContacts: 1,
      },
      diagnostics: [
        {
          code: "whatsapp",
          name: "WhatsApp",
          enabled: true,
          ready: true,
          status: "ready",
          liveStatus: "connected",
          missingKeys: [],
          delivery: {
            failedCount: 0,
            queuedCount: 1,
            lastFailureAt: null,
            lastFailureReason: null,
            lastProviderError: null,
          },
        },
        {
          code: "instagram",
          name: "Instagram",
          enabled: true,
          ready: false,
          status: "needs_config",
          liveStatus: "needs_config",
          missingKeys: ["webhookUrl"],
          delivery: {
            failedCount: 2,
            queuedCount: 3,
            lastFailureAt: "2026-05-03T10:00:00.000Z",
            lastFailureReason: "missing_webhook",
            lastProviderError: "timeout",
          },
        },
      ],
      alerts: [
        {
          id: "alert-a",
          alertType: "public_knowledge_gap",
          severity: "info",
          title: "Consulta sem confirmacao",
          message: "Encaminhar para humano",
          deliveryChannel: "telegram",
          conversationId: "conv-1",
          status: "open",
          createdAt: "2026-05-03T11:30:00.000Z",
        },
        {
          id: "alert-b",
          alertType: "delivery_failed",
          severity: "critical",
          title: "Falha de entrega",
          message: "Provider respondeu timeout",
          deliveryChannel: "whatsapp",
          status: "open",
          createdAt: "2026-05-03T11:40:00.000Z",
        },
      ],
    });

    expect(messagingCards).toEqual([
      expect.objectContaining({
        key: "messaging-channels",
        value: "1/2",
        tone: "amber",
      }),
      expect.objectContaining({
        key: "messaging-conversations",
        value: "4",
        tone: "blue",
      }),
      expect.objectContaining({
        key: "messaging-alerts",
        value: "2",
        tone: "rose",
      }),
      expect.objectContaining({
        key: "messaging-outbox",
        value: "2",
        tone: "rose",
      }),
    ]);
  });

  it("builds a deduplicated operational alert feed from alerts, health, channels and reservations", () => {
    const alerts = buildOperationalAlerts({
      health: {
        ok: false,
        ready: false,
        live: true,
        db: false,
        startup: { phase: "failed", migrationMode: "disabled" },
      },
      diagnostics: [
        {
          code: "instagram",
          name: "Instagram",
          enabled: true,
          ready: false,
          status: "needs_config",
          liveStatus: "needs_config",
          missingKeys: ["webhookUrl"],
          delivery: {
            failedCount: 3,
            queuedCount: 1,
            lastFailureAt: "2026-05-03T10:00:00.000Z",
            lastFailureReason: "missing_webhook",
            lastProviderError: "timeout",
          },
        },
      ],
      reservations: [
        {
          id: "res-large",
          customerName: "Mesa cheia",
          reservationDate: "2026-05-03",
          reservationTime: "20:00:00",
          partySize: 14,
          status: "pending",
          code: "R-123",
        },
      ],
      alerts: [
        {
          id: "alert-1",
          alertType: "public_knowledge_gap",
          severity: "info",
          title: "Consulta sem confirmacao",
          message: "Encaminhar para humano",
          deliveryChannel: "telegram",
          conversationId: "conv-1",
          status: "open",
          createdAt: "2026-05-03T11:00:00.000Z",
        },
        {
          id: "alert-2",
          alertType: "resolved",
          severity: "warn",
          title: "Antigo",
          message: "Nao deve aparecer",
          status: "resolved",
          createdAt: "2026-05-03T09:00:00.000Z",
          resolvedAt: "2026-05-03T10:00:00.000Z",
        },
      ],
    });

    const ids = alerts.alerts.map(alert => alert.id);
    expect(ids[0]).toBe("health:startup");
    expect(ids).toEqual(
      expect.arrayContaining([
        "health:startup",
        "messaging:alert-1",
        "channel:instagram",
        "outbox:instagram",
        "reservation:res-large",
      ])
    );
    expect(ids).not.toContain("messaging:alert-2");
    expect(alerts.reservationCounts.largeGroups).toBe(1);
    expect(alerts.statusSummary.failedOutbox).toBe(3);
  });
});
