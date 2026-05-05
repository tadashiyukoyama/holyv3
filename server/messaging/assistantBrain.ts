import { z } from "zod";
import { buildCentralHouseIntro, buildHouseListReply, detectHouseFromMessage, getHouseByKey, type HouseKey } from "./houseDirectory";
import { buildBreweryBeerReply, buildHouseSelectionPrompt, buildPublicAssistantKnowledgeBlock, type AssistantEventSummary } from "./assistantKnowledge";
import { buildPublicInformationReply } from "./publicResponseTools";
import { getOpenAIConfig } from "../modules/settings/openaiRuntime";
import type { ReplyLanguage } from "./conversationHelpers";
import {
  buildPremiumClarificationFallbackReply,
  buildPremiumComplaintFallbackReply,
  buildPremiumHandoffFallbackReply,
  buildPremiumHelpFallbackReply,
  buildPremiumServiceFallbackReply,
  buildPremiumSuggestionFallbackReply,
} from "./fallbackReplies";
import { buildChannelVoiceGuidance, buildCurrentDateTimeLine, buildRecentConversationSummary, buildSharedPlannerContractGuidance, isShortConfirmationReply } from "./chatContract";
import { requiresPublicConversationConfirmation } from "./conversationPolicy";
import {
  detectServiceSectorFromMessage,
  isExplicitHumanHandoffRequest,
  isServiceSectorUrgent,
  serviceSectorRequiresHuman,
  serviceSectorRequiresCompany,
  type PublicServiceSector,
} from "./serviceTaxonomy";
import { extractReservationPhoneDigits, normalizePhone } from "./conversationHelpers";
import {
  normalizeReservationDateValue,
  normalizeReservationPartySizeValue,
  normalizeReservationTimeValue,
} from "./reservationNormalization";

export type PublicAssistantIntent =
  | "reservation"
  | "hours"
  | "location"
  | "menu"
  | "events"
  | "human_handoff"
  | "faq"
  | "other";

export type PublicAssistantAction = "reply" | "clarify" | "handoff" | "reservation_create" | "reservation_continue" | "reservation_cancel";

export type CustomerCaptureNeeds = {
  needsName: boolean;
  needsPhone: boolean;
  needsCompany: boolean;
  shouldConfirmPhone: boolean;
};

export type ReservationChangeField = "date" | "time" | "partySize" | "name" | "phone";

export type ReservationDraftPendingChange = {
  field: ReservationChangeField;
  requestedAt: string;
  reason: "user_requested_change";
};

export type ReservationChangeDecision = {
  action: "none" | "update_reservation_draft";
  targetFields: ReservationChangeField[];
  values: {
    date: string | null;
    time: string | null;
    partySize: number | null;
    name: string | null;
    phone: string | null;
  };
  pendingChange: ReservationDraftPendingChange | null;
  reason: string;
};

export type ReservationDraftSnapshot = {
  active?: boolean;
  pausedAt?: string | null;
  confirmationPending?: boolean;
  waitlistOfferPending?: boolean;
  rescheduleOfferPending?: boolean;
  pendingChange?: ReservationDraftPendingChange | null;
  step?: string | null;
  houseKey?: HouseKey | null;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  date?: string | null;
  time?: string | null;
  partySize?: number | null;
};

export type PublicAssistantAnalysisInput = {
  channelCode: "whatsapp" | "instagram" | "site_chat";
  contactName: string;
  message: string;
  preferredLanguage?: ReplyLanguage | null;
  intentHint?: "reservation" | "faq" | "event" | "location" | "hours" | "chef" | "other" | null;
  history: { role: string; content: string }[];
  events: AssistantEventSummary[];
  preferences: { prefKey: string; prefValue: string }[];
  currentHouseKey?: HouseKey | null;
  reservationDraft?: ReservationDraftSnapshot | null;
  explicitHouseKey?: HouseKey | null;
  restaurantLabel?: string | null;
  serviceSectorHint?: PublicServiceSector | null;
  currentGreeting?: string | null;
  currentDateTime?: string | null;
  bridgeContext?: string | null;
  customerSnapshot?: {
    name?: string | null;
    phone?: string | null;
    company?: string | null;
    historySummary?: string | null;
  } | null;
};

export type PublicAssistantAnalysis = {
  analysisSource: "openai" | "deterministic";
  intent: PublicAssistantIntent;
  confidence: number;
  house: {
    key: HouseKey | null;
    confidence: number;
    evidence: string[];
  };
  action: PublicAssistantAction;
  shouldClarify: boolean;
  clarificationType: "house" | "date" | "time" | "party_size" | "name" | "phone" | "company" | "none";
  clarificationQuestion: string | null;
  reservation: {
    step: "house" | "name" | "phone" | "date" | "time" | "partySize" | "completed" | null;
    houseKey: HouseKey | null;
    name: string | null;
    phone: string | null;
    email: string | null;
    date: string | null;
    time: string | null;
    partySize: number | null;
    missing: Array<"house" | "name" | "phone" | "date" | "time" | "partySize">;
  };
  serviceSector: PublicServiceSector;
  serviceUrgent: boolean;
  missingFields: string[];
  responseSummary: string;
  executionSummary: string;
  customerCapture: CustomerCaptureNeeds;
  reservationChange: ReservationChangeDecision;
  shouldHandoff: boolean;
  confirmationRequired: boolean;
  handoffReason: string | null;
  draftReply: string;
  notes: string | null;
};

const HOUSE_KEYS = z.enum(["brewery", "jundiai", "scs"]);
const INTENTS = z.enum(["reservation", "hours", "location", "menu", "events", "human_handoff", "faq", "other"]);
const ACTIONS = z.enum(["reply", "clarify", "handoff", "reservation_create", "reservation_continue", "reservation_cancel"]);
const CLARIFICATION_TYPES = z.enum(["house", "date", "time", "party_size", "name", "phone", "company", "none"]);
const SERVICE_SECTORS = z.enum(["reservation", "complaint", "suggestion", "financial", "purchases", "commercial", "human", "general"]);
const CUSTOMER_CAPTURE_SCHEMA = z.object({
  needsName: z.boolean(),
  needsPhone: z.boolean(),
  needsCompany: z.boolean(),
  shouldConfirmPhone: z.boolean(),
});

const PublicAssistantAnalysisSchema = z.object({
  analysisSource: z.enum(["openai", "deterministic"]),
  intent: INTENTS,
  confidence: z.number().min(0).max(1),
  house: z.object({
    key: HOUSE_KEYS.nullable(),
    confidence: z.number().min(0).max(1),
    evidence: z.array(z.string()).max(8),
  }),
  action: ACTIONS,
  shouldClarify: z.boolean(),
  clarificationType: CLARIFICATION_TYPES,
  clarificationQuestion: z.string().nullable(),
  serviceSector: SERVICE_SECTORS,
  serviceUrgent: z.boolean(),
  missingFields: z.array(z.string()),
  responseSummary: z.string().min(1),
  executionSummary: z.string().min(1),
  customerCapture: CUSTOMER_CAPTURE_SCHEMA,
  reservationChange: z.object({
    action: z.enum(["none", "update_reservation_draft"]),
    targetFields: z.array(z.enum(["date", "time", "partySize", "name", "phone"])).max(5),
    values: z.object({
      date: z.string().nullable(),
      time: z.string().nullable(),
      partySize: z.number().int().positive().nullable(),
      name: z.string().nullable(),
      phone: z.string().nullable(),
    }),
    pendingChange: z
      .object({
        field: z.enum(["date", "time", "partySize", "name", "phone"]),
        requestedAt: z.string().min(1),
        reason: z.literal("user_requested_change"),
      })
      .nullable(),
    reason: z.string().min(1),
  }),
  reservation: z.object({
    step: z.enum(["house", "name", "phone", "date", "time", "partySize", "completed"]).nullable(),
    houseKey: HOUSE_KEYS.nullable(),
    name: z.string().nullable(),
    phone: z.string().nullable(),
    email: z.string().nullable(),
    date: z.string().nullable(),
    time: z.string().nullable(),
    partySize: z.number().int().positive().nullable(),
    missing: z.array(z.enum(["house", "name", "phone", "date", "time", "partySize"])),
  }),
  shouldHandoff: z.boolean(),
  confirmationRequired: z.boolean(),
  handoffReason: z.string().nullable(),
  draftReply: z.string().min(1),
  notes: z.string().nullable(),
});

type OpenAiAnalysisOutcomeStage =
  | "success"
  | "missing_api_key"
  | "http_error"
  | "timeout"
  | "invalid_json"
  | "schema_validation_failed"
  | "empty_response"
  | "exception";

function summarizeOpenAiSchemaIssues(issues: z.ZodIssue[]) {
  return issues.slice(0, 5).map(issue => ({
    path: issue.path.length ? issue.path.join(".") : "(root)",
    code: issue.code,
  }));
}

function logOpenAiAnalysisAttempt(input: {
  attempt: number;
  repairMode: boolean;
  model: string;
  channelCode: PublicAssistantAnalysisInput["channelCode"];
}) {
  console.info(
    "public_assistant_analysis_openai_attempt",
    JSON.stringify({
      attempt: input.attempt,
      repairMode: input.repairMode,
      model: input.model,
      channelCode: input.channelCode,
    })
  );
}

function logOpenAiAnalysisOutcome(level: "info" | "warn", payload: {
  attempt: number;
  repairMode: boolean;
  model: string;
  channelCode: PublicAssistantAnalysisInput["channelCode"];
  stage: OpenAiAnalysisOutcomeStage;
  httpStatus?: number | null;
  latencyMs: number;
  schemaIssues?: Array<{ path: string; code: string }>;
  errorName?: string | null;
}) {
  const line = JSON.stringify(payload);
  if (level === "info") {
    console.info("public_assistant_analysis_openai_result", line);
    return;
  }
  console.warn("public_assistant_analysis_openai_result", line);
}

function classifyOpenAiAnalysisException(error: unknown): Extract<OpenAiAnalysisOutcomeStage, "timeout" | "exception"> {
  if (error instanceof Error && (error.name === "AbortError" || /timeout/i.test(error.message))) {
    return "timeout";
  }
  return "exception";
}

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\uFFFD/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function isBreweryBeerQuestion(message: string) {
  const normalized = normalizeText(message);
  if (!normalized) return false;
  return [
    /\b(cerveja|cervejas|rotulo|chopp|beer|beers|lata|garrafa|sabor|sabores)\b/,
    /\b(fabrica|cervejaria|brewery|holy water)\b/,
    /\b(quais|quais sao|lista|listar|tem|voce?s tem|qual[a-z]*\s+tem)\b.*\b(cerveja|cervejas|rotulo|beer|beers)\b/,
  ].some(pattern => pattern.test(normalized));
}

const UNCONFIRMED_OPERATIONAL_PATTERNS: Array<{ patterns: RegExp[]; knowledgeHints: string[] }> = [
  {
    patterns: [/\bpet\b/, /pet[-\s]?friendly/, /\banimal\b/, /\banimais\b/, /\bcachorr[oa]s?\b/, /\bgat[oa]s?\b/, /\bdog(?:s)?\b/, /\bcat(?:s)?\b/],
    knowledgeHints: ["pet", "animal", "animais", "cachorro", "gato", "dog", "cat"],
  },
  {
    patterns: [/\bacessibil/i, /\bcadeir[ao] de rodas\b/, /\bcadeirante\b/, /\bwheelchair\b/, /\bpcd\b/],
    knowledgeHints: ["acessibil", "cadeir", "wheelchair", "pcd"],
  },
  {
    patterns: [/\bestacion/i, /\bparking\b/, /\bvalet\b/, /\bmanobrist[a-z]*\b/],
    knowledgeHints: ["estacion", "parking", "valet", "manobrist"],
  },
  {
    patterns: [/restaurant\s*week/i, /restaurantweek/i, /restaurante\s*week/i],
    knowledgeHints: ["restaurant week", "restaurantweek"],
  },
  {
    patterns: [/\bcrianc[ao]s?\b/, /\bkids?\b/, /\bbeb[eê]\b/, /\bfraldari[oa]\b/],
    knowledgeHints: ["crianca", "kids", "bebe", "fraldario"],
  },
  {
    patterns: [/\bwifi\b/, /wi-fi/i, /\binternet\b/],
    knowledgeHints: ["wifi", "wi-fi", "internet"],
  },
  {
    patterns: [/\bfum(ar|o|ando|antes?)\b/, /\bsmoking\b/, /\barea para fumar\b/],
    knowledgeHints: ["fumar", "smoking"],
  },
];

export function isLikelyUnconfirmedOperationalQuestion(message: string, houseKnowledge: string) {
  const normalizedMessage = normalizeText(message);
  if (!normalizedMessage) return false;
  const normalizedKnowledge = normalizeText(houseKnowledge);

  return UNCONFIRMED_OPERATIONAL_PATTERNS.some(group =>
    group.patterns.some(pattern => pattern.test(normalizedMessage)) &&
    !group.knowledgeHints.some(hint => normalizedKnowledge.includes(hint))
  );
}

function buildPlannerResponseSummary(input: {
  intent: PublicAssistantIntent;
  action: PublicAssistantAction;
  houseKey: HouseKey | null;
  shouldClarify: boolean;
  shouldHandoff: boolean;
  reservationChange: ReservationChangeDecision;
}) {
  const houseLabel = input.houseKey ? getHouseByKey(input.houseKey)?.label ?? null : null;
  if (input.shouldHandoff) return "Encaminhamento premium para atendimento humano";
  if (input.shouldClarify) return "Resposta premium pedindo o dado que falta";
  if (input.reservationChange.action === "update_reservation_draft") {
    const targetFields = input.reservationChange.targetFields.join(", ");
    return input.reservationChange.pendingChange
      ? "Solicitacao de ajuste de reserva aguardando dado faltante"
      : targetFields
        ? `Atualizacao estruturada de reserva (${targetFields})`
        : "Atualizacao estruturada de reserva";
  }
  switch (input.intent) {
    case "reservation":
      return houseLabel ? `Resposta de reserva para ${houseLabel}` : "Resposta de reserva premium";
    case "hours":
      return houseLabel ? `Horarios oficiais de ${houseLabel}` : "Horarios oficiais da casa";
    case "location":
      return houseLabel ? `Endereco e localizacao de ${houseLabel}` : "Endereco e localizacao oficial";
    case "menu":
      return houseLabel ? `Cardapio oficial de ${houseLabel}` : "Cardapio oficial da casa";
    case "events":
      return houseLabel ? `Eventos e agenda de ${houseLabel}` : "Eventos e agenda oficial";
    case "human_handoff":
      return "Pedido de atendimento humano";
    case "faq":
    case "other":
    default:
      return input.action === "reply"
        ? "Resposta consultiva premium com o proximo passo"
        : "Resposta premium com proximo passo";
  }
}

function buildPlannerExecutionSummary(input: {
  action: PublicAssistantAction;
  shouldClarify: boolean;
  shouldHandoff: boolean;
  serviceSector: PublicServiceSector;
  reservationChange: ReservationChangeDecision;
}) {
  if (input.shouldHandoff) return "Handoff pendente para humano";
  if (input.shouldClarify) return "Clarificacao solicitada";
  if (input.reservationChange.action === "update_reservation_draft") {
    return input.reservationChange.pendingChange
      ? "Ajuste de reserva aguardando dado faltante"
      : "Atualizacao estruturada de reserva";
  }
  switch (input.action) {
    case "reservation_create":
      return "Fluxo de reserva iniciado";
    case "reservation_continue":
      return "Fluxo de reserva continuado";
    case "reservation_cancel":
      return "Fluxo de cancelamento acionado";
    case "handoff":
      return "Encaminhamento para humano solicitado";
    case "clarify":
      return "Clarificacao pendente";
    case "reply":
    default:
      return input.serviceSector === "general"
        ? "Nenhuma acao mutavel executada"
        : "Resposta informativa composta";
  }
}

function isCancellationIntent(message: string) {
  const normalized = normalizeText(message);
  if (!normalized) return false;
  return [
    /\b(cancelar|cancelamento|cancelado|cancelada|desmarcar|desmarcado|desmarcada|anular|anulado|anulada)\b/,
    /\b(quero cancelar|quero desmarcar|quero anular|preciso cancelar|preciso desmarcar|gostaria de cancelar|gostaria de desmarcar)\b/,
  ].some(pattern => pattern.test(normalized));
}

function isGreeting(message: string) {
  return /^(oi|ola|bom dia|boa tarde|boa noite|hello|hi|good morning|good afternoon|good evening)\b/i.test(normalizeText(message));
}

function isReservationSignal(message: string) {
  const normalized = normalizeText(message);
  if (isCancellationIntent(message)) return false;
  return /\b(reserva|reservar|mesa|mesas|agendar|agenda|booking)\b/.test(normalized);
}

function isReservationContinuationSignal(message: string) {
  const normalized = normalizeText(message);
  if (!normalized) return false;

  if (
    parseReservationDate(message) ||
    parseReservationTime(message, true) ||
    parseReservationPartySize(message, true) ||
    parseReservationPhone(message) ||
    parseReservationName(message)
  ) {
    return true;
  }

  return [
    /\b(continuar|retomar|seguir|prosseguir|voltar|recomecar|recomeçar)\b/,
    /\b(onde\s+paramos|onde\s+ficamos)\b/,
    /^(sim|s|ok|okay|claro|pode|confirmo|confirmado|nao|não|cancelar|cancela|depois|deixa|agora nao|agora não|yes|y|yeah|yep|sure|of course|cancel|later|not now)$/,
  ].some(pattern => pattern.test(normalized));
}

function detectReservationChangeFields(message: string): ReservationChangeField[] {
  const normalized = normalizeText(message);
  const fields = new Set<ReservationChangeField>();

  if (!normalized) return [];

  if (parseReservationDate(message) || (isReservationChangeVerb(message) && /\b(data|dia|nova data|mudar a data|trocar a data|alterar a data)\b/.test(normalized))) {
    fields.add("date");
  }
  if ((/\d/.test(normalized) || /\b(meio\s*dia|meio-dia)\b/.test(normalized)) && parseReservationTime(message, true)) {
    fields.add("time");
  }
  if (isReservationChangeVerb(message) && /\b(horario|horário|hora|horas|novo horario|novo horário|mudar o horario|mudar o horário|trocar o horario|trocar o horário|alterar o horario|alterar o horário)\b/.test(normalized)) {
    fields.add("time");
  }
  if (parseReservationPartySize(message, true) || (isReservationChangeVerb(message) && /\b(pessoas?|pax|quantidade|quantas pessoas|mudar a quantidade|trocar a quantidade|alterar a quantidade|mais pessoas|menos pessoas|crian[cç]as?)\b/.test(normalized))) {
    fields.add("partySize");
  }
  if (parseReservationName(message) || (isReservationChangeVerb(message) && /\b(nome|nome da reserva|mudar o nome|trocar o nome|alterar o nome)\b/.test(normalized))) {
    fields.add("name");
  }
  if (parseReservationPhone(message) || (isReservationChangeVerb(message) && /\b(telefone|celular|whatsapp|whats|fone|numero de whatsapp|número de whatsapp|mudar o telefone|trocar o telefone|alterar o telefone)\b/.test(normalized))) {
    fields.add("phone");
  }

  return Array.from(fields);
}

function isReservationChangeVerb(message: string) {
  const normalized = normalizeText(message);
  return /\b(mudar|trocar|alterar|ajustar|atualizar|modificar|corrigir|editar|troca|mudanca|mudança|change|update)\b/.test(normalized);
}

function buildReservationChangeDecision(input: PublicAssistantAnalysisInput, reservationDraft: ReservationDraftSnapshot | null): ReservationChangeDecision {
  const requestedAt = input.currentDateTime?.trim() || new Date().toISOString();
  const currentPendingChange = reservationDraft?.pendingChange ?? null;
  const reservationContext = Boolean(currentPendingChange) || Boolean(reservationDraft?.active) || Boolean(reservationDraft?.confirmationPending);
  const detectedFields = reservationContext ? detectReservationChangeFields(input.message) : [];
  const values = currentPendingChange
    ? (() => {
        const pendingValues = {
          date: null as string | null,
          time: null as string | null,
          partySize: null as number | null,
          name: null as string | null,
          phone: null as string | null,
        };
        switch (currentPendingChange.field) {
          case "date":
            pendingValues.date = parseReservationDate(input.message);
            break;
          case "time":
            pendingValues.time = parseReservationTime(input.message, true);
            break;
          case "partySize":
            pendingValues.partySize = parseReservationPartySize(input.message, true);
            break;
          case "name":
            pendingValues.name = parseReservationName(input.message);
            break;
          case "phone":
            pendingValues.phone = parseReservationPhone(input.message);
            break;
        }
        return pendingValues;
      })()
    : {
        date: detectedFields.includes("date") ? parseReservationDate(input.message) : null,
        time: detectedFields.includes("time") ? parseReservationTime(input.message, true) : null,
        partySize: detectedFields.includes("partySize") ? parseReservationPartySize(input.message, true) : null,
        name: detectedFields.includes("name") ? parseReservationName(input.message) : null,
        phone: detectedFields.includes("phone") ? parseReservationPhone(input.message) : null,
      };
  const hasStructuredValue = Object.values(values).some(value => value !== null && value !== "");
  const changeVerb = isReservationChangeVerb(input.message);

  const targetFields = new Set<ReservationChangeField>(currentPendingChange ? [currentPendingChange.field] : detectedFields);

  if (!reservationContext && !currentPendingChange) {
    return {
      action: "none",
      targetFields: [],
      values,
      pendingChange: null,
      reason: "no_reservation_change",
    };
  }

  if (!changeVerb && !hasStructuredValue && !currentPendingChange) {
    return {
      action: "none",
      targetFields: [],
      values,
      pendingChange: null,
      reason: "no_reservation_change",
    };
  }

  if (!hasStructuredValue && !currentPendingChange && targetFields.size === 0) {
    return {
      action: "none",
      targetFields: [],
      values,
      pendingChange: null,
      reason: "reservation_change_needs_target_field",
    };
  }

  const pendingField =
    currentPendingChange?.field ??
    (!hasStructuredValue && targetFields.size > 0 ? Array.from(targetFields)[0] : null);

  const pendingChange =
    pendingField && !hasStructuredValue
      ? {
          field: pendingField,
          requestedAt: currentPendingChange?.requestedAt ?? requestedAt,
          reason: "user_requested_change" as const,
        }
      : null;

  const reason = pendingChange
    ? currentPendingChange
      ? "pending_change_missing_value"
      : "explicit_change_missing_value"
    : currentPendingChange
      ? "pending_change_resolved"
      : "explicit_change_with_value";

  return {
    action: "update_reservation_draft",
    targetFields: Array.from(targetFields),
    values,
    pendingChange,
    reason,
  };
}

function detectIntent(message: string): PublicAssistantIntent {
  const normalized = normalizeText(message);
  if (isExplicitHumanHandoffRequest(message)) return "human_handoff";
  if (isCancellationIntent(message)) return "reservation";
  if (normalized.includes("reserva") || normalized.includes("reservar") || normalized.includes("mesa") || /\b(reserve|reservation|book|booking|table)\b/.test(normalized)) return "reservation";
  if (/\b(horario|horarios|hora|horas|funcionamento|funciona|abre|fecha|hours|opening|open|close)\b/.test(normalized)) return "hours";
  if (normalized.includes("onde fica") || normalized.includes("endereco") || normalized.includes("localiza") || normalized.includes("mapa") || /\b(where|location|address|map|directions)\b/.test(normalized)) return "location";
  if (normalized.includes("evento") || normalized.includes("show") || normalized.includes("agenda") || /\b(event|events|agenda)\b/.test(normalized)) return "events";
  if (normalized.includes("cardapio") || normalized.includes("menu") || normalized.includes("drinks") || normalized.includes("cerveja") || normalized.includes("prato") || /\b(menu|dish|dishes|beer|beers|food|drink|drinks)\b/.test(normalized)) return "menu";
  if (normalized.includes("chef") || normalized.includes("chefe")) return "faq";
  if (normalized.includes("animais") || normalized.includes("pet") || normalized.includes("cadeir") || normalized.includes("acessibil") || normalized.includes("pcd") || normalized.includes("deficien")) return "faq";
  if (isGreeting(message)) return "faq";
  return "other";
}

function mapLegacyIntentHint(intentHint?: PublicAssistantAnalysisInput["intentHint"]): PublicAssistantIntent {
  switch (intentHint) {
    case "reservation":
      return "reservation";
    case "hours":
      return "hours";
    case "location":
      return "location";
    case "event":
      return "events";
    case "chef":
    case "faq":
      return "faq";
    default:
      return "other";
  }
}

function isGenericContactName(value?: string | null) {
  if (!value) return true;
  const normalized = normalizeText(value);
  return !normalized || ["visitante", "visitante do site", "cliente", "holy water", "holywater", "whatsapp", "instagram", "site chat"].includes(normalized);
}

function buildCustomerCaptureNeeds(input: PublicAssistantAnalysisInput, sector: PublicServiceSector) {
  const customer = input.customerSnapshot ?? null;
  const phone = customer?.phone?.trim() ?? "";
  const company = customer?.company?.trim() ?? "";
  const requiresIdentity = sector !== "general";
  return {
    needsName: requiresIdentity && isGenericContactName(input.contactName) && isGenericContactName(customer?.name),
    needsPhone: requiresIdentity && !phone && input.channelCode !== "whatsapp",
    needsCompany: serviceSectorRequiresCompany(sector) && !company,
    shouldConfirmPhone: requiresIdentity && input.channelCode === "whatsapp" && Boolean(phone || input.customerSnapshot?.phone || input.customerSnapshot?.name),
  };
}

function detectServiceSector(input: PublicAssistantAnalysisInput, intent: PublicAssistantIntent): PublicServiceSector {
  const hinted = input.serviceSectorHint;
  if (hinted) return hinted;

  const normalized = normalizeText(input.message);
    const explicit = detectServiceSectorFromMessage(input.message, input.intentHint ?? null);
  if (explicit !== "general") return explicit;
  if (intent === "reservation") return "reservation";
  if (isExplicitHumanHandoffRequest(input.message)) return "human";
  if (/\b(compras|compra|financeiro|faturamento|boleto|pagamento|nota fiscal|nf|nf-e|cobranca|cobranca|parceria|comercial|sugestao|sugestao|reclamacao|reclamacao)\b/.test(normalized)) {
    return detectServiceSectorFromMessage(input.message, null);
  }
  return "general";
}

function parseReservationDate(message: string) {
  return normalizeReservationDateValue(message, null);
}

function parseReservationTime(message: string, allowBareNumber = false) {
  return normalizeReservationTimeValue(message, null, allowBareNumber);
}

function parseReservationPartySize(message: string, allowBareNumber = false) {
  return normalizeReservationPartySizeValue(message, null, allowBareNumber);
}

function parseReservationPhone(message: string) {
  return normalizePhone(extractReservationPhoneDigits(message));
}

function parseReservationName(message: string) {
  const trimmed = message.trim().replace(/\s+/g, " ");
  const normalized = normalizeText(trimmed);
  if (!trimmed || trimmed.length < 2 || trimmed.length > 60) return null;
  if (detectHouseFromMessage(trimmed, null, undefined)) return null;
  if (/^\d{1,2}$/.test(trimmed)) return null;
  if (/^\d{1,2}[:h]\d{2}$/.test(trimmed) || /^\d{1,2}h$/.test(trimmed)) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(trimmed)) return null;
  if (/\b(reserva|reservar|mesa|mesas|pessoa|pessoas|amanha|hoje|horario|horarios|hora|horas|funcionamento|cardapio|menu|evento|show)\b/.test(normalized)) {
    return null;
  }
  if (/^(ok|okay|certo|sim|claro|perfeito|confirmar|confirmado|entendi|beleza|obrigado|obrigada|boa noite|boa tarde|bom dia)$/.test(normalized)) {
    return null;
  }
  return trimmed.replace(/[.,!?]+$/g, "");
}

function createDeterministicReply(input: PublicAssistantAnalysisInput, analysis: PublicAssistantAnalysis) {
  const language = input.preferredLanguage ?? "pt";
  const house = analysis.house.key ? getHouseByKey(analysis.house.key) : input.currentHouseKey ? getHouseByKey(input.currentHouseKey) : null;
  const greeting = input.currentGreeting?.trim() || (language === "en" ? "Hello" : "Ola");

  if (analysis.action === "handoff") {
    return buildPremiumHandoffFallbackReply(input.contactName, language);
  }

  if (analysis.action === "clarify") {
    if (analysis.clarificationQuestion) {
      return buildPremiumClarificationFallbackReply(input.contactName, analysis.clarificationQuestion, undefined, language);
    }
    if (analysis.clarificationType === "house") {
      return buildPremiumClarificationFallbackReply(
        input.contactName,
        language === "en" ? "Which house would you like: Jundiaí or São Caetano do Sul?" : buildHouseSelectionPrompt(),
        undefined,
        language
      );
    }
    if (analysis.clarificationType === "date") return buildPremiumClarificationFallbackReply(input.contactName, language === "en" ? "What day would you like?" : "Qual dia voce quer?", undefined, language);
    if (analysis.clarificationType === "time") return buildPremiumClarificationFallbackReply(input.contactName, language === "en" ? "What time do you prefer?" : "Qual horario voce prefere?", undefined, language);
    if (analysis.clarificationType === "party_size") return buildPremiumClarificationFallbackReply(input.contactName, language === "en" ? "For how many people will the table be?" : "Para quantas pessoas sera a mesa?", undefined, language);
    if (analysis.clarificationType === "name") return buildPremiumClarificationFallbackReply(input.contactName, language === "en" ? "What name should I use for the reservation?" : "Qual nome devo usar na reserva?", undefined, language);
    if (analysis.clarificationType === "phone") return buildPremiumClarificationFallbackReply(input.contactName, language === "en" ? "What phone number can I use to confirm?" : "Qual telefone eu posso usar para confirmar?", undefined, language);
    if (analysis.clarificationType === "company") return buildPremiumClarificationFallbackReply(input.contactName, language === "en" ? "Which company do you represent?" : "Qual empresa voce representa?", undefined, language);
  }

  if (analysis.serviceSector === "complaint") {
    return buildPremiumComplaintFallbackReply(input.contactName, analysis.serviceUrgent || analysis.shouldHandoff, language);
  }

  if (analysis.serviceSector === "suggestion") {
    return buildPremiumSuggestionFallbackReply(input.contactName, language);
  }

  if (analysis.serviceSector === "financial" || analysis.serviceSector === "purchases" || analysis.serviceSector === "commercial") {
    const label =
      analysis.serviceSector === "financial"
        ? language === "en"
          ? "finance"
          : "financeiro"
        : analysis.serviceSector === "purchases"
          ? language === "en"
            ? "purchasing"
            : "compras"
          : language === "en"
            ? "commercial"
            : "comercial";
    return buildPremiumServiceFallbackReply(label as "financeiro" | "compras" | "comercial", input.contactName, language);
  }

  if (analysis.serviceSector === "human") {
    return buildPremiumHandoffFallbackReply(input.contactName, language);
  }

  if (analysis.intent === "hours") {
    return (
      buildPublicInformationReply({
        intent: "hours",
        houseKey: house?.key ?? input.currentHouseKey ?? null,
        events: input.events,
        language,
      }) || buildPremiumHelpFallbackReply(input.contactName, house?.label ?? null, language)
    );
  }

  if (analysis.intent === "location") {
    return (
      buildPublicInformationReply({
        intent: "location",
        houseKey: house?.key ?? input.currentHouseKey ?? null,
        events: input.events,
        language,
      }) || buildPremiumHelpFallbackReply(input.contactName, house?.label ?? null, language)
    );
  }

  if (house?.key === "brewery" || isBreweryBeerQuestion(input.message)) {
    return buildBreweryBeerReply();
  }

  if (analysis.intent === "menu") {
    return (
      buildPublicInformationReply({
        intent: "menu",
        houseKey: house?.key ?? input.currentHouseKey ?? null,
        events: input.events,
        language,
      }) || buildPremiumHelpFallbackReply(input.contactName, house?.label ?? null, language)
    );
  }

  if (analysis.intent === "events") {
    return (
      buildPublicInformationReply({
        intent: "events",
        houseKey: house?.key ?? input.currentHouseKey ?? null,
        events: input.events,
        language,
      }) || buildPremiumHelpFallbackReply(input.contactName, house?.label ?? null, language)
    );
  }

  if (analysis.intent === "reservation" && analysis.shouldClarify) {
    return (
      analysis.clarificationQuestion ??
      (analysis.customerCapture.needsName
        ? language === "en"
          ? "Perfect. What name should I use to continue the reservation?"
          : "Perfeito. Qual nome devo usar para seguir com a reserva?"
        : language === "en"
          ? "Perfect. Which house do you prefer: Jundiaí or São Caetano do Sul?"
          : "Perfeito. Qual unidade voce prefere: Jundiai ou Sao Caetano do Sul?")
    );
  }

  if (analysis.intent === "faq") {
    if (house) {
      return analysis.draftReply || buildPremiumHelpFallbackReply(input.contactName, house.label, language);
    }
    return analysis.draftReply || buildPremiumHelpFallbackReply(input.contactName, undefined, language);
  }

  if (analysis.intent === "other") {
    if (house) {
      return analysis.draftReply || buildPremiumHelpFallbackReply(input.contactName, house.label, language);
    }
    return analysis.draftReply || buildPremiumHelpFallbackReply(input.contactName, undefined, language);
  }

  return null;
}

export function buildDeterministicPublicAssistantAnalysis(input: PublicAssistantAnalysisInput): PublicAssistantAnalysis {
  const explicitHouseRaw = input.explicitHouseKey ?? detectHouseFromMessage(input.message, null, undefined)?.key ?? null;
  const explicitHouse = explicitHouseRaw === "jundiai" || explicitHouseRaw === "scs" || explicitHouseRaw === "brewery" ? explicitHouseRaw : null;
  const conversationHouse = input.currentHouseKey === "jundiai" || input.currentHouseKey === "scs" || input.currentHouseKey === "brewery" ? input.currentHouseKey : null;
  const houseKey = explicitHouse ?? conversationHouse;
  const detectedIntent = detectIntent(input.message);
  const hintedIntent = mapLegacyIntentHint(input.intentHint);
  const reservationDraft = input.reservationDraft ?? null;
  const reservationChange = buildReservationChangeDecision(input, reservationDraft);
  let intent = detectedIntent === "other" && hintedIntent !== "other" ? hintedIntent : detectedIntent;
  if (reservationChange.action === "update_reservation_draft") {
    intent = "reservation";
  }
  const serviceSector = detectServiceSector(input, intent);
  const serviceUrgent = isServiceSectorUrgent(input.message);
  const customerCapture = buildCustomerCaptureNeeds(input, serviceSector);

  const reservation = {
    step: reservationDraft?.step && ["house", "name", "phone", "date", "time", "partySize", "completed"].includes(reservationDraft.step) ? (reservationDraft.step as PublicAssistantAnalysis["reservation"]["step"]) : null,
    houseKey: reservationDraft?.houseKey ?? houseKey,
    name: reservationDraft?.name ?? null,
    phone: reservationDraft?.phone ?? null,
    email: reservationDraft?.email ?? null,
    date: reservationDraft?.date ?? null,
    time: reservationDraft?.time ?? null,
    partySize: reservationDraft?.partySize ?? null,
    missing: [] as Array<"house" | "name" | "phone" | "date" | "time" | "partySize">,
  };

  const parsedReservationName = !reservation.name ? parseReservationName(input.message) : null;
  const parsedReservationPhone = !reservation.phone ? parseReservationPhone(input.message) : null;
  const parsedReservationDate = !reservation.date ? parseReservationDate(input.message) : null;
  const parsedReservationTime = !reservation.time ? parseReservationTime(input.message, true) : null;
  const parsedReservationPartySize = !reservation.partySize ? parseReservationPartySize(input.message, true) : null;

  if (!reservation.name && !isGenericContactName(input.contactName)) {
    reservation.name = input.contactName.trim();
  }
  if (!reservation.name && parsedReservationName) {
    reservation.name = parsedReservationName;
  }
  if (!reservation.phone && parsedReservationPhone) {
    reservation.phone = parsedReservationPhone;
  }
  if (!reservation.date && parsedReservationDate) {
    reservation.date = parsedReservationDate;
  }
  if (!reservation.time && parsedReservationTime) {
    reservation.time = parsedReservationTime;
  }
  if (!reservation.partySize && parsedReservationPartySize) {
    reservation.partySize = parsedReservationPartySize;
  }

  if (!reservation.name) reservation.missing.push("name");
  if (!reservation.houseKey) reservation.missing.push("house");
  if (!reservation.phone) reservation.missing.push("phone");
  if (!reservation.partySize) reservation.missing.push("partySize");
  if (!reservation.date) reservation.missing.push("date");
  if (!reservation.time) reservation.missing.push("time");

  let action: PublicAssistantAction = "reply";
  let shouldClarify = false;
  let clarificationType: PublicAssistantAnalysis["clarificationType"] = "none";
  let clarificationQuestion: string | null = null;
  let shouldHandoff = false;
  let handoffReason: string | null = null;

  if (isExplicitHumanHandoffRequest(input.message) || intent === "human_handoff" || serviceSector === "human") {
    shouldHandoff = true;
    handoffReason = "Usuario pediu atendimento humano.";
    const missingField = customerCapture.needsName ? "name" : customerCapture.needsPhone ? "phone" : customerCapture.needsCompany ? "company" : null;
    if (missingField) {
      action = "clarify";
      shouldClarify = true;
      clarificationType = missingField;
      if (missingField === "name") clarificationQuestion = "Perfeito. Qual nome devo usar para registrar seu atendimento?";
      if (missingField === "phone") clarificationQuestion = customerCapture.shouldConfirmPhone ? "So confirmando, posso usar este numero de WhatsApp para contato?" : "Qual telefone eu posso usar para retorno?";
      if (missingField === "company") clarificationQuestion = "Qual empresa voce representa?";
    } else {
      action = "handoff";
    }
  } else if (isCancellationIntent(input.message)) {
    action = "reservation_cancel";
  } else if (intent === "hours" || intent === "location" || intent === "menu" || intent === "events") {
    action = "reply";
    shouldClarify = false;
    clarificationType = "none";
    clarificationQuestion = null;
  } else if (reservationChange.action === "update_reservation_draft") {
    action = reservationChange.pendingChange ? "clarify" : "reservation_continue";
    shouldClarify = Boolean(reservationChange.pendingChange);
    if (reservationChange.pendingChange) {
      clarificationType =
        reservationChange.pendingChange.field === "partySize"
          ? "party_size"
          : reservationChange.pendingChange.field;
      clarificationQuestion =
        reservationChange.pendingChange.field === "date"
          ? "Qual dia voce quer ajustar?"
          : reservationChange.pendingChange.field === "time"
            ? "Qual horario voce prefere?"
            : reservationChange.pendingChange.field === "partySize"
              ? "Para quantas pessoas sera a reserva?"
              : reservationChange.pendingChange.field === "name"
                ? "Qual nome devo usar na reserva?"
                : "Qual telefone devo usar para confirmar a reserva?";
    }
  } else if (intent === "reservation" || isReservationSignal(input.message) || (Boolean(reservationDraft?.active) && isReservationContinuationSignal(input.message))) {
    action = reservationDraft?.active ? "reservation_continue" : "reservation_create";
    if (customerCapture.needsName) {
      action = "clarify";
      shouldClarify = true;
      clarificationType = "name";
      clarificationQuestion = "Perfeito. Qual nome devo usar para seguir com a reserva?";
    } else if (!reservation.houseKey) {
      action = "clarify";
      shouldClarify = true;
      clarificationType = "house";
      clarificationQuestion = "Perfeito. Qual unidade voce prefere: Jundiai ou Sao Caetano do Sul?";
    }
  } else if (serviceSector !== "general") {
    const missingField = customerCapture.needsName ? "name" : customerCapture.needsPhone ? "phone" : customerCapture.needsCompany ? "company" : null;
    if (missingField) {
      shouldClarify = true;
      clarificationType = missingField;
      if (missingField === "name") clarificationQuestion = "Perfeito. Qual nome devo usar para registrar seu atendimento?";
      if (missingField === "phone") clarificationQuestion = customerCapture.shouldConfirmPhone ? "So confirmando, posso usar este numero de WhatsApp para contato?" : "Qual telefone eu posso usar para retorno?";
      if (missingField === "company") clarificationQuestion = "Qual empresa voce representa?";
      action = "clarify";
    }

    if (serviceSector === "complaint" && serviceUrgent) {
      shouldHandoff = true;
      handoffReason = "Reclamacao urgente.";
    } else if (serviceSectorRequiresHuman(serviceSector)) {
      shouldHandoff = true;
      handoffReason = `Usuario solicitou atendimento do setor ${serviceSector}.`;
    }
    if (serviceSector === "suggestion" && !shouldClarify) {
      action = "reply";
    } else if (!shouldClarify && serviceSector === "complaint") {
      action = "reply";
    } else if (!shouldClarify && serviceSectorRequiresHuman(serviceSector)) {
      action = "handoff";
    }
  }

  const missingFields = [...reservation.missing];
  const responseSummary = buildPlannerResponseSummary({
    intent,
    action,
    houseKey,
    shouldClarify,
    shouldHandoff,
    reservationChange,
  });
  const executionSummary = buildPlannerExecutionSummary({
    action,
    shouldClarify,
    shouldHandoff,
    serviceSector,
    reservationChange,
  });

  const draftReply = createDeterministicReply(input, {
    analysisSource: "deterministic",
    intent,
    confidence: explicitHouse ? 0.95 : conversationHouse ? 0.8 : 0.55,
    house: {
      key: houseKey,
      confidence: explicitHouse ? 0.95 : conversationHouse ? 0.8 : 0.4,
      evidence: explicitHouse ? [input.message] : conversationHouse ? ["conversation_house"] : [],
    },
    action,
    shouldClarify,
    clarificationType,
    clarificationQuestion,
    serviceSector,
    serviceUrgent,
    missingFields,
    responseSummary,
    executionSummary,
    customerCapture,
    reservationChange,
    reservation,
    shouldHandoff,
    confirmationRequired: false,
    handoffReason,
    draftReply: "",
    notes: null,
  }) ?? "";

  const confirmationRequired = requiresPublicConversationConfirmation(action);

  return {
    analysisSource: "deterministic",
    intent,
    confidence: explicitHouse ? 0.95 : conversationHouse ? 0.8 : 0.55,
    house: {
      key: houseKey,
      confidence: explicitHouse ? 0.95 : conversationHouse ? 0.8 : 0.4,
      evidence: explicitHouse ? [input.message] : conversationHouse ? ["conversation_house"] : [],
    },
    action,
    shouldClarify,
    clarificationType,
    clarificationQuestion,
    serviceSector,
    serviceUrgent,
    missingFields,
    responseSummary,
    executionSummary,
    customerCapture,
    reservationChange,
    reservation,
    shouldHandoff,
    confirmationRequired,
    handoffReason,
    draftReply,
    notes: null,
  };
}

export async function analyzePublicMessage(input: PublicAssistantAnalysisInput) {
  const { apiKey, model } = getOpenAIConfig();
  if (!apiKey) {
    console.warn(
      "public_assistant_analysis_openai_skipped",
      JSON.stringify({
        stage: "missing_api_key",
        attempt: 0,
        repairMode: false,
        model,
        channelCode: input.channelCode,
      })
    );
    return buildDeterministicPublicAssistantAnalysis(input);
  }

  const restaurantLabel = input.restaurantLabel?.trim() || "Holy Water";
  const recentConversationSummary = buildRecentConversationSummary(input.history, 6);
  const shortConfirmationReply = isShortConfirmationReply(input.message);
  const knowledgeBlock = buildPublicAssistantKnowledgeBlock({
    houseKey: input.currentHouseKey ?? input.explicitHouseKey ?? null,
    events: input.events,
  });

  const schema = {
    name: "public_assistant_analysis",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        intent: { type: "string", enum: ["reservation", "hours", "location", "menu", "events", "human_handoff", "faq", "other"] },
        confidence: { type: "number", minimum: 0, maximum: 1 },
        house: {
          type: "object",
          additionalProperties: false,
          properties: {
            key: { type: ["string", "null"], enum: ["brewery", "jundiai", "scs", null] },
            confidence: { type: "number", minimum: 0, maximum: 1 },
            evidence: { type: "array", items: { type: "string" } },
          },
          required: ["key", "confidence", "evidence"],
        },
        action: { type: "string", enum: ["reply", "clarify", "handoff", "reservation_create", "reservation_continue", "reservation_cancel"] },
        shouldClarify: { type: "boolean" },
        clarificationType: { type: "string", enum: ["house", "date", "time", "party_size", "name", "phone", "company", "none"] },
        clarificationQuestion: { type: ["string", "null"] },
        serviceSector: { type: "string", enum: ["reservation", "complaint", "suggestion", "financial", "purchases", "commercial", "human", "general"] },
        serviceUrgent: { type: "boolean" },
        customerCapture: {
          type: "object",
          additionalProperties: false,
          properties: {
            needsName: { type: "boolean" },
            needsPhone: { type: "boolean" },
            needsCompany: { type: "boolean" },
            shouldConfirmPhone: { type: "boolean" },
          },
          required: ["needsName", "needsPhone", "needsCompany", "shouldConfirmPhone"],
        },
        reservationChange: {
          type: "object",
          additionalProperties: false,
          properties: {
            action: { type: "string", enum: ["none", "update_reservation_draft"] },
            targetFields: { type: "array", items: { type: "string", enum: ["date", "time", "partySize", "name", "phone"] } },
            values: {
              type: "object",
              additionalProperties: false,
              properties: {
                date: { type: ["string", "null"] },
                time: { type: ["string", "null"] },
                partySize: { type: ["number", "null"] },
                name: { type: ["string", "null"] },
                phone: { type: ["string", "null"] },
              },
              required: ["date", "time", "partySize", "name", "phone"],
            },
            pendingChange: {
              type: ["object", "null"],
              additionalProperties: false,
              properties: {
                field: { type: "string", enum: ["date", "time", "partySize", "name", "phone"] },
                requestedAt: { type: "string" },
                reason: { type: "string", enum: ["user_requested_change"] },
              },
              required: ["field", "requestedAt", "reason"],
            },
            reason: { type: "string" },
          },
          required: ["action", "targetFields", "values", "pendingChange", "reason"],
        },
        reservation: {
          type: "object",
          additionalProperties: false,
          properties: {
            step: { type: ["string", "null"], enum: ["house", "name", "phone", "date", "time", "partySize", "completed", null] },
            houseKey: { type: ["string", "null"], enum: ["brewery", "jundiai", "scs", null] },
            name: { type: ["string", "null"] },
            phone: { type: ["string", "null"] },
            email: { type: ["string", "null"] },
            date: { type: ["string", "null"] },
            time: { type: ["string", "null"] },
            partySize: { type: ["number", "null"] },
            missing: { type: "array", items: { type: "string", enum: ["house", "name", "phone", "date", "time", "partySize"] } },
          },
          required: ["step", "houseKey", "name", "phone", "email", "date", "time", "partySize", "missing"],
        },
        shouldHandoff: { type: "boolean" },
        confirmationRequired: { type: "boolean" },
        handoffReason: { type: ["string", "null"] },
        draftReply: { type: "string" },
        notes: { type: ["string", "null"] },
      },
      required: [
        "intent",
        "confidence",
        "house",
        "action",
        "shouldClarify",
        "clarificationType",
        "clarificationQuestion",
        "serviceSector",
        "serviceUrgent",
        "missingFields",
        "responseSummary",
        "executionSummary",
        "customerCapture",
        "reservationChange",
        "reservation",
        "shouldHandoff",
        "confirmationRequired",
        "handoffReason",
        "draftReply",
        "notes",
      ],
    },
  } as const;

  const systemPrompt = [
    `Voce e o orquestrador de atendimento profissional do ${restaurantLabel}.`,
    "Responda somente com JSON valido conforme o schema.",
    buildSharedPlannerContractGuidance(),
      buildChannelVoiceGuidance(input.channelCode),
    "Nunca use brand_name ou nome da marca global para inferir casa. Casa so pode vir de texto explicito, contexto da conversa ou resposta clara do usuario.",
    "Se a mensagem for ambigua, marque shouldClarify=true e pergunte uma unica coisa curta.",
    "Se o usuario mencionar Sao Caetano, Jundiai ou Cervejaria, trate como casa, nunca como nome de pessoa.",
    "Na reserva, nao confunda nome, hora, data, quantidade de pessoas e unidade.",
    buildCurrentDateTimeLine(input.currentDateTime),
    "Use essa referencia para interpretar hoje, amanha, depois de amanha, datas sem ano e eventos futuros.",
    shortConfirmationReply ? "A mensagem atual e uma confirmacao curta. Antes de pedir o mesmo dado de novo, use o contexto recente para inferir exatamente o que o cliente esta confirmando." : null,
    recentConversationSummary ? `Resumo curto da conversa recente: ${recentConversationSummary}` : null,
    input.currentGreeting ? `Saudacao sugerida para a abertura da conversa em Sao Paulo: ${input.currentGreeting}.` : null,
    "Quando a mensagem for um cumprimento ou abertura, responda com uma saudacao premium em 1 ou 2 frases, com a identidade da Holy Water e uma oferta clara de ajuda. Exemplo: 'Bom dia, tudo bem? Sou da Holy Water e posso te ajudar com cardapio, horarios, localizacao, reservas, eventos ou cervejas.'",
    "Se for um cumprimento, mantenha a identidade da central. Nao responda apenas com 'Como posso te ajudar hoje?'; a resposta deve mencionar que voce e o atendente da Holy Water e oferecer ao menos um caminho util de atendimento.",
    "Para cardapio, localizacao, horario e eventos, responda direto com a informacao ou com o link oficial correto. Nao transforme esses pedidos em pedido de nome.",
    "Se a pergunta for sobre as cervejas ou rotulos da fabrica, liste os rotulos conhecidos no bloco de conhecimento e ofereca a pagina da fabrica. Nao responda de forma generica com 'consulte o site' quando os dados estiverem disponiveis.",
    "Se a unidade nao estiver clara, use apenas a unidade ou a pagina publica mais adequada. Nao peca nome em pedidos informacionais.",
    "Se uma informacao nao estiver explicitamente confirmada no bloco oficial de conhecimento ou no contexto recente, nao invente e nao chute. Marque shouldHandoff=true, diga que ainda nao ha confirmacao no sistema, ofereca checar com o gerente no Telegram e ofereca encaminhamento humano.",
    "Quando o usuario pedir reserva, primeiro confirme o nome se ele ainda nao estiver confirmado. Depois do nome, pergunte se prefere Jundiai ou Sao Caetano do Sul.",
    "Depois da unidade, siga um unico dado por vez, priorizando telefone, data, horario e quantidade de pessoas conforme o contexto.",
    "Quando a mensagem for um ajuste de reserva, preencha reservationChange com action=update_reservation_draft, targetFields, values e pendingChange quando faltar o valor.",
    "Se faltar o valor do ajuste de reserva, marque shouldClarify=true e pergunte apenas o dado faltante; nao invente o valor.",
    "Se a resposta-base ou o JSON ja contiver um link oficial, preserve esse link exatamente.",
    "missingFields deve listar somente os dados ainda faltantes, sem repetir campos ja respondidos no contexto.",
    "responseSummary deve descrever em uma linha o que o cliente vai perceber na resposta final.",
    "executionSummary deve descrever em uma linha o que o sistema realmente executou ou ainda precisa executar.",
    input.reservationDraft?.active
      ? `Reserva em andamento: ${JSON.stringify(input.reservationDraft)}`
      : "Nao ha reserva em andamento.",
    input.bridgeContext ? `Contexto oculto da tentativa de reserva: ${input.bridgeContext}` : null,
    input.bridgeContext
      ? "Se esse contexto existir, use-o para responder de forma humana e direta, sem expor instrucoes internas, sem iniciar uma nova reserva, sem pedir novamente dados que ja estejam no contexto e sem reclassificar a mensagem curta como intent de reserva."
      : null,
  ]
    .filter(Boolean)
    .join("\n\n");

  async function attemptOpenAiAnalysis(repairMode: boolean): Promise<PublicAssistantAnalysis | null> {
    const attempt = repairMode ? 2 : 1;
    const startedAt = Date.now();

    logOpenAiAnalysisAttempt({
      attempt,
      repairMode,
      model,
      channelCode: input.channelCode,
    });

    try {
      const repairGuidance = repairMode
        ? "A tentativa anterior falhou. Agora responda apenas com JSON valido e preencha todos os campos obrigatorios do schema, sem omitir nenhum campo."
        : null;
      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content: repairGuidance ? `${systemPrompt}\n\n${repairGuidance}` : systemPrompt,
            },
            {
              role: "user",
              content: JSON.stringify(
                {
                  channelCode: input.channelCode,
                  contactName: input.contactName,
                  message: input.message,
                  intentHint: input.intentHint ?? null,
                  currentHouseKey: input.currentHouseKey ?? null,
                  explicitHouseKey: input.explicitHouseKey ?? null,
                  serviceSectorHint: input.serviceSectorHint ?? null,
                  currentGreeting: input.currentGreeting ?? null,
                  currentDateTime: input.currentDateTime ?? null,
                  bridgeContext: input.bridgeContext ?? null,
                  customerSnapshot: input.customerSnapshot ?? null,
                  recentConversationSummary: recentConversationSummary || null,
                  shortConfirmationReply,
                  events: input.events,
                  preferences: input.preferences,
                  recentMessages: input.history,
                },
                null,
                2
              ),
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: schema,
          },
          temperature: 0.2,
        }),
      });

      if (!resp.ok) {
        logOpenAiAnalysisOutcome("warn", {
          attempt,
          repairMode,
          model,
          channelCode: input.channelCode,
          stage: "http_error",
          httpStatus: resp.status,
          latencyMs: Date.now() - startedAt,
          errorName: null,
        });
        return null;
      }

      let data: any;
      try {
        data = await resp.json();
      } catch {
        logOpenAiAnalysisOutcome("warn", {
          attempt,
          repairMode,
          model,
          channelCode: input.channelCode,
          stage: "invalid_json",
          httpStatus: resp.status,
          latencyMs: Date.now() - startedAt,
          errorName: "invalid_json",
        });
        return null;
      }

      const raw = data?.choices?.[0]?.message?.content?.trim();
      if (!raw) {
        logOpenAiAnalysisOutcome("warn", {
          attempt,
          repairMode,
          model,
          channelCode: input.channelCode,
          stage: "empty_response",
          httpStatus: resp.status,
          latencyMs: Date.now() - startedAt,
          errorName: null,
        });
        return null;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        logOpenAiAnalysisOutcome("warn", {
          attempt,
          repairMode,
          model,
          channelCode: input.channelCode,
          stage: "invalid_json",
          httpStatus: resp.status,
          latencyMs: Date.now() - startedAt,
          errorName: "invalid_json",
        });
        return null;
      }

      const validated = PublicAssistantAnalysisSchema.safeParse(parsed);
      if (!validated.success) {
        logOpenAiAnalysisOutcome("warn", {
          attempt,
          repairMode,
          model,
          channelCode: input.channelCode,
          stage: "schema_validation_failed",
          httpStatus: resp.status,
          latencyMs: Date.now() - startedAt,
          schemaIssues: summarizeOpenAiSchemaIssues(validated.error.issues),
          errorName: null,
        });
        return null;
      }

      const analysis = validated.data;
      const fallback = buildDeterministicPublicAssistantAnalysis(input);

      const resolvedServiceSector = input.serviceSectorHint && input.serviceSectorHint !== "general"
        ? input.serviceSectorHint
        : analysis.serviceSector;

      logOpenAiAnalysisOutcome("info", {
        attempt,
        repairMode,
        model,
        channelCode: input.channelCode,
        stage: "success",
        httpStatus: resp.status,
        latencyMs: Date.now() - startedAt,
        errorName: null,
      });

      return {
        ...fallback,
        ...analysis,
        analysisSource: "openai" as const,
        serviceSector: resolvedServiceSector,
        house: analysis.house.key ? analysis.house : fallback.house,
        reservation: {
          ...fallback.reservation,
          ...analysis.reservation,
        },
        draftReply: analysis.draftReply.trim() || fallback.draftReply,
        clarificationQuestion: analysis.clarificationQuestion?.trim() || fallback.clarificationQuestion,
        handoffReason: analysis.handoffReason?.trim() || fallback.handoffReason,
        notes: analysis.notes?.trim() || fallback.notes,
      };
    } catch (error) {
      logOpenAiAnalysisOutcome("warn", {
        attempt,
        repairMode,
        model,
        channelCode: input.channelCode,
        stage: classifyOpenAiAnalysisException(error),
        httpStatus: null,
        latencyMs: Date.now() - startedAt,
        errorName: error instanceof Error ? error.name : null,
      });
      return null;
    }
  }

  const primaryAnalysis = await attemptOpenAiAnalysis(false);
  if (primaryAnalysis) {
    return primaryAnalysis;
  }

  const repairAnalysis = await attemptOpenAiAnalysis(true);
  if (repairAnalysis) {
    return repairAnalysis;
  }

  return buildDeterministicPublicAssistantAnalysis(input);
}

