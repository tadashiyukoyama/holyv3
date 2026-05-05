import { isBreweryBeerQuestion, isLikelyUnconfirmedOperationalQuestion, type PublicAssistantAnalysis, type ReservationDraftSnapshot } from "./assistantBrain";
import { isCareerApplicationLeadMessage } from "./careerConversation";
import type { AssistantEventSummary } from "./assistantKnowledge";
import { extractConversationDialogState, type ConversationDialogState } from "./conversationState";
import { detectHouseFromMessage, getHouseByKey, type HouseKey } from "./houseDirectory";
import { detectServiceSectorFromMessage, isExplicitHumanHandoffRequest, type PublicServiceSector } from "./serviceTaxonomy";

export type ConversationRoute =
  | "human_handoff"
  | "financial_issue"
  | "lost_found"
  | "reservation"
  | "reservation_cancel"
  | "career"
  | "large_group_event"
  | "location_exact"
  | "hours_regular"
  | "hours_special_holiday"
  | "menu"
  | "beer_products"
  | "pet_policy"
  | "accessibility"
  | "birthday_promo"
  | "event_schedule"
  | "unknown_operational"
  | "general_help";

export type ConversationAction =
  | "reply"
  | "ask_clarification"
  | "continue_flow"
  | "start_flow"
  | "pause_flow"
  | "pause_and_open_service_case"
  | "handoff"
  | "manager_check"
  | "fallback";

export type ConversationRouteHandler = "reservationConversation" | "careerConversation" | "serviceSectorConversation" | "publicReplyRouting";

export type ConversationRouteGuardStatus = "trusted" | "needs_clarification" | "manager_check" | "unknown";

export type ConversationRouteDecision = {
  route: ConversationRoute;
  handler: ConversationRouteHandler;
  action: ConversationAction;
  confidence: number;
  reason: string;
  priority: "critical" | "high" | "normal" | "low";
  activeFlowPolicy: "not_applicable" | "stay_in_flow" | "answer_and_resume" | "soft_pause" | "pause_for_service" | "handoff";
  requiredSlots: string[];
  knowledgeGuard: {
    status: ConversationRouteGuardStatus;
    reason: string | null;
  };
  trace: {
    matchedSignals: string[];
    blockedRoutes: string[];
    notes: string[];
  };
};

type ReservationFlowSnapshot = Pick<
  ReservationDraftSnapshot,
  "active" | "pausedAt" | "confirmationPending" | "pendingChange" | "step" | "houseKey"
> & {
  reservationId?: string | null;
};

type CareerFlowSnapshot = {
  active?: boolean;
  pausedAt?: string | null;
  step?: string | null;
};

export type ConversationTurnFrame = {
  conversationId: string;
  contactId: string;
  channelCode: "whatsapp" | "instagram" | "site_chat";
  message: string;
  analysis: PublicAssistantAnalysis;
  conversationMetadata: Record<string, unknown> | null;
  recentMessages: { direction?: string; role?: string }[];
  conversationHouseKey: HouseKey | null;
  detectedHouseKey: HouseKey | null;
  resolvedHouseKey: HouseKey | null;
  houseKnowledge: string;
  events: AssistantEventSummary[];
  contactName: string;
  language?: "pt" | "en" | null;
  reservationDraft: ReservationFlowSnapshot | null;
  careerDraft: CareerFlowSnapshot | null;
  conversationState: ConversationDialogState | null;
};

type RouteCandidate = {
  route: ConversationRoute;
  action: ConversationAction;
  priority: ConversationRouteDecision["priority"];
  confidence: number;
  reason: string;
  matchedSignals: string[];
  requiredSlots: string[];
  knowledgeGuard: ConversationRouteDecision["knowledgeGuard"];
  activeFlowPolicy: ConversationRouteDecision["activeFlowPolicy"];
  handler: ConversationRouteHandler;
};

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\uFFFD/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function hasAnyPattern(value: string, patterns: RegExp[]) {
  return patterns.some(pattern => pattern.test(value));
}

function buildSignalsList(signals: string[], ...candidates: Array<string | false | null | undefined>) {
  for (const candidate of candidates) {
    if (typeof candidate !== "string" || !candidate.trim()) continue;
    signals.push(candidate);
  }
  return signals;
}

function resolveHouse(frame: ConversationTurnFrame) {
  const candidateKey = frame.resolvedHouseKey ?? frame.detectedHouseKey ?? frame.conversationHouseKey ?? frame.analysis.house.key ?? null;
  return candidateKey ? getHouseByKey(candidateKey) : null;
}

function isGreetingMessage(message: string) {
  const normalized = normalizeText(message);
  return /^(oi|ola|olá|bom dia|boa tarde|boa noite|hello|hi|good morning|good afternoon|good evening)\b/.test(normalized);
}

function detectHolidaySignals(message: string) {
  const normalized = normalizeText(message);
  return /(\bferiado\b|\bferiados\b|\bproximo feriado\b|\bpr[oó]ximo feriado\b|\bvai abrir no feriado\b|\babre no feriado\b|\bfechado no feriado\b)/.test(
    normalized
  );
}

function detectHoursSignals(message: string) {
  const normalized = normalizeText(message);
  return /(\bhorario\b|\bhorarios\b|\bfuncionamento\b|\babre\b|\bfecha\b|\bque horas\b|\bat[eé] que horas\b|\bhor[aá]rio de hoje\b)/.test(
    normalized
  );
}

function detectLocationSignals(message: string) {
  const normalized = normalizeText(message);
  return /(\bonde fica\b|\bendereco\b|\blocalizacao\b|\bmapa\b|\bcomo chegar\b|\bfica exatamente\b|\bonde est[aá]\b|\bficar\b)/.test(
    normalized
  );
}

function detectMenuSignals(message: string) {
  const normalized = normalizeText(message);
  return /(\bcardapio\b|\bmenu\b|\bpratos?\b|\bbebidas?\b|\bcomidas?\b|\bdrinks?\b)/.test(normalized);
}

function detectPetSignals(message: string) {
  const normalized = normalizeText(message);
  return /(\bpet\b|\bcachorro\b|\bgato\b|\banimal\b|\bpet friendly\b)/.test(normalized);
}

function detectAccessibilitySignals(message: string) {
  const normalized = normalizeText(message);
  return /(\bcadeirante\b|\bacessibilid|\bacessivel\b|\bacess[ií]vel\b)/.test(normalized);
}

function detectBirthdaySignals(message: string) {
  const normalized = normalizeText(message);
  return /(\baniversariante\b|\baniversario\b|\banivers[aá]rio\b|\bbenef[ií]cio\b|\bpromo[cç][aã]o\b)/.test(normalized);
}

function detectLostFoundSignals(message: string) {
  const normalized = normalizeText(message);
  return /(\bperdi\b|\besqueci\b|\bdeixei\b|\bcarteira\b|\bbolsa\b|\bcelular\b|\bchave\b|\bdocumento\b|\bcart[aã]o\b)/.test(normalized);
}

function detectLargeGroupSignals(message: string) {
  const normalized = normalizeText(message);
  return /(\b100 pessoas\b|\bcem pessoas\b|\bmais de \d+\b|\bgrupo grande\b|\bevento grande\b|\bcapacidade\b|\bconfraterniza[cç][aã]o\b|\bcorporativo\b|\bfesta fechada\b)/.test(
    normalized
  );
}

function detectEventScheduleSignals(message: string) {
  const normalized = normalizeText(message);
  return /(\bjogo\b|\btransmiss[aã]o\b|\bpassar o jogo\b|\bpassar jogo\b|\bcopa\b|\bagenda\b|\bevento hoje\b|\bshow\b)/.test(normalized);
}

function detectFinancialSignals(message: string, serviceSector: PublicServiceSector) {
  const normalized = normalizeText(message);
  return (
    serviceSector === "financial" ||
    serviceSector === "purchases" ||
    serviceSector === "commercial" ||
    /(\bfui cobrado duas vezes\b|\bcobranc[aã] duplicada\b|\bestorno\b|\bpagamento\b|\bboleto\b|\bnota fiscal\b|\bfinanceiro\b|\bcomercial\b|\bcompras\b)/.test(
      normalized
    )
  );
}

function detectCareerSignals(message: string) {
  return isCareerApplicationLeadMessage(message);
}

function detectReservationSignals(frame: ConversationTurnFrame, normalized: string) {
  const reservationTextSignal = /(\breserva\b|\breservar\b|\bmesa\b|\bagendar\b|\bagendamento\b|\bbooking\b|\bcontinuar\b|\bretomar\b|\bconfirma\b|\bsim\b|\bconfirmo\b)/.test(
    normalized
  );
  return (
    frame.analysis.intent === "reservation" ||
    frame.analysis.action === "reservation_create" ||
    frame.analysis.action === "reservation_continue" ||
    frame.analysis.action === "reservation_cancel" ||
    frame.analysis.reservationChange.action === "update_reservation_draft" ||
    Boolean(frame.analysis.reservationChange.pendingChange) ||
    (Boolean(frame.reservationDraft?.active) && reservationTextSignal)
  );
}

function buildRouteCandidate(input: {
  route: ConversationRoute;
  action: ConversationAction;
  priority: ConversationRouteDecision["priority"];
  confidence: number;
  reason: string;
  matchedSignals: string[];
  requiredSlots?: string[];
  knowledgeGuard: ConversationRouteDecision["knowledgeGuard"];
  activeFlowPolicy: ConversationRouteDecision["activeFlowPolicy"];
  handler: ConversationRouteHandler;
}): RouteCandidate {
  return {
    ...input,
    requiredSlots: input.requiredSlots ?? [],
  };
}

function buildDecisionFromCandidate(candidate: RouteCandidate): ConversationRouteDecision {
  return {
    route: candidate.route,
    handler: candidate.handler,
    action: candidate.action,
    confidence: candidate.confidence,
    reason: candidate.reason,
    priority: candidate.priority,
    activeFlowPolicy: candidate.activeFlowPolicy,
    requiredSlots: candidate.requiredSlots,
    knowledgeGuard: candidate.knowledgeGuard,
    trace: {
      matchedSignals: candidate.matchedSignals,
      blockedRoutes: [],
      notes: [candidate.reason],
    },
  };
}

export function buildConversationTurnFrame(input: {
  conversationId: string;
  contactId: string;
  channelCode: ConversationTurnFrame["channelCode"];
  message: string;
  analysis: PublicAssistantAnalysis;
  conversationMetadata: Record<string, unknown> | null;
  recentMessages: { direction?: string; role?: string }[];
  conversationHouseKey: HouseKey | null;
  detectedHouseKey: HouseKey | null;
  resolvedHouseKey: HouseKey | null;
  houseKnowledge: string;
  events: AssistantEventSummary[];
  contactName: string;
  language?: "pt" | "en" | null;
  reservationDraft: ReservationFlowSnapshot | null;
  careerDraft: CareerFlowSnapshot | null;
}) {
  return {
    ...input,
    conversationState: extractConversationDialogState(input.conversationMetadata),
  } satisfies ConversationTurnFrame;
}

export function evaluateKnowledgeGuard(frame: ConversationTurnFrame, route: ConversationRoute): ConversationRouteDecision["knowledgeGuard"] {
  const house = resolveHouse(frame);
  switch (route) {
    case "location_exact":
      if (house?.address) {
        return { status: "trusted", reason: "House address available" };
      }
      if (house) {
        return { status: "manager_check", reason: "House known without confirmed public address" };
      }
      return { status: "needs_clarification", reason: "House not identified" };
    case "hours_regular":
      if (house?.hoursLabel) {
        return { status: "trusted", reason: "House hours available" };
      }
      return { status: "needs_clarification", reason: "House not identified" };
    case "hours_special_holiday":
      return { status: "manager_check", reason: "Holiday hours need explicit confirmation" };
    case "menu":
    case "beer_products":
    case "career":
    case "reservation":
    case "reservation_cancel":
    case "human_handoff":
    case "general_help":
      return { status: "trusted", reason: "Supported route" };
    case "event_schedule":
      return frame.events.length ? { status: "trusted", reason: "Events list available" } : { status: "manager_check", reason: "No confirmed event agenda" };
    case "large_group_event":
      return { status: "needs_clarification", reason: "Need event size, unit or date" };
    case "financial_issue":
      return { status: "manager_check", reason: "Financial issues require operational confirmation" };
    case "lost_found":
      return { status: "manager_check", reason: "Lost-and-found should be confirmed by staff" };
    case "pet_policy":
    case "accessibility":
    case "birthday_promo":
      return { status: "manager_check", reason: "Policy not explicitly confirmed in current knowledge block" };
    case "unknown_operational":
      return { status: "manager_check", reason: "Operational question without confirmed knowledge" };
    default:
      return { status: "unknown", reason: "No guard rule matched" };
  }
}

function chooseHandler(route: ConversationRoute, frame: ConversationTurnFrame): ConversationRouteHandler {
  if (route === "reservation" || route === "reservation_cancel") return "reservationConversation";
  if (route === "human_handoff") {
    return frame.reservationDraft?.active ? "reservationConversation" : "serviceSectorConversation";
  }
  if (route === "career") return "careerConversation";
  if (route === "financial_issue") return "serviceSectorConversation";
  if (route === "location_exact" || route === "hours_regular" || route === "menu" || route === "event_schedule" || route === "beer_products") {
    return frame.reservationDraft?.active ? "reservationConversation" : "publicReplyRouting";
  }
  return "publicReplyRouting";
}

function chooseActiveFlowPolicy(route: ConversationRoute, frame: ConversationTurnFrame, handler: ConversationRouteHandler): ConversationRouteDecision["activeFlowPolicy"] {
  if (frame.reservationDraft?.active) {
    if (route === "human_handoff") return "handoff";
    if (route === "reservation_cancel") return frame.reservationDraft.reservationId ? "handoff" : "soft_pause";
    if (route === "reservation") return "stay_in_flow";
    if (
      route === "location_exact" ||
      route === "hours_regular" ||
      route === "menu" ||
      route === "beer_products" ||
      route === "event_schedule" ||
      route === "general_help"
    ) {
      return "answer_and_resume";
    }
    if (route === "career" || route === "financial_issue" || route === "lost_found") {
      return "pause_for_service";
    }
    if (
      route === "large_group_event" ||
      route === "hours_special_holiday" ||
      route === "pet_policy" ||
      route === "accessibility" ||
      route === "birthday_promo" ||
      route === "unknown_operational"
    ) {
      return "soft_pause";
    }
    if (handler === "serviceSectorConversation") {
      return "pause_for_service";
    }
    return "soft_pause";
  }
  if (route === "human_handoff") return "handoff";
  if (route === "financial_issue") return "pause_for_service";
  if (route === "career") return "pause_for_service";
  if (route === "lost_found") return "pause_for_service";
  if (route === "large_group_event") return "soft_pause";
  if (route === "hours_special_holiday") return "soft_pause";
  if (route === "pet_policy" || route === "accessibility" || route === "birthday_promo" || route === "unknown_operational") {
    return "soft_pause";
  }
  return "not_applicable";
}

function buildRouteDecision(input: {
  route: ConversationRoute;
  action: ConversationAction;
  confidence: number;
  reason: string;
  priority: ConversationRouteDecision["priority"];
  matchedSignals: string[];
  requiredSlots?: string[];
  frame: ConversationTurnFrame;
}) {
  const handler = chooseHandler(input.route, input.frame);
  return buildDecisionFromCandidate(
    buildRouteCandidate({
      route: input.route,
      action: input.action,
      priority: input.priority,
      confidence: input.confidence,
      reason: input.reason,
      matchedSignals: input.matchedSignals,
      requiredSlots: input.requiredSlots,
      knowledgeGuard: evaluateKnowledgeGuard(input.frame, input.route),
      activeFlowPolicy: chooseActiveFlowPolicy(input.route, input.frame, handler),
      handler,
    })
  );
}

export function decideConversationRoute(frame: ConversationTurnFrame): ConversationRouteDecision {
  const normalized = normalizeText(frame.message);
  const analysisSector = detectServiceSectorFromMessage(frame.message, frame.analysis.intent ?? null);
  const house = resolveHouse(frame);
  const detectedHouse = frame.detectedHouseKey ?? detectHouseFromMessage(frame.message, frame.conversationMetadata, undefined)?.key ?? null;
  const hasActiveReservation = Boolean(frame.reservationDraft?.active);
  const signals: string[] = [];
  const blockedRoutes: string[] = [];

  const explicitHumanHandoff =
    isExplicitHumanHandoffRequest(frame.message) ||
    frame.analysis.shouldHandoff ||
    frame.analysis.intent === "human_handoff" ||
    frame.analysis.action === "handoff" ||
    frame.analysis.serviceSector === "human";
  if (explicitHumanHandoff) {
    buildSignalsList(signals, "explicit_handoff");
    if (hasActiveReservation) blockedRoutes.push("reservation");
    return {
      ...buildRouteDecision({
        route: "human_handoff",
        action: "handoff",
        priority: "critical",
        confidence: 0.99,
        reason: "Explicit human handoff request",
        matchedSignals: signals,
        requiredSlots: [],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: ["human handoff takes priority over other routes"],
      },
    };
  }

  const reservationRequested = detectReservationSignals(frame, normalized);
  if (reservationRequested) {
    buildSignalsList(signals, "reservation_signal");
    if (hasActiveReservation) blockedRoutes.push("career", "service", "public_reply");
    return {
      ...buildRouteDecision({
        route: frame.reservationDraft?.confirmationPending ? "reservation" : "reservation",
        action: hasActiveReservation ? "continue_flow" : "start_flow",
        priority: "high",
        confidence: 0.97,
        reason: hasActiveReservation ? "Reservation flow already active" : "Reservation request detected",
        matchedSignals: signals,
        requiredSlots: hasActiveReservation ? ["date", "time", "partySize"] : ["house", "date", "time", "partySize", "name"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: [hasActiveReservation ? "active reservation preserved" : "fresh reservation intake"],
      },
    };
  }

  if (isCareerApplicationLeadMessage(frame.message) || /(\bvaga\b|\bvagas\b|\bemprego\b|\btrabalhar\b|\bcarreira\b|\bcurriculo\b|\bcurriculum\b|\brecrutamento\b|\bselecao\b)/.test(normalized)) {
    buildSignalsList(signals, "career");
    if (hasActiveReservation) blockedRoutes.push("reservation");
    return {
      ...buildRouteDecision({
        route: "career",
        action: "start_flow",
        priority: "normal",
        confidence: 0.94,
        reason: "Career or vacancy request detected",
        matchedSignals: signals,
        requiredSlots: ["name", "phone", "vacancy", "age"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: [hasActiveReservation ? "reservation paused in favor of career flow" : "career flow selected"],
      },
    };
  }

  if (detectFinancialSignals(frame.message, analysisSector)) {
    buildSignalsList(signals, "financial");
    if (hasActiveReservation) blockedRoutes.push("reservation");
    return {
      ...buildRouteDecision({
        route: "financial_issue",
        action: "pause_and_open_service_case",
        priority: "critical",
        confidence: 0.93,
        reason: "Financial or billing issue detected",
        matchedSignals: signals,
        requiredSlots: ["financialIssue"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: [hasActiveReservation ? "reservation paused for financial handling" : "financial issue routed to service handling"],
      },
    };
  }

  if (detectLostFoundSignals(frame.message)) {
    buildSignalsList(signals, "lost_found");
    if (hasActiveReservation) blockedRoutes.push("reservation");
    return {
      ...buildRouteDecision({
        route: "lost_found",
        action: "pause_and_open_service_case",
        priority: "high",
        confidence: 0.9,
        reason: "Lost-and-found request detected",
        matchedSignals: signals,
        requiredSlots: ["lostItem"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: [hasActiveReservation ? "reservation softly paused for lost-and-found" : "lost-and-found routed conservatively"],
      },
    };
  }

  if (frame.analysis.intent === "location" || detectLocationSignals(frame.message)) {
    buildSignalsList(signals, "location");
    const route = "location_exact";
    const action = house?.address ? "reply" : "ask_clarification";
    if (hasActiveReservation) blockedRoutes.push("career", "service", "public_reply");
    return {
      ...buildRouteDecision({
        route,
        action,
        priority: "normal",
        confidence: house?.address ? 0.93 : 0.78,
        reason: house?.address ? "Location request with confirmed house address" : "Location request needs house clarification",
        matchedSignals: signals,
        requiredSlots: ["house"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: [house?.address ? "address is available" : "house clarification needed"],
      },
    };
  }

  if (detectHolidaySignals(frame.message)) {
    buildSignalsList(signals, "hours", "holiday");
    if (hasActiveReservation) blockedRoutes.push("career", "service", "public_reply");
    return {
      ...buildRouteDecision({
        route: "hours_special_holiday",
        action: "manager_check",
        priority: "high",
        confidence: 0.7,
        reason: "Holiday hours request",
        matchedSignals: signals,
        requiredSlots: ["house"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: ["holiday hours are not trusted without explicit source"],
      },
    };
  }

  if (frame.analysis.intent === "hours" || detectHoursSignals(frame.message)) {
    buildSignalsList(signals, "hours");
    const route = detectHolidaySignals(frame.message) ? "hours_special_holiday" : "hours_regular";
    const action = route === "hours_special_holiday" ? "manager_check" : house?.hoursLabel ? "reply" : "ask_clarification";
    if (hasActiveReservation) blockedRoutes.push("career", "service", "public_reply");
    return {
      ...buildRouteDecision({
        route,
        action,
        priority: route === "hours_special_holiday" ? "high" : "normal",
        confidence: route === "hours_special_holiday" ? 0.7 : house?.hoursLabel ? 0.92 : 0.76,
        reason: route === "hours_special_holiday" ? "Holiday hours request" : house?.hoursLabel ? "Regular hours request with confirmed house" : "Hours request needs house clarification",
        matchedSignals: signals,
        requiredSlots: ["house"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: [route === "hours_special_holiday" ? "holiday hours are not trusted without explicit source" : house?.hoursLabel ? "hours available" : "house clarification needed"],
      },
    };
  }

  if (frame.analysis.intent === "menu" || detectMenuSignals(frame.message)) {
    buildSignalsList(signals, "menu");
    if (hasActiveReservation) blockedRoutes.push("career", "service", "public_reply");
    return {
      ...buildRouteDecision({
        route: "menu",
        action: "reply",
        priority: "normal",
        confidence: 0.95,
        reason: "Menu request detected",
        matchedSignals: signals,
        requiredSlots: ["house"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: ["menu route selected"],
      },
    };
  }

  if (isBreweryBeerQuestion(frame.message) || /(\bcerveja\b|\bcervejas\b|\brotulo\b|\br[eé]gulas?\b|\bfabrica\b)/.test(normalized)) {
    buildSignalsList(signals, "beer");
    if (hasActiveReservation) blockedRoutes.push("career", "service", "public_reply");
    return {
      ...buildRouteDecision({
        route: "beer_products",
        action: "reply",
        priority: "normal",
        confidence: 0.94,
        reason: "Brewery or beer product question detected",
        matchedSignals: signals,
        requiredSlots: ["house"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: ["brewery beer route selected"],
      },
    };
  }

  if (detectLargeGroupSignals(frame.message)) {
    buildSignalsList(signals, "large_group");
    if (hasActiveReservation) blockedRoutes.push("career", "service", "public_reply");
    return {
      ...buildRouteDecision({
        route: "large_group_event",
        action: "pause_and_open_service_case",
        priority: "high",
        confidence: 0.9,
        reason: "Large group or capacity question detected",
        matchedSignals: signals,
        requiredSlots: ["eventSize", "eventType", "house"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: ["capacity should not be answered confidently without confirmation"],
      },
    };
  }

  if (detectEventScheduleSignals(frame.message) || frame.analysis.intent === "events") {
    buildSignalsList(signals, "event_schedule");
    if (hasActiveReservation) blockedRoutes.push("career", "service", "public_reply");
    return {
      ...buildRouteDecision({
        route: "event_schedule",
        action: "reply",
        priority: "normal",
        confidence: frame.events.length ? 0.9 : 0.7,
        reason: "Event agenda or schedule request detected",
        matchedSignals: signals,
        requiredSlots: ["house"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: [frame.events.length ? "events available" : "no explicit event agenda found"],
      },
    };
  }

  if (detectPetSignals(frame.message)) {
    buildSignalsList(signals, "pet_policy");
    if (hasActiveReservation) blockedRoutes.push("career", "service", "public_reply");
    return {
      ...buildRouteDecision({
        route: "pet_policy",
        action: "manager_check",
        priority: "normal",
        confidence: 0.72,
        reason: "Pet policy question detected",
        matchedSignals: signals,
        requiredSlots: ["house"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: ["pet policy should not be invented"],
      },
    };
  }

  if (detectAccessibilitySignals(frame.message)) {
    buildSignalsList(signals, "accessibility");
    if (hasActiveReservation) blockedRoutes.push("career", "service", "public_reply");
    return {
      ...buildRouteDecision({
        route: "accessibility",
        action: "manager_check",
        priority: "normal",
        confidence: 0.72,
        reason: "Accessibility question detected",
        matchedSignals: signals,
        requiredSlots: ["house"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: ["accessibility should not be invented"],
      },
    };
  }

  if (detectBirthdaySignals(frame.message)) {
    buildSignalsList(signals, "birthday_promo");
    if (hasActiveReservation) blockedRoutes.push("career", "service", "public_reply");
    return {
      ...buildRouteDecision({
        route: "birthday_promo",
        action: "manager_check",
        priority: "normal",
        confidence: 0.72,
        reason: "Birthday promotion question detected",
        matchedSignals: signals,
        requiredSlots: ["house"],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: ["birthday promo should be confirmed before promising benefits"],
      },
    };
  }

  if (isLikelyUnconfirmedOperationalQuestion(frame.message, frame.houseKnowledge) || (frame.analysis.intent === "faq" || frame.analysis.intent === "other") && /(\bfuncionamento\b|\babre\b|\bfecha\b|\bcapacidade\b|\btransmiss[aã]o\b|\bferiado\b|\bpet\b|\bcadeirante\b|\banivers[aá]rio\b)/.test(normalized)) {
    buildSignalsList(signals, "unknown_operational");
    if (hasActiveReservation) blockedRoutes.push("career", "service", "public_reply");
    return {
      ...buildRouteDecision({
        route: "unknown_operational",
        action: "manager_check",
        priority: "normal",
        confidence: 0.68,
        reason: "Operational question without confirmed knowledge",
        matchedSignals: signals,
        requiredSlots: [],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: ["question should not be answered confidently without source"],
      },
    };
  }

  if (isGreetingMessage(frame.message)) {
    buildSignalsList(signals, "greeting");
    if (hasActiveReservation) blockedRoutes.push("career", "service", "public_reply");
    return {
      ...buildRouteDecision({
        route: "general_help",
        action: "reply",
        priority: "low",
        confidence: 0.6,
        reason: "Greeting or open conversation message",
        matchedSignals: signals,
        requiredSlots: [],
        frame,
      }),
      trace: {
        matchedSignals: signals,
        blockedRoutes,
        notes: ["general help route selected"],
      },
    };
  }

  buildSignalsList(signals, "default_general_help");
  return {
    ...buildRouteDecision({
      route: "general_help",
      action: "reply",
      priority: "low",
      confidence: 0.55,
      reason: "No stronger operational route matched",
      matchedSignals: signals,
      requiredSlots: [],
      frame,
    }),
    trace: {
      matchedSignals: signals,
      blockedRoutes,
      notes: ["compatibility fallback route"],
    },
  };
}
