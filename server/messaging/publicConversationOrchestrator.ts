import type { AssistantEventSummary } from "./assistantKnowledge";
import type { PublicAssistantAnalysis } from "./assistantBrain";
import type { ConversationRouteDecision } from "./conversationRouter";
import { buildPublicConversationPolicy } from "./conversationPolicy";
import type { HouseKey } from "./houseDirectory";
import { resolvePublicConversationReplySeed, type PublicReplyResolution } from "./publicReplyRouting";

export type PublicConversationPlan = {
  policy: ReturnType<typeof buildPublicConversationPolicy>;
  replyResolution: PublicReplyResolution;
};

export function buildPublicConversationPlan(input: {
  analysis: PublicAssistantAnalysis;
  message: string;
  conversationMetadata: Record<string, unknown> | null;
  recentMessages: { direction?: string; role?: string }[];
  conversationHouseKey: HouseKey | null;
  detectedHouseKey: HouseKey | null;
  resolvedHouseKey: HouseKey | null;
  houseKnowledge: string;
  events: AssistantEventSummary[];
  contactName: string;
  language?: "pt" | "en" | null;
  routeDecision?: ConversationRouteDecision | null;
}): PublicConversationPlan {
  const policy = buildPublicConversationPolicy({
    analysis: input.analysis,
    conversationMetadata: input.conversationMetadata,
    recentMessages: input.recentMessages,
    conversationHouseKey: input.conversationHouseKey,
  });

  const replyResolution = resolvePublicConversationReplySeed({
    analysis: input.analysis,
    message: input.message,
    detectedHouseKey: input.detectedHouseKey,
    resolvedHouseKey: input.resolvedHouseKey,
    houseKnowledge: input.houseKnowledge,
    conversationHouseKey: input.conversationHouseKey,
    events: input.events,
    contactName: input.contactName,
    language: input.language ?? null,
    routeDecision: input.routeDecision ?? null,
  });

  return {
    policy,
    replyResolution,
  };
}
