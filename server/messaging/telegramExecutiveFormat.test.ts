import { describe, expect, it } from "vitest";
import {
  buildTelegramExecutiveText,
  formatExecutiveChannelLabel,
  formatExecutivePriorityLabel,
  formatExecutiveSeverityLabel,
} from "./telegramExecutiveFormat";

describe("telegram executive formatter", () => {
  it("formats labels in an aligned executive layout", () => {
    const message = buildTelegramExecutiveText("Reclamacao urgente", [
      ["Nome", "Cesar Yuhoyama"],
      ["Telefone", "11961240197"],
      ["Resumo", "Cliente relatou atraso no atendimento."],
    ]);

    expect(message).toContain("[ALERTA] Reclamacao urgente");
    expect(message).toContain("Nome");
    expect(message).toContain("Telefone");
    expect(message).toContain("Resumo");
    expect(message).toContain("Cesar Yuhoyama");
  });

  it("normalizes executive labels for operational channels and priority", () => {
    expect(formatExecutiveChannelLabel("whatsapp")).toBe("WhatsApp");
    expect(formatExecutiveChannelLabel("site_chat")).toBe("Site");
    expect(formatExecutiveSeverityLabel("high")).toBe("Alta");
    expect(formatExecutivePriorityLabel("normal")).toBe("Normal");
  });
});
