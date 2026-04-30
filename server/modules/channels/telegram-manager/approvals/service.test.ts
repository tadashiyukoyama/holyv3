import { describe, expect, it } from "vitest";
import {
  applyTelegramGuidedContextToPlan,
  applyTelegramPendingClarificationToPlan,
  buildTelegramActionClarificationQuestion,
  buildTelegramApprovalQuestion,
  buildTelegramConfirmationQuestion,
  buildTelegramConfirmationReplyMessages,
  buildTelegramGuidedContextRewrite,
  buildTelegramNoPendingConfirmationReply,
  buildTelegramPendingStateSummary,
  isTelegramConfirmationReply,
  isTelegramDeclineReply,
  requiresTelegramApproval,
  shouldAutoPublishTelegramPlan,
} from "./service";

const basePublishedSiteContent = {
  menus: {
    houseCategories: [],
    brewery: {
      id: "brewery",
      label: "Cervejaria Holy Water",
      subtitle: "Menu",
      introImage: "",
      introTitle: "",
      introDescription: "",
      items: [],
    },
  },
  notices: [],
  hoursOverrides: [],
  updatedAt: "2026-04-30T00:00:00.000Z",
};

const basePlan = {
  reply: "",
  replyFormat: "plain" as const,
  needsClarification: false,
  clarificationQuestion: null,
  publishRequested: false,
  discardRequested: false,
  previewRequested: false,
  memorySummary: "",
  actions: [],
};

describe("telegram-manager approvals", () => {
  it("detects approval and decline replies", () => {
    expect(isTelegramConfirmationReply("sim")).toBe(true);
    expect(isTelegramDeclineReply("cancelar")).toBe(true);
  });

  it("builds confirmation and approval prompts", () => {
    const plan = {
      ...basePlan,
      memorySummary: "Resumo",
      actions: [{ kind: "publish_draft", data: {} }],
    };

    expect(buildTelegramConfirmationQuestion(plan)).toContain("confirma");
    expect(buildTelegramApprovalQuestion(plan, "full")).toContain("Aprovação pendente");
  });

  it("builds reply messages and fallback replies", () => {
    const plan = {
      ...basePlan,
      memorySummary: "Resumo",
      actions: [{ kind: "menu_upsert", data: { title: "Lasanha", description: "Detalhe", categoryLabel: "Pratos" } }],
    };

    expect(buildTelegramConfirmationReplyMessages(plan, null)).toHaveLength(1);
    expect(buildTelegramNoPendingConfirmationReply()).toContain("nenhuma acao pendente");
  });

  it("handles clarification helpers", () => {
    const clarification = buildTelegramActionClarificationQuestion({
      plan: {
        ...basePlan,
        actions: [{ kind: "event_upsert", data: { title: "", eventDate: "" } }],
      },
      attachmentPublicUrl: null,
    });

    expect(clarification).toContain("evento");
    expect(buildTelegramGuidedContextRewrite({ kind: "event_edit", eventId: "1", eventTitle: "Jazz" }, "editar")).toContain("Jazz");
  });

  it("applies guided and pending clarification context", () => {
    const state = {
      published: basePublishedSiteContent,
      draft: null,
      hasDraft: false,
    };
    const plan = {
      ...basePlan,
      actions: [{ kind: "menu_upsert", data: { itemName: "Pão", description: "Novo", categoryId: "starters", categoryLabel: "Entradas" } }],
    };
    const guided = applyTelegramGuidedContextToPlan({
      plan,
      guidedContext: { kind: "menu_add", categoryId: "starters", categoryLabel: "Entradas" },
      currentState: state,
      attachmentPublicUrl: null,
      messageText: "foto",
    });
    expect(guided.actions).toHaveLength(1);

    const merged = applyTelegramPendingClarificationToPlan({
      plan: {
        ...basePlan,
        actions: [{ kind: "public_message", data: { channelCode: "whatsapp", content: "" } }],
      },
      pendingState: {
        version: 1,
        status: "active",
        reason: "clarification",
        createdAt: "2026-04-30T00:00:00.000Z",
        updatedAt: "2026-04-30T00:00:00.000Z",
        sourceMessage: "oi",
        sourceReply: "preciso de mais",
        memorySummary: null,
        plan: {
          ...basePlan,
          actions: [{ kind: "public_message", data: { channelCode: "whatsapp", content: "oi" } }],
        },
        attachment: null,
      },
      messageText: "Mensagem livre",
    });
    expect(merged.needsClarification).toBe(false);
    expect(buildTelegramPendingStateSummary({
      version: 1,
      status: "active",
      reason: "approval",
      createdAt: "2026-04-30T00:00:00.000Z",
      updatedAt: "2026-04-30T00:00:00.000Z",
      sourceMessage: "oi",
      sourceReply: "sim",
      memorySummary: null,
      plan,
      attachment: null,
    })).toContain("motivo=approval");
  });

  it("flags approval requirements", () => {
    expect(
      requiresTelegramApproval({
        ...basePlan,
        actions: [{ kind: "publish_draft", data: {} }],
      })
    ).toBe(true);
    expect(
      shouldAutoPublishTelegramPlan({
        ...basePlan,
        actions: [{ kind: "publish_draft", data: {} }],
      })
    ).toBe(true);
  });
});
