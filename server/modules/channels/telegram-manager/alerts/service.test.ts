import { describe, expect, it, vi } from "vitest";

vi.mock("../../../../db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          orderBy: () => ({
            limit: async () => [],
          }),
        }),
      }),
    }),
  },
  schema: {
    messagingAlerts: {
      status: "status",
      createdAt: "createdAt",
    },
  },
}));

import {
  buildAlertRelayTelegramMessage,
  buildTelegramAlertsInboxReportFromRows,
  buildTelegramExecutiveAlertList,
  buildTelegramManagerAlertText,
} from "./service";

describe("telegram-manager alerts", () => {
  it("passes through already structured executive messages", () => {
    const structured = "[ALERTA] Reserva grande\n\nNome     : Cesar";
    const message = buildAlertRelayTelegramMessage({
      alertType: "large_reservation",
      severity: "warn",
      title: "Reserva grande",
      message: structured,
      deliveryChannel: "telegram",
      payload: null,
    });

    expect(message).toBe(structured);
  });

  it("upgrades generic alerts with useful manager fields", () => {
    const message = buildAlertRelayTelegramMessage({
      alertType: "commercial_handoff",
      severity: "warn",
      title: "Atendimento comercial solicitado",
      message: "Cliente pediu retorno sobre parceria corporativa.",
      deliveryChannel: "telegram",
      payload: {
        contactName: "Cesar",
        phone: "11961240197",
        company: "Holy Water",
        channelCode: "instagram",
        sector: "commercial",
      },
    });

    expect(message).toContain("[AVISO] Atendimento comercial solicitado");
    expect(message).toContain("Nome");
    expect(message).toContain("Telefone");
    expect(message).toContain("Empresa");
    expect(message).toContain("Canal");
    expect(message).toContain("Resumo");
    expect(message).toContain("Instagram");
  });

  it("formats the executive alert list and inbox report", () => {
    expect(buildTelegramExecutiveAlertList([{ title: "Capacidade lotada", severity: "high" }])).toContain("Capacidade lotada");
    expect(buildTelegramExecutiveAlertList([])).toBe("â€¢ Nenhum alerta aberto");
    expect(
      buildTelegramAlertsInboxReportFromRows([
        { title: "Capacidade lotada", message: "Sala principal cheia", severity: "high" },
      ])
    ).toContain("Sala principal cheia");
  });

  it("builds manager notification text through the shared formatter", () => {
    const message = buildTelegramManagerAlertText("Alerta executivo", [["Categoria", "Operacional"]]);
    expect(message).toContain("Alerta executivo");
    expect(message).toContain("Categoria");
    expect(message).toContain("Operacional");
  });
});
