import type { PublicAssistantAnalysis } from "./assistantBrain";
import { isBreweryBeerQuestion, isLikelyUnconfirmedOperationalQuestion } from "./assistantBrain";
import { buildBreweryBeerReply, type AssistantEventSummary } from "./assistantKnowledge";
import { getHouseByKey, type HouseKey } from "./houseDirectory";
import { buildPremiumHelpFallbackReply, buildPremiumUnknownInfoFallbackReply } from "./fallbackReplies";
import {
  buildPublicConversationSummary,
  buildPublicGeneralHelpReply,
  buildPublicInformationReply,
  buildPublicLocationReply,
  isInformationIntent,
} from "./publicResponseTools";

export type PublicReplyRouteTag =
  | "information"
  | "brewery"
  | "clarify"
  | "location"
  | "analysis"
  | "fallback-house"
  | "fallback-general"
  | "manager-check";

export type PublicReplyResolution = {
  routeTag: PublicReplyRouteTag;
  seedReply: string;
  conversationSummary?: string | null;
};

export function resolvePublicConversationReplySeed(input: {
  analysis: PublicAssistantAnalysis;
  message: string;
  detectedHouseKey: HouseKey | null;
  resolvedHouseKey: HouseKey | null;
  houseKnowledge?: string;
  conversationHouseKey: HouseKey | null;
  events: AssistantEventSummary[];
  contactName: string;
  language?: "pt" | "en" | null;
}): PublicReplyResolution {
  const infoHouseKey = input.resolvedHouseKey ?? input.conversationHouseKey ?? null;
  const language = input.language ?? "pt";

  if (isInformationIntent(input.analysis.intent)) {
    const seedReply = buildPublicInformationReply({
      intent: input.analysis.intent,
      houseKey: infoHouseKey,
      events: input.events,
      language,
    }) || buildPublicGeneralHelpReply();
    return {
      routeTag: "information",
      seedReply,
      conversationSummary: buildPublicConversationSummary({
        intent: input.analysis.intent,
        houseKey: infoHouseKey,
        language,
      }),
    };
  }

  if (isBreweryBeerQuestion(input.message) || input.detectedHouseKey === "brewery") {
    return {
      routeTag: "brewery",
      seedReply: input.analysis.draftReply?.trim() || buildBreweryBeerReply(),
    };
  }

  if (input.analysis.action === "clarify" && input.analysis.clarificationQuestion) {
    return {
      routeTag: "clarify",
      seedReply: input.analysis.clarificationQuestion,
    };
  }

  if (
    (input.analysis.intent === "faq" || input.analysis.intent === "other") &&
    isLikelyUnconfirmedOperationalQuestion(input.message, input.houseKnowledge ?? "")
  ) {
    return {
      routeTag: "manager-check",
      seedReply: buildPremiumUnknownInfoFallbackReply(input.contactName, language),
      conversationSummary: language === "en" ? "Information pending manager confirmation" : "Informacao pendente de confirmacao",
    };
  }

  if (input.detectedHouseKey && input.analysis.intent === "other") {
    return {
      routeTag: "location",
      seedReply: input.analysis.draftReply?.trim() || buildPublicLocationReply(input.detectedHouseKey, language),
    };
  }

  if (input.analysis.draftReply) {
    return {
      routeTag: "analysis",
      seedReply: input.analysis.draftReply.trim(),
    };
  }

  if (infoHouseKey) {
    const houseFallbackLabel = getHouseByKey(infoHouseKey)?.label ?? null;
    return {
      routeTag: "fallback-house",
      seedReply: input.analysis.draftReply?.trim() || buildPremiumHelpFallbackReply(input.contactName, houseFallbackLabel ?? null, language),
    };
  }

  return {
    routeTag: "fallback-general",
    seedReply: input.analysis.draftReply?.trim() || buildPublicGeneralHelpReply(language),
  };
}
