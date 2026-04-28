import { describe, expect, it, vi } from "vitest";
import * as schema from "../db/schema";

const { dbMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
  };
  return { dbMock };
});

vi.mock("../db", () => ({
  db: dbMock,
  schema,
}));

import {
  buildCareerApplicationPromptReply,
  buildCareerApplicationTelegramMessage,
  buildFreshCareerApplicationDraft,
  extractCareerApplicationDraft,
  isCareerApplicationAnswerValid,
  isCareerApplicationLeadMessage,
  serializeCareerApplicationDraft,
} from "./careerConversation";

describe("career application draft", () => {
  it("preserves the saved application draft", () => {
    const draft = buildFreshCareerApplicationDraft("2026-04-22T12:00:00.000Z");
    draft.name = "Cesar";
    draft.phone = "11999999999";
    draft.email = "cesar@example.com";
    draft.vacancy = "garcom";
    draft.age = 28;

    const restored = extractCareerApplicationDraft(serializeCareerApplicationDraft(draft));

    expect(restored?.active).toBe(true);
    expect(restored?.name).toBe("Cesar");
    expect(restored?.phone).toBe("11999999999");
    expect(restored?.email).toBe("cesar@example.com");
    expect(restored?.vacancy).toBe("garcom");
    expect(restored?.age).toBe(28);
  });

  it("detects career lead messages", () => {
    expect(isCareerApplicationLeadMessage("trabalhe conosco")).toBe(true);
    expect(isCareerApplicationLeadMessage("quero uma vaga")).toBe(true);
    expect(isCareerApplicationLeadMessage("quero ver o cardapio")).toBe(false);
  });

  it("validates the expected answer per step", () => {
    expect(isCareerApplicationAnswerValid("name", "Cesar Yuhoyama", "site_chat")).toBe(true);
    expect(isCareerApplicationAnswerValid("phone", "11961240197", "site_chat")).toBe(true);
    expect(isCareerApplicationAnswerValid("email", "cesar@teste.com", "site_chat")).toBe(true);
    expect(isCareerApplicationAnswerValid("vacancy", "garcom", "site_chat")).toBe(true);
    expect(isCareerApplicationAnswerValid("age", "28", "site_chat")).toBe(true);
    expect(isCareerApplicationAnswerValid("age", "sim", "site_chat")).toBe(false);
  });

  it("asks for the correct next field", () => {
    expect(buildCareerApplicationPromptReply("name")).toContain("nome completo");
    expect(buildCareerApplicationPromptReply("phone")).toContain("telefone");
    expect(buildCareerApplicationPromptReply("email")).toContain("e-mail");
    expect(buildCareerApplicationPromptReply("vacancy")).toContain("vaga");
    expect(buildCareerApplicationPromptReply("age")).toContain("idade");
  });

  it("formats the Telegram notification with the application data", () => {
    const message = buildCareerApplicationTelegramMessage({
      name: "Cesar Yuhoyama",
      phone: "11961240197",
      email: "cesar@example.com",
      vacancy: "garcom",
      age: 28,
      channelCode: "whatsapp",
      contactName: "Cesar",
    });

    expect(message).toContain("Cesar Yuhoyama");
    expect(message).toContain("11961240197");
    expect(message).toContain("cesar@example.com");
    expect(message).toContain("garcom");
    expect(message).toContain("28");
    expect(message).toContain("WhatsApp");
  });
});
