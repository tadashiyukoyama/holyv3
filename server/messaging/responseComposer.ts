import { maybeGenerateAiReply } from "./replyGeneration";
import { isLikelyUnconfirmedOperationalQuestion } from "./assistantBrain";
import { isGreetingReply, stripGreetingPrefix } from "./conversationState";
import type { PublicReplyRouteTag } from "./publicReplyRouting";
import type { ReplyLanguage } from "./conversationHelpers";

export type PublicReplyComposerContext = {
  channelCode: "whatsapp" | "instagram" | "site_chat";
  contactName: string;
  message: string;
  seedReply: string;
  intent?: "reservation" | "faq" | "event" | "location" | "hours" | "chef" | "other";
  currentGreeting?: string | null;
  currentDateTime?: string | null;
  history: { role: string; content: string }[];
  settings: Record<string, string>;
  events: { title: string; eventDate: string; notes: string | null }[];
  preferences: { prefKey: string; prefValue: string }[];
  coupons: {
    code: string;
    description: string | null;
    couponType: string;
    discountPercent: number;
    minimumPartySize: number;
    appliesToBirthday: boolean;
    active: boolean;
  }[];
  houseKnowledge: string;
  currentHouseLabel?: string | null;
  bridgeContext?: string | null;
  missingFields?: string[] | null;
  responseSummary?: string | null;
  executionSummary?: string | null;
  actionResult?: {
    success: boolean;
    action?: string | null;
    conversationStatus?: "open" | "needs_human" | "resolved" | string | null;
    handoffRequested?: boolean | null;
    safeFallbackAction?: string | null;
  } | null;
  hasPriorAssistantReply: boolean;
  routeTag?: PublicReplyRouteTag | null;
  responseLanguage?: ReplyLanguage | null;
};

export type PublicReplyComposerResult = {
  reply: string | null;
  greeted: boolean;
  replySource: "openai" | "seed";
};

function hasEmoji(text: string) {
  return /[\uD83C-\uDBFF][\uDC00-\uDFFF]/.test(text);
}

function pickChannelEmoji(context: PublicReplyComposerContext) {
  const summary = `${context.responseSummary ?? ""} ${context.seedReply}`.toLowerCase();
  if (summary.includes("cardapio") || summary.includes("cerveja")) return "🍺";
  if (summary.includes("local") || summary.includes("endereco") || summary.includes("mapa")) return "📍";
  if (summary.includes("horario")) return "🕒";
  if (summary.includes("evento")) return "🎶";
  if (summary.includes("reserva")) return "📅";
  return "✨";
}

function decorateMetaChannelReply(context: PublicReplyComposerContext, reply: string) {
  if (context.channelCode !== "whatsapp" && context.channelCode !== "instagram") return reply;
  if (hasEmoji(reply)) return reply;
  return `${pickChannelEmoji(context)} ${reply}`;
}

function normalizePublicLinks(reply: string) {
  return reply.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/gi, "$2");
}

function stripTrailingUrlPunctuation(reply: string) {
  return reply.replace(/\bhttps?:\/\/[^\s<>"']+/gi, url => url.replace(/[.,!?;:]+$/g, ""));
}

function normalizePublicMenuLinks(reply: string) {
  return stripTrailingUrlPunctuation(normalizePublicLinks(reply))
    .replace(/https?:\/\/holywaterbeer\.com\/cardapio-(?:jundiai|scs)\b/gi, "https://holywaterbeer.com/cardapio-hw")
    .replace(/\/cardapio-(?:jundiai|scs)\b/gi, "/cardapio-hw");
}

function hasReservationProgressSignals(fields?: string[] | null) {
  if (!fields?.length) return false;
  return fields.some(field => ["name", "house", "phone", "partySize", "date", "time"].includes(field));
}

function hasReservationExecutionGap(context: PublicReplyComposerContext) {
  const executionSummary = (context.executionSummary ?? "").toLowerCase();
  if (
    executionSummary.includes("nenhuma acao mutavel executada") ||
    executionSummary.includes("clarificacao solicitada") ||
    executionSummary.includes("fluxo de reserva continuado")
  ) {
    return true;
  }

  const seedReply = context.seedReply.toLowerCase();
  return (
    seedReply.includes("posso confirmar a reserva") ||
    seedReply.includes("quase pronta") ||
    seedReply.includes("ainda preciso que voce confirme")
  );
}

function usesReservationSuccessLanguage(text: string) {
  return /\b(confirmad[ao]?|garantid[ao]?|finalizad[ao]?|registrad[ao]?|mesa\s+(?:confirmada|garantida)|finalizando)\b/i.test(text);
}

function isReservationConfirmationSeed(text: string) {
  const normalized = text.toLowerCase();
  return normalized.includes("posso confirmar a reserva") || normalized.includes("se estiver tudo certo, responda sim");
}

function preservesReservationConfirmationPrompt(seedReply: string, polished: string | null) {
  if (!polished) return false;
  if (!isReservationConfirmationSeed(seedReply)) return false;
  const normalized = polished.toLowerCase();
  return normalized.includes("posso confirmar a reserva") || normalized.includes("responda sim") || normalized.includes("sim, confirmar");
}

function shouldRejectAiReservationOverstatement(context: PublicReplyComposerContext, polished: string | null) {
  if (!polished) return false;
  const reservationContext =
    /\breserva/.test(`${context.message} ${context.seedReply} ${context.responseSummary ?? ""}`.toLowerCase()) ||
    hasReservationProgressSignals(context.missingFields ?? null);
  if (!reservationContext) return false;
  if (!hasReservationExecutionGap(context)) return false;

  return usesReservationSuccessLanguage(polished) && !usesReservationSuccessLanguage(context.seedReply);
}

function shouldPreserveReservationSeed(context: PublicReplyComposerContext, polished: string | null) {
  if (!polished) return false;
  if (isReservationConfirmationSeed(context.seedReply) && !preservesReservationConfirmationPrompt(context.seedReply, polished)) {
    return true;
  }

  const normalizedSeed = context.seedReply.toLowerCase();
  const normalizedPolished = polished.toLowerCase();
  const recoverySeed =
    normalizedSeed.includes("horario de funcionamento") ||
    normalizedSeed.includes("aceita reservas apenas") ||
    normalizedSeed.includes("continua a reserva dentro desse horario") ||
    normalizedSeed.includes("sigo com uma reserva dentro desses dias e horarios");

  if (!recoverySeed) return false;

  return !(
    normalizedPolished.includes("horario de funcionamento") ||
    normalizedPolished.includes("aceita reservas apenas") ||
    normalizedPolished.includes("dentro desse horario") ||
    normalizedPolished.includes("desses dias e horarios")
  );
}

function shouldBypassAiCompositionForActionResult(context: PublicReplyComposerContext) {
  const actionResult = context.actionResult;
  if (!actionResult) return false;
  if (!actionResult.success) return true;
  if (actionResult.safeFallbackAction === "deterministic_reply") return true;
  if (actionResult.handoffRequested || actionResult.conversationStatus === "needs_human") return true;
  return false;
}

export async function composePublicReply(context: PublicReplyComposerContext): Promise<PublicReplyComposerResult> {
  const safeSeedReply = normalizePublicMenuLinks(context.seedReply.trim()).replace(/\s+/g, " ").trim();
  const managerCheckReplyNeeded =
    context.routeTag === "manager-check" ||
    isLikelyUnconfirmedOperationalQuestion(context.message, context.houseKnowledge) ||
    shouldBypassAiCompositionForActionResult(context);
  if (managerCheckReplyNeeded) {
    if (!safeSeedReply) {
      return { reply: null, greeted: false, replySource: "seed" };
    }

    return {
      reply: safeSeedReply,
      greeted: isGreetingReply(safeSeedReply),
      replySource: "seed",
    };
  }

  const polished = await maybeGenerateAiReply({
    channelCode: context.channelCode,
    contactName: context.contactName,
    message: context.message,
    seedReply: context.seedReply.trim(),
    intent: context.intent,
    currentGreeting: context.hasPriorAssistantReply ? null : context.currentGreeting ?? null,
    currentDateTime: context.currentDateTime ?? null,
    history: context.history,
    settings: context.settings,
    events: context.events,
    preferences: context.preferences,
    coupons: context.coupons,
    houseKnowledge: context.houseKnowledge,
    currentHouseLabel: context.currentHouseLabel ?? null,
    bridgeContext: context.bridgeContext ?? null,
    missingFields: context.missingFields ?? null,
    responseSummary: context.responseSummary ?? null,
    executionSummary: context.executionSummary ?? null,
    preferredLanguage: context.responseLanguage ?? null,
  });

  const polishedReply = polished?.trim() ?? null;
  const effectiveReply =
    shouldRejectAiReservationOverstatement(context, polishedReply) || shouldPreserveReservationSeed(context, polishedReply)
      ? null
      : polishedReply;
  const baseReply = decorateMetaChannelReply(
    context,
    normalizePublicMenuLinks(effectiveReply || safeSeedReply).replace(/\s+/g, " ").trim()
  );
  if (!baseReply) {
    return { reply: null, greeted: false, replySource: "seed" };
  }

  const shouldStripGreeting = context.hasPriorAssistantReply || !context.currentGreeting?.trim();
  const greeted = isGreetingReply(baseReply);
  if (!shouldStripGreeting) {
    return { reply: baseReply, greeted, replySource: effectiveReply ? "openai" : "seed" };
  }

  const stripped = stripGreetingPrefix(baseReply);
  return {
    reply: stripped || baseReply,
    greeted,
    replySource: effectiveReply ? "openai" : "seed",
  };
}
