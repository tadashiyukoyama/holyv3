import type {
  AIResponseMode,
  ChannelCode,
  ConversationFlowState,
  ConversationIntent,
  ConversationOwner,
  CoverageId,
  FieldCandidate,
  ManagerAction,
} from "./contactCenter";
import {
  isCoverageId,
  isManagerChannel,
  isPublicCustomerChannel,
  shouldConfirmFieldCandidate,
} from "./contactCenter";
import type { OperationalHouseKey } from "./operationalConfig";

export type DecisionTraceId = string & { readonly __brand: "DecisionTraceId" };

export const AMBIGUITY_FLAGS = [
  "ambiguous_time",
  "ambiguous_date",
  "ambiguous_party_size",
  "ambiguous_name",
  "missing_house",
  "missing_phone",
  "conflicting_house",
  "conflicting_channel_identity",
  "low_confidence_intent",
  "customer_message_unclear",
  "customer_changed_context",
] as const;

export type AmbiguityFlag = (typeof AMBIGUITY_FLAGS)[number];

export const NEXT_BEST_ACTIONS = [
  "reply_with_answer",
  "ask_clarification",
  "confirm_field",
  "validate_reservation_window",
  "offer_alternative_time",
  "offer_waitlist",
  "create_service_case",
  "notify_human",
  "notify_manager",
  "wait_customer",
  "no_action",
  "fallback_reply",
] as const;

export type NextBestAction = (typeof NEXT_BEST_ACTIONS)[number];

export const FALLBACK_REASONS = [
  "ai_unavailable",
  "ai_low_confidence",
  "policy_blocked",
  "missing_required_context",
  "unsafe_action",
  "provider_error",
  "unknown",
] as const;

export type FallbackReason = (typeof FALLBACK_REASONS)[number];

export const HANDOFF_REASONS = [
  "customer_requested_human",
  "complaint_detected",
  "low_confidence",
  "manager_required",
  "unsafe_to_automate",
  "channel_delivery_issue",
  "operational_question_unconfirmed",
] as const;

export type HandoffReason = (typeof HANDOFF_REASONS)[number];

export interface DecisionTrace {
  id: DecisionTraceId;
  createdAt: string;
  conversationId?: string | null;
  serviceCaseId?: string | null;
  channel: ChannelCode;
  channelInstanceKey?: string | null;
  houseKey?: OperationalHouseKey | null;
  customerId?: string | null;
  owner: ConversationOwner;
  responseMode: AIResponseMode;
  primaryIntent: ConversationIntent;
  confidence: number;
  flowState?: ConversationFlowState | null;
  fieldCandidates: FieldCandidate[];
  ambiguityFlags: AmbiguityFlag[];
  nextBestAction: NextBestAction;
  fallbackReason?: FallbackReason | null;
  handoffReason?: HandoffReason | null;
  managerAction?: ManagerAction | null;
  coverageIds: CoverageId[];
  notes?: string | null;
}

export interface DecisionTraceInput {
  id?: string | null;
  createdAt?: string | Date | null;
  conversationId?: string | null;
  serviceCaseId?: string | null;
  channel: ChannelCode;
  channelInstanceKey?: string | null;
  houseKey?: OperationalHouseKey | null;
  customerId?: string | null;
  owner?: ConversationOwner | null;
  responseMode?: AIResponseMode | null;
  primaryIntent?: ConversationIntent | null;
  confidence?: number | null;
  flowState?: ConversationFlowState | null;
  fieldCandidates?: FieldCandidate[] | null;
  ambiguityFlags?: AmbiguityFlag[] | null;
  nextBestAction?: NextBestAction | null;
  fallbackReason?: FallbackReason | null;
  handoffReason?: HandoffReason | null;
  managerAction?: ManagerAction | null;
  coverageIds?: CoverageId[] | null;
  notes?: string | null;
}

const CONFIRMATION_THRESHOLD = 0.8;
const LOW_CONFIDENCE_THRESHOLD = 0.7;

const AI_RESPONSE_MODE_LABELS: Record<AIResponseMode, string> = {
  deterministic: "Determinístico",
  ai: "IA",
  hybrid: "Híbrido",
  fallback: "Fallback",
};

const CONVERSATION_INTENT_LABELS: Record<ConversationIntent, string> = {
  reservation: "reserva",
  reservation_change: "alteração de reserva",
  reservation_cancel: "cancelamento de reserva",
  waitlist: "fila",
  complaint: "reclamação",
  praise: "elogio",
  general_request: "solicitação",
  event_quote: "orçamento de evento",
  job_application: "Trabalhe Conosco",
  coupon: "cupom",
  menu: "cardápio",
  location: "localização",
  business_hours: "horários de funcionamento",
  how_it_works: "como funciona",
  human_handoff: "atendimento humano",
  manager_request: "gerente",
  technical_issue: "problema técnico",
  unknown: "pedido ainda não identificado",
};

const FLOW_STATE_LABELS: Partial<Record<ConversationFlowState, string>> = {
  idle: "sem atendimento ativo",
  collecting_context: "coletando contexto",
  awaiting_customer: "aguardando resposta do cliente",
  awaiting_human: "aguardando humano",
  awaiting_manager: "aguardando gerente",
  resolved: "resolvido",
  cancelled: "cancelado",
  abandoned: "abandonado",
  collecting_house: "coletando unidade",
  collecting_name: "coletando nome",
  collecting_phone: "coletando telefone",
  collecting_date: "coletando data",
  collecting_time: "coletando horário",
  collecting_party_size: "coletando quantidade de pessoas",
  validating_availability: "validando disponibilidade",
  awaiting_confirmation: "aguardando confirmação",
  confirmed: "confirmado",
  waitlist_offered: "fila oferecida",
  detecting_complaint: "detectando reclamação",
  collecting_details: "coletando detalhes",
  protocol_opened: "protocolo aberto",
  in_progress: "em andamento",
  closed: "encerrado",
  reopened: "reaberto",
  collecting_area: "coletando área",
  collecting_experience: "coletando experiência",
  submitted: "enviado",
  sent_to_manager: "enviado ao gerente",
  archived_for_future_list: "arquivado para lista futura",
};

const NEXT_ACTION_LABELS: Record<NextBestAction, string> = {
  reply_with_answer: "responder com a melhor resposta",
  ask_clarification: "pedir esclarecimento",
  confirm_field: "confirmar o campo",
  validate_reservation_window: "validar a janela da reserva",
  offer_alternative_time: "oferecer outro horário",
  offer_waitlist: "oferecer fila",
  create_service_case: "abrir protocolo",
  notify_human: "notificar humano",
  notify_manager: "notificar gerente",
  wait_customer: "aguardar cliente",
  no_action: "aguardar sem ação",
  fallback_reply: "seguir com resposta de fallback",
};

const FALLBACK_REASON_LABELS: Record<FallbackReason, string> = {
  ai_unavailable: "IA indisponível",
  ai_low_confidence: "confiança baixa da IA",
  policy_blocked: "bloqueio de política",
  missing_required_context: "contexto obrigatório ausente",
  unsafe_action: "ação insegura",
  provider_error: "falha do provedor",
  unknown: "motivo desconhecido",
};

const HANDOFF_REASON_LABELS: Record<HandoffReason, string> = {
  customer_requested_human: "cliente pediu atendimento humano",
  complaint_detected: "reclamação detectada",
  low_confidence: "confiança baixa",
  manager_required: "gerente necessário",
  unsafe_to_automate: "não é seguro automatizar",
  channel_delivery_issue: "problema de entrega no canal",
  operational_question_unconfirmed: "pergunta operacional ainda não confirmada",
};

const MANAGER_ACTION_LABELS: Record<ManagerAction, string> = {
  assume_conversation: "assumir conversa",
  leave_conversation: "sair da conversa",
  reply_to_customer: "responder cliente",
  approve_action: "aprovar ação",
  reject_action: "rejeitar ação",
  undo_last_action: "desfazer última ação",
  enable_reservations: "ativar reservas",
  disable_reservations: "desativar reservas",
  consult_protocol: "consultar protocolo",
  send_campaign: "enviar campanha",
  send_customer_message: "enviar mensagem ao cliente",
  publish_content: "publicar conteúdo",
};

function createIdSeed(channel: ChannelCode, createdAt: string) {
  return `${channel}-${createdAt}`.replace(/[^a-z0-9-]+/gi, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

export function buildDecisionTraceId(channel: ChannelCode, createdAt: string) {
  return `DT-${createIdSeed(channel, createdAt)}` as DecisionTraceId;
}

function normalizeIsoTimestamp(value?: string | Date | null) {
  if (!value) return new Date().toISOString();
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return new Date().toISOString();
  return date.toISOString();
}

function normalizeString(value?: string | null) {
  const next = value?.trim() ?? "";
  return next.length ? next : null;
}

function copyFieldCandidates(candidates?: FieldCandidate[] | null): FieldCandidate[] {
  if (!Array.isArray(candidates)) return [];
  return candidates.map(candidate => ({
    ...candidate,
    reason: normalizeString(candidate.reason),
  }));
}

function copyCoverageIds(ids?: CoverageId[] | null): CoverageId[] {
  if (!Array.isArray(ids)) return [];
  return ids.filter((id): id is CoverageId => typeof id === "string" && isCoverageId(id));
}

export function createDecisionTrace(input: DecisionTraceInput): DecisionTrace {
  const createdAt = normalizeIsoTimestamp(input.createdAt);
  const id = normalizeString(input.id) ?? buildDecisionTraceId(input.channel, createdAt);
  return {
    id: id as DecisionTraceId,
    createdAt,
    conversationId: normalizeString(input.conversationId),
    serviceCaseId: normalizeString(input.serviceCaseId),
    channel: input.channel,
    channelInstanceKey: normalizeString(input.channelInstanceKey),
    houseKey: normalizeString(input.houseKey) as OperationalHouseKey | null,
    customerId: normalizeString(input.customerId),
    owner: input.owner ?? "ai",
    responseMode: input.responseMode ?? "deterministic",
    primaryIntent: input.primaryIntent ?? "unknown",
    confidence: Number.isFinite(input.confidence ?? NaN) ? Number(input.confidence) : 0,
    flowState: normalizeString(input.flowState) as ConversationFlowState | null,
    fieldCandidates: copyFieldCandidates(input.fieldCandidates),
    ambiguityFlags: Array.isArray(input.ambiguityFlags) ? [...input.ambiguityFlags] : [],
    nextBestAction: input.nextBestAction ?? "no_action",
    fallbackReason: input.fallbackReason ?? null,
    handoffReason: input.handoffReason ?? null,
    managerAction: input.managerAction ?? null,
    coverageIds: copyCoverageIds(input.coverageIds),
    notes: normalizeString(input.notes),
  };
}

export function hasAmbiguity(trace: Pick<DecisionTrace, "ambiguityFlags" | "fieldCandidates">) {
  return trace.ambiguityFlags.length > 0 || trace.fieldCandidates.some(candidate => shouldConfirmFieldCandidate(candidate));
}

export function shouldAskClarification(trace: Pick<DecisionTrace, "ambiguityFlags" | "fieldCandidates" | "confidence" | "nextBestAction" | "fallbackReason">) {
  if (hasAmbiguity(trace)) return true;
  if (trace.confidence < LOW_CONFIDENCE_THRESHOLD) return true;
  if (trace.nextBestAction === "ask_clarification" || trace.nextBestAction === "confirm_field") return true;
  return Boolean(trace.fallbackReason);
}

export function shouldNotifyHuman(trace: Pick<DecisionTrace, "handoffReason" | "nextBestAction">) {
  return Boolean(trace.handoffReason) || trace.nextBestAction === "notify_human";
}

export function shouldNotifyManager(trace: Pick<DecisionTrace, "handoffReason" | "managerAction" | "nextBestAction">) {
  return Boolean(trace.managerAction) || trace.handoffReason === "manager_required" || trace.nextBestAction === "notify_manager";
}

export function isAiInvolved(trace: Pick<DecisionTrace, "responseMode">) {
  return trace.responseMode === "ai" || trace.responseMode === "hybrid";
}

export function isFallbackTrace(trace: Pick<DecisionTrace, "responseMode" | "fallbackReason">) {
  return trace.responseMode === "fallback" || Boolean(trace.fallbackReason);
}

function joinPhrase(parts: Array<string | null | undefined>) {
  return parts.filter((part): part is string => Boolean(part && part.trim().length)).join(" ");
}

function describeOwner(owner: ConversationOwner) {
  switch (owner) {
    case "ai":
      return "a IA";
    case "human":
      return "um atendente";
    case "manager":
      return "o gerente";
    case "system":
      return "o sistema";
  }
}

function describeChannel(channel: ChannelCode) {
  if (isPublicCustomerChannel(channel)) return "no canal do cliente";
  if (isManagerChannel(channel)) return "na camada gerencial";
  return "no canal";
}

function describeFallbackReason(reason: FallbackReason | null | undefined) {
  if (!reason) return null;
  return FALLBACK_REASON_LABELS[reason];
}

function describeHandoffReason(reason: HandoffReason | null | undefined) {
  if (!reason) return null;
  return HANDOFF_REASON_LABELS[reason];
}

function describeManagerAction(action: ManagerAction | null | undefined) {
  if (!action) return null;
  return MANAGER_ACTION_LABELS[action];
}

function describeIntent(intent: ConversationIntent) {
  return CONVERSATION_INTENT_LABELS[intent];
}

function describeNextAction(action: NextBestAction) {
  return NEXT_ACTION_LABELS[action];
}

export function summarizeDecisionTrace(trace: DecisionTrace) {
  const modeLabel = AI_RESPONSE_MODE_LABELS[trace.responseMode];
  const intentLabel = describeIntent(trace.primaryIntent);
  const ownerLabel = describeOwner(trace.owner);
  const nextActionLabel = describeNextAction(trace.nextBestAction);
  const fallbackLabel = describeFallbackReason(trace.fallbackReason);
  const handoffLabel = describeHandoffReason(trace.handoffReason);
  const managerActionLabel = describeManagerAction(trace.managerAction);
  const flowLabel = trace.flowState ? FLOW_STATE_LABELS[trace.flowState] : null;

  const intro = `${modeLabel} com apoio de regras identificou ${intentLabel}`;
  const ownership = `e está sob responsabilidade de ${ownerLabel}`;
  const context = flowLabel ? `em estado ${flowLabel}` : null;
  const action = trace.nextBestAction === "no_action" ? "sem ação imediata" : `com próxima ação para ${nextActionLabel}`;
  const handoff = handoffLabel ? `, com ${handoffLabel}` : null;
  const manager = managerActionLabel ? `, aciona ${managerActionLabel}` : null;
  const fallback = fallbackLabel ? `, fallback por ${fallbackLabel}` : null;

  return joinPhrase([intro, ownership, context, action, handoff, manager, fallback]).replace(/\s+,/g, ",");
}

const SENSITIVE_TOKEN_PATTERN = /(bearer\s+[A-Za-z0-9._\-+/=]{8,}|(?:access[_-]?token|refresh[_-]?token|client[_-]?secret|app[_-]?secret|webhook[_-]?secret|api[_-]?key|private[_-]?key|password|secret|token)\s*[:=]\s*[^\s,;]+)/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+?55\s*)?(?:\(?\d{2}\)?[\s-]*)?\d{4,5}[\s-]?\d{4}\b/g;
const LONG_DIGITS_PATTERN = /\b\d{10,13}\b/g;

function sanitizeTraceText(value?: string | null, maxLength = 160) {
  if (!value) return null;
  let next = value
    .replace(SENSITIVE_TOKEN_PATTERN, "[redacted]")
    .replace(EMAIL_PATTERN, "[redacted-email]")
    .replace(PHONE_PATTERN, "[redacted-phone]")
    .replace(LONG_DIGITS_PATTERN, "[redacted-number]");
  if (next.length > maxLength) {
    next = `${next.slice(0, maxLength).trimEnd()}…`;
  }
  if (/\b(?:provider_error|outside_business_hours|metadata|secret|token|password)\b/i.test(next)) {
    return "[redacted]";
  }
  return next;
}

export function redactDecisionTraceForLog(trace: DecisionTrace): DecisionTrace {
  return {
    ...trace,
    notes: sanitizeTraceText(trace.notes, 180),
    fieldCandidates: trace.fieldCandidates.map(candidate => ({
      ...candidate,
      evidence: sanitizeTraceText(candidate.evidence, 120) ?? "",
      reason: sanitizeTraceText(candidate.reason, 80),
      value:
        typeof candidate.value === "string"
          ? sanitizeTraceText(candidate.value, 80) ?? "[redacted]"
          : candidate.value,
    })),
  };
}
