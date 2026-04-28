import type { ConversationDialogState } from "./conversationState";
import type { HouseKey } from "./houseDirectory";
import type { PublicAssistantAction, PublicAssistantAnalysis, PublicAssistantIntent } from "./assistantBrain";
import type { PublicServiceSector } from "./serviceTaxonomy";
import { buildPublicConversationSummary } from "./publicResponseTools";

type PublicChannelCode = "whatsapp" | "instagram" | "site_chat";

export type ConversationDecisionAudit = {
  at: string;
  conversationId: string;
  contactId: string;
  channelCode: PublicChannelCode;
  route: "reservation" | "service" | "information" | "handoff" | "fallback";
  routeTag: string | null;
  houseKey: HouseKey | null;
  serviceSector: PublicServiceSector | null;
  intent: PublicAssistantIntent | null;
  action: PublicAssistantAction | null;
  analysisSource: "openai" | "deterministic";
  missingFields: string[];
  needsClarification: boolean;
  confirmationRequired: boolean;
  replySource: "openai" | "seed";
  fallbackTriggered: boolean;
  fallbackReason: string | null;
  responseSummary: string | null;
  executionSummary: string | null;
  shouldUseGreeting: boolean;
  hasPriorAssistantReply: boolean;
  replyPreview: string | null;
  state: ConversationDialogState | null;
};

export function buildConversationDecisionAudit(input: {
  conversationId: string;
  contactId: string;
  channelCode: PublicChannelCode;
  route: ConversationDecisionAudit["route"];
  routeTag?: string | null;
  houseKey: HouseKey | null;
  serviceSector: PublicServiceSector | null;
  intent: PublicAssistantIntent | null;
  action: PublicAssistantAction | null;
  analysis: Pick<PublicAssistantAnalysis, "analysisSource" | "reservation" | "missingFields" | "responseSummary" | "executionSummary" | "shouldClarify" | "clarificationQuestion" | "draftReply" | "confirmationRequired">;
  replySource: ConversationDecisionAudit["replySource"];
  shouldUseGreeting: boolean;
  hasPriorAssistantReply: boolean;
  reply: string | null;
  state: ConversationDialogState | null;
}) {
  const responseSummary =
    input.analysis.responseSummary?.trim() ||
    buildPublicConversationSummary({
      intent: input.intent,
      houseKey: input.houseKey,
    });
  const missingFields = input.analysis.missingFields?.length ? input.analysis.missingFields : input.analysis.reservation.missing ?? [];
  const executionSummary =
    input.analysis.executionSummary?.trim() ||
    (input.action === "handoff"
      ? "Encaminhamento para humano solicitado"
      : input.action === "clarify"
        ? "Clarificacao solicitada"
        : input.action === "reservation_create" || input.action === "reservation_continue"
          ? "Fluxo de reserva avancou"
          : input.reply
            ? "Resposta composta e enviada"
            : "Nenhuma resposta gerada");
  const analysisSource = input.analysis.analysisSource;
  const fallbackTriggered = analysisSource === "deterministic" || input.replySource === "seed";
  const fallbackReason =
    analysisSource === "deterministic" && input.replySource === "seed"
      ? "analysis_and_reply_fallback"
      : analysisSource === "deterministic"
        ? "analysis_fallback"
        : input.replySource === "seed"
          ? "reply_fallback"
          : null;

  return {
    at: new Date().toISOString(),
    conversationId: input.conversationId,
    contactId: input.contactId,
    channelCode: input.channelCode,
    route: input.route,
    routeTag: input.routeTag ?? null,
    houseKey: input.houseKey,
    serviceSector: input.serviceSector,
    intent: input.intent,
    action: input.action,
    analysisSource,
    missingFields,
    needsClarification: input.analysis.shouldClarify,
    confirmationRequired: input.analysis.confirmationRequired,
    replySource: input.replySource,
    fallbackTriggered,
    fallbackReason,
    responseSummary,
    executionSummary,
    shouldUseGreeting: input.shouldUseGreeting,
    hasPriorAssistantReply: input.hasPriorAssistantReply,
    replyPreview: input.reply?.trim().slice(0, 160) ?? null,
    state: input.state,
  } satisfies ConversationDecisionAudit;
}

export function logConversationDecision(audit: ConversationDecisionAudit) {
  console.info("conversation_decision", JSON.stringify(audit));
  if (audit.fallbackTriggered) {
    console.warn("conversation_decision_fallback", JSON.stringify({
      conversationId: audit.conversationId,
      contactId: audit.contactId,
      channelCode: audit.channelCode,
      analysisSource: audit.analysisSource,
      replySource: audit.replySource,
      fallbackReason: audit.fallbackReason,
      route: audit.route,
      routeTag: audit.routeTag,
    }));
  }
}
