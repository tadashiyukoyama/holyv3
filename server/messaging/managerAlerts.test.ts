import { describe, expect, it, vi } from "vitest";

import * as schema from "../db/schema";

vi.mock("../db", () => ({
  db: {},
  schema,
}));

import { buildAlertRelayTelegramMessage } from "./managerAlerts";

describe("manager alerts relay formatting", () => {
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
});
