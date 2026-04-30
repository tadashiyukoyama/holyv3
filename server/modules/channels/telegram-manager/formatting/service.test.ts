import { describe, expect, it } from "vitest";
import {
  buildReplyKeyboard,
  buildTelegramApprovalReplyMarkup,
  buildTelegramConfirmationReplyMarkup,
  escapeHtml,
  formatTelegramReportTitle,
  normalizeTelegramText,
  previewTelegramText,
  telegramLabelsMatch,
} from "./service";

describe("telegram-manager formatting", () => {
  it("normalizes accents and case", () => {
    expect(normalizeTelegramText("  Cardápio   Holy Water  ")).toBe("cardapio   holy water");
  });

  it("matches labels with accent-insensitive tolerance", () => {
    expect(telegramLabelsMatch("Cardpio", "Cardápio")).toBe(true);
    expect(telegramLabelsMatch("Holy Water Jundia", "Holy Water Jundiaí")).toBe(true);
  });

  it("builds a reply keyboard", () => {
    expect(buildReplyKeyboard([["Sim", "Cancelar"]])).toEqual({
      keyboard: [[{ text: "Sim" }, { text: "Cancelar" }]],
      resize_keyboard: true,
      one_time_keyboard: false,
    });
  });

  it("builds confirmation and approval markups", () => {
    expect(buildTelegramConfirmationReplyMarkup()).toEqual({
      keyboard: [[{ text: "Sim" }, { text: "Cancelar" }], [{ text: "📋 Menu principal" }]],
      resize_keyboard: true,
      one_time_keyboard: false,
    });
    expect(buildTelegramApprovalReplyMarkup()).toEqual({
      keyboard: [[{ text: "✅ Aprovar" }, { text: "❌ Rejeitar" }], [{ text: "📋 Menu principal" }]],
      resize_keyboard: true,
      one_time_keyboard: false,
    });
  });

  it("escapes html and formats report titles", () => {
    expect(escapeHtml("<b>&\"'</b>")).toBe("&lt;b&gt;&amp;&quot;&#39;&lt;/b&gt;");
    expect(formatTelegramReportTitle("Relatório <hoje>")).toBe("<b>Relatório &lt;hoje&gt;</b>");
  });

  it("previews text with whitespace collapsed", () => {
    expect(previewTelegramText("  linha 1\nlinha 2  ", 12)).toBe("linha 1 linh");
  });
});
