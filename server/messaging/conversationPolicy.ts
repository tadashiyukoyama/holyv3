import type { PublicAssistantAnalysis } from "./assistantBrain";
import type { PublicAssistantAction } from "./assistantBrain";
import { extractConversationDialogState, hasPriorAssistantReply, shouldUseOpeningGreeting, type ConversationDialogState } from "./conversationState";
import type { HouseKey } from "./houseDirectory";

type ConversationMessageLike = {
  direction?: string;
  role?: string;
};

export type PublicConversationPolicy = {
  shouldUseGreeting: boolean;
  hasPriorAssistantReply: boolean;
  conversationState: ConversationDialogState | null;
  effectiveHouseKey: HouseKey | null;
  shouldClarifyHouse: boolean;
  confirmationRequired: boolean;
  route: "reservation" | "service" | "information" | "handoff" | "fallback";
};

export function requiresPublicConversationConfirmation(action?: PublicAssistantAction | null) {
  return action === "reservation_create" || action === "reservation_continue" || action === "reservation_cancel" || action === "handoff";
}

export function buildPublicConversationPolicy(params: {
  analysis: PublicAssistantAnalysis;
  conversationMetadata: Record<string, unknown> | null;
  recentMessages: ConversationMessageLike[];
  conversationHouseKey: HouseKey | null;
}) {
  const conversationState = extractConversationDialogState(params.conversationMetadata);
  const priorAssistantReply = hasPriorAssistantReply(params.recentMessages);
  const shouldUseGreeting = shouldUseOpeningGreeting({
    dialogState: conversationState,
    recentMessages: params.recentMessages,
  });

  const route =
    params.analysis.shouldHandoff || params.analysis.action === "handoff"
      ? "handoff"
      : params.analysis.intent === "reservation" || params.analysis.action === "reservation_create" || params.analysis.action === "reservation_continue"
        ? "reservation"
        : params.analysis.intent === "hours" || params.analysis.intent === "location" || params.analysis.intent === "menu" || params.analysis.intent === "events"
          ? "information"
          : params.analysis.serviceSector !== "general"
            ? "service"
            : "fallback";

  return {
    shouldUseGreeting,
    hasPriorAssistantReply: priorAssistantReply,
    conversationState,
    effectiveHouseKey: params.analysis.house.key ?? params.conversationHouseKey ?? null,
    shouldClarifyHouse: params.analysis.shouldClarify && params.analysis.clarificationType === "house",
    confirmationRequired: params.analysis.confirmationRequired || requiresPublicConversationConfirmation(params.analysis.action),
    route,
  } satisfies PublicConversationPolicy;
}

