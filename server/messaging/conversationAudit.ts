import type { ConversationDialogState } from "./conversationState";
import type { HouseKey } from "./houseDirectory";
import type { PublicAssistantAction, PublicAssistantAnalysis, PublicAssistantIntent } from "./assistantBrain";
import type { PublicServiceSector } from "./serviceTaxonomy";
import { buildPublicConversationSummary } from "./publicResponseTools";
import type { ConversationAction, ConversationRoute, ConversationRouteDecision, ConversationRouteGuardStatus, ConversationRouteHandler } from "./conversationRouter";
import type { ConciergePlannerSource, ConciergeProgressAckKind } from "./conciergeAgent";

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
  routeV2: ConversationRoute | null;
  routeV2Action: ConversationAction | null;
  routeV2Confidence: number | null;
  routeV2Priority: ConversationRouteDecision["priority"] | null;
  routeV2Handler: ConversationRouteHandler | null;
  routeV2ActiveFlowPolicy: ConversationRouteDecision["activeFlowPolicy"] | null;
  routeV2GuardStatus: ConversationRouteGuardStatus | null;
  routeV2GuardReason: string | null;
  routeV2Reason: string | null;
  routeV2MatchedSignals: string[];
  routeV2BlockedRoutes: string[];
  routeV2Notes: string[];
  conciergeTurnId: string | null;
  conciergePipelineEnabled: boolean;
  conciergePlannerSource: ConciergePlannerSource | null;
  conciergePlannerTimedOut: boolean;
  conciergePlannerStaleDiscarded: boolean;
  conciergeProgressAckEmitted: boolean;
  conciergeProgressAckKind: ConciergeProgressAckKind | null;
  conciergeProgressAckText: string | null;
  conciergeShadowAudited: boolean;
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
  routeDecision?: ConversationRouteDecision | null;
  conciergeTurnId?: string | null;
  conciergePipelineEnabled?: boolean;
  conciergePlannerSource?: ConciergePlannerSource | null;
  conciergePlannerTimedOut?: boolean;
  conciergePlannerStaleDiscarded?: boolean;
  conciergeProgressAckEmitted?: boolean;
  conciergeProgressAckKind?: ConciergeProgressAckKind | null;
  conciergeProgressAckText?: string | null;
  conciergeShadowAudited?: boolean;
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
    routeV2: input.routeDecision?.route ?? null,
    routeV2Action: input.routeDecision?.action ?? null,
    routeV2Confidence: input.routeDecision?.confidence ?? null,
    routeV2Priority: input.routeDecision?.priority ?? null,
    routeV2Handler: input.routeDecision?.handler ?? null,
    routeV2ActiveFlowPolicy: input.routeDecision?.activeFlowPolicy ?? null,
    routeV2GuardStatus: input.routeDecision?.knowledgeGuard.status ?? null,
    routeV2GuardReason: input.routeDecision?.knowledgeGuard.reason ?? null,
    routeV2Reason: input.routeDecision?.reason ?? null,
    routeV2MatchedSignals: input.routeDecision?.trace.matchedSignals ?? [],
    routeV2BlockedRoutes: input.routeDecision?.trace.blockedRoutes ?? [],
    routeV2Notes: input.routeDecision?.trace.notes ?? [],
    conciergeTurnId: input.conciergeTurnId ?? null,
    conciergePipelineEnabled: input.conciergePipelineEnabled ?? false,
    conciergePlannerSource: input.conciergePlannerSource ?? null,
    conciergePlannerTimedOut: input.conciergePlannerTimedOut ?? false,
    conciergePlannerStaleDiscarded: input.conciergePlannerStaleDiscarded ?? false,
    conciergeProgressAckEmitted: input.conciergeProgressAckEmitted ?? false,
    conciergeProgressAckKind: input.conciergeProgressAckKind ?? null,
    conciergeProgressAckText: input.conciergeProgressAckText ?? null,
    conciergeShadowAudited: input.conciergeShadowAudited ?? false,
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
      routeV2: audit.routeV2,
      routeV2Action: audit.routeV2Action,
      routeV2Handler: audit.routeV2Handler,
      conciergeTurnId: audit.conciergeTurnId,
      conciergePlannerSource: audit.conciergePlannerSource,
      conciergePlannerTimedOut: audit.conciergePlannerTimedOut,
      conciergeProgressAckEmitted: audit.conciergeProgressAckEmitted,
      conciergeProgressAckKind: audit.conciergeProgressAckKind,
      conciergeShadowAudited: audit.conciergeShadowAudited,
    }));
  }
}
