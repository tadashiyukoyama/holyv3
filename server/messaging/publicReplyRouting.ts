import type { PublicAssistantAnalysis } from "./assistantBrain";
import { isBreweryBeerQuestion, isLikelyUnconfirmedOperationalQuestion } from "./assistantBrain";
import { buildBreweryBeerReply, buildHouseSelectionPrompt, type AssistantEventSummary } from "./assistantKnowledge";
import { getHouseByKey, type HouseKey } from "./houseDirectory";
import { buildPremiumHelpFallbackReply, buildPremiumUnknownInfoFallbackReply } from "./fallbackReplies";
import type { ConversationRouteDecision } from "./conversationRouter";
import {
  buildPublicConversationSummary,
  buildPublicGeneralHelpReply,
  buildPublicEventsReply,
  buildPublicInformationReply,
  buildPublicLocationReply,
  buildPublicMenuReply,
  buildPublicHoursReply,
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
  routeDecision?: ConversationRouteDecision | null;
}): PublicReplyResolution {
  const infoHouseKey = input.resolvedHouseKey ?? input.conversationHouseKey ?? null;
  const language = input.language ?? "pt";
  const routeDecision = input.routeDecision ?? null;

  if (routeDecision?.route === "location_exact") {
    if (routeDecision.knowledgeGuard.status === "needs_clarification" || !infoHouseKey) {
      return {
        routeTag: "clarify",
        seedReply: language === "en"
          ? "Which house do you mean: Jundiai or Sao Caetano do Sul?"
          : buildHouseSelectionPrompt(),
        conversationSummary: language === "en" ? "Location pending house confirmation" : "Localizacao pendente de confirmacao",
      };
    }

    return {
      routeTag: "location",
      seedReply: buildPublicLocationReply(infoHouseKey, language),
      conversationSummary: buildPublicConversationSummary({
        intent: "location",
        houseKey: infoHouseKey,
        language,
      }),
    };
  }

  if (routeDecision?.route === "hours_regular") {
    if (routeDecision.knowledgeGuard.status === "needs_clarification" || !infoHouseKey) {
      return {
        routeTag: "clarify",
        seedReply: language === "en"
          ? "Which house do you mean: Jundiai or Sao Caetano do Sul?"
          : buildHouseSelectionPrompt(),
        conversationSummary: language === "en" ? "Hours pending house confirmation" : "Horario pendente de confirmacao",
      };
    }

    return {
      routeTag: "information",
      seedReply: buildPublicHoursReply(infoHouseKey, language),
      conversationSummary: buildPublicConversationSummary({
        intent: "hours",
        houseKey: infoHouseKey,
        language,
      }),
    };
  }

  if (routeDecision?.route === "menu") {
    return {
      routeTag: "information",
      seedReply: buildPublicMenuReply(infoHouseKey, language),
      conversationSummary: buildPublicConversationSummary({
        intent: "menu",
        houseKey: infoHouseKey,
        language,
      }),
    };
  }

  if (routeDecision?.route === "beer_products") {
    return {
      routeTag: "brewery",
      seedReply: buildBreweryBeerReply(),
    };
  }

  if (routeDecision?.route === "event_schedule") {
    return {
      routeTag: "information",
      seedReply: buildPublicEventsReply(input.events, infoHouseKey, language),
      conversationSummary: buildPublicConversationSummary({
        intent: "events",
        houseKey: infoHouseKey,
        language,
      }),
    };
  }

  if (
    routeDecision?.route === "hours_special_holiday" ||
    routeDecision?.route === "large_group_event" ||
    routeDecision?.route === "financial_issue" ||
    routeDecision?.route === "lost_found" ||
    routeDecision?.route === "pet_policy" ||
    routeDecision?.route === "accessibility" ||
    routeDecision?.route === "birthday_promo" ||
    routeDecision?.route === "unknown_operational"
  ) {
    return {
      routeTag: "manager-check",
      seedReply: buildPremiumUnknownInfoFallbackReply(input.contactName, language),
      conversationSummary: language === "en" ? "Information pending manager confirmation" : "Informacao pendente de confirmacao",
    };
  }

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
