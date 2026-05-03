import {
  createServiceCaseDraft,
  createServiceCaseTimelineEvent,
  getServiceCaseTypeLabel,
  shouldCreateServiceCaseForIntent,
  shouldNotifyManagerForServiceCase,
  type ServiceCaseDraft,
  type ServiceCaseTimelineEvent,
} from "../../../../shared/contactCenterServiceCase";
import type {
  ChannelCode,
  CoverageId,
  ConversationIntent,
  ServiceCaseType,
} from "../../../../shared/contactCenter";
import {
  redactDecisionTraceForLog,
  type DecisionTrace,
  type DecisionTraceId,
} from "../../../../shared/contactCenterTrace";
import {
  mapLegacyConversationSignalToDecisionTrace,
  mapLegacyHandoffSignalToDecisionTrace,
  mapLegacyOperationalErrorSignalToDecisionTrace,
  mapLegacyReservationSignalToDecisionTrace,
} from "./legacyDecisionTraceAdapter";
import type {
  LegacyConversationSignal,
  LegacyHandoffSignal,
  LegacyInstrumentationInput,
  LegacyInstrumentationResult,
  LegacyInstrumentationSignal,
  LegacyInstrumentationWarning,
  LegacyOperationalErrorSignal,
  LegacyReservationSignal,
  LegacyTimelineEventOptions,
} from "./legacyInstrumentationTypes";
import type { OperationalHouseKey } from "../../../../shared/operationalConfig";

const REDACT_PATTERNS = [
  /(bearer\s+[A-Za-z0-9._\-+/=]{8,}|(?:access[_-]?token|refresh[_-]?token|client[_-]?secret|app[_-]?secret|webhook[_-]?secret|api[_-]?key|private[_-]?key|password|secret|token)\s*[:=]\s*[^\s,;]+)/gi,
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /(?:\+?55\s*)?(?:\(?\d{2}\)?[\s-]*)?\d{4,5}[\s-]?\d{4}\b/g,
  /\b\d{10,13}\b/g,
];

function normalizeString(value?: string | null) {
  const next = value?.trim() ?? "";
  return next.length ? next : null;
}

function normalizeTimestamp(value?: string | Date | number | null, clock?: () => string | Date | number) {
  const candidate = value ?? clock?.() ?? new Date();
  const date = candidate instanceof Date ? candidate : new Date(candidate);
  if (Number.isNaN(date.getTime())) return new Date().toISOString();
  return date.toISOString();
}

function normalizeCoverageIds(ids?: CoverageId[] | null) {
  if (!Array.isArray(ids)) return [] as CoverageId[];
  return ids.filter((id): id is CoverageId => typeof id === "string" && id.length > 0);
}

function normalizeChannel(channel: ChannelCode | string | null | undefined): ChannelCode {
  const next = normalizeString(channel);
  return (["whatsapp", "instagram", "site_chat", "telegram_manager"] as const).includes(next as ChannelCode)
    ? (next as ChannelCode)
    : "site_chat";
}

function normalizeHouseKey(value?: string | null): OperationalHouseKey | null {
  const next = normalizeString(value);
  return next === "jundiai" || next === "scs" ? (next as OperationalHouseKey) : null;
}

function redactLegacyText(value?: string | null, maxLength = 180) {
  if (!value) return null;
  let next = value;
  for (const pattern of REDACT_PATTERNS) {
    next = next.replace(pattern, "[redacted]");
  }
  if (/\b(?:provider_error|outside_business_hours|metadata|needs_human|internal_error|missing_token|unauthorized|forbidden|not_found)\b/i.test(next)) {
    return "[redacted]";
  }
  if (next.length > maxLength) return `${next.slice(0, maxLength).trimEnd()}…`;
  return next;
}

function redactLegacyValue(value: unknown, depth = 0): unknown {
  if (value == null) return value;
  if (typeof value === "string") return redactLegacyText(value);
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    if (depth >= 3) return "[redacted]";
    return value.map(item => redactLegacyValue(item, depth + 1));
  }
  if (typeof value === "object") {
    if (depth >= 3) return "[redacted]";
    const output: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (/(token|secret|password|phone|telefone|celular|evidence|details|summary|note|payload)/i.test(key)) {
        output[key] = redactLegacyValue(typeof nested === "string" ? nested : "[redacted]", depth + 1);
        continue;
      }
      output[key] = redactLegacyValue(nested, depth + 1);
    }
    return output;
  }
  return "[redacted]";
}

function signalKind(signal: LegacyInstrumentationSignal) {
  if ("component" in signal) return "error" as const;
  if ("requestedBy" in signal) return "handoff" as const;
  if ("reservationId" in signal || "date" in signal || "time" in signal || "partySize" in signal || "sourceChannel" in signal) {
    return "reservation" as const;
  }
  return "conversation" as const;
}

function caseTypeLabel(type: ServiceCaseType) {
  return getServiceCaseTypeLabel(type);
}

function protocolTypeFromIntent(intent: ConversationIntent): ServiceCaseType | null {
  switch (intent) {
    case "reservation":
      return "reservation";
    case "reservation_change":
      return "reservation_change";
    case "reservation_cancel":
      return "reservation_cancel";
    case "complaint":
      return "complaint";
    case "praise":
      return "praise";
    case "general_request":
      return "general_request";
    case "event_quote":
      return "event_quote";
    case "job_application":
      return "job_application";
    case "technical_issue":
      return "technical_issue";
    case "manager_request":
      return "manager_request";
    default:
      return null;
  }
}

function buildServiceCaseSummary(type: ServiceCaseType, houseKey?: string | null, details?: string | null) {
  const houseLabel = houseKey ? (houseKey.toLowerCase() === "jundiai" ? "Jundiai" : "SCS") : null;
  const parts = [caseTypeLabel(type), houseLabel ? `para ${houseLabel}` : null, redactLegacyText(details, 140)];
  return parts.filter(Boolean).join(", ");
}

function buildServiceCaseTitle(type: ServiceCaseType) {
  return `${caseTypeLabel(type)} observacional`;
}

function buildInitialEvent(
  componentName: string,
  summary: string,
  coverageIds: CoverageId[],
  options: LegacyTimelineEventOptions = {},
) {
  return createServiceCaseTimelineEvent({
    type: "legacy_component_linked",
    at: normalizeTimestamp(options.at, options.clock),
    actor: "system",
    summary: redactLegacyText(summary, 140) ?? "Componente legado vinculado",
    details: redactLegacyText(`Legacy component linked: ${componentName}`, 160),
    coverageIds: normalizeCoverageIds(coverageIds),
    clock: options.clock,
  });
}

function buildTraceLinkedEvent(traceId: DecisionTraceId, coverageIds: CoverageId[], options: LegacyTimelineEventOptions = {}) {
  return createServiceCaseTimelineEvent({
    type: "decision_trace_linked",
    at: normalizeTimestamp(options.at, options.clock),
    actor: "system",
    summary: "Trace de decisao vinculado",
    details: `Decision trace linked: ${traceId}`,
    decisionTraceId: traceId,
    coverageIds: normalizeCoverageIds(coverageIds),
    clock: options.clock,
  });
}

function buildManagerAlertEvent(traceId: DecisionTraceId, coverageIds: CoverageId[], options: LegacyTimelineEventOptions = {}) {
  return createServiceCaseTimelineEvent({
    type: "manager_alerted",
    at: normalizeTimestamp(options.at, options.clock),
    actor: "system",
    summary: "Gerente alertado",
    details: `Decision trace linked: ${traceId}`,
    decisionTraceId: traceId,
    coverageIds: normalizeCoverageIds(coverageIds),
    clock: options.clock,
  });
}

function buildHumanHandoffEvent(traceId: DecisionTraceId, coverageIds: CoverageId[], options: LegacyTimelineEventOptions = {}) {
  return createServiceCaseTimelineEvent({
    type: "human_handoff_requested",
    at: normalizeTimestamp(options.at, options.clock),
    actor: "system",
    summary: "Handoff humano solicitado",
    details: `Decision trace linked: ${traceId}`,
    decisionTraceId: traceId,
    coverageIds: normalizeCoverageIds(coverageIds),
    clock: options.clock,
  });
}

function buildNotificationFailedEvent(traceId: DecisionTraceId, coverageIds: CoverageId[], options: LegacyTimelineEventOptions = {}) {
  return createServiceCaseTimelineEvent({
    type: "notification_failed",
    at: normalizeTimestamp(options.at, options.clock),
    actor: "system",
    summary: "Falha de notificacao observada",
    details: `Decision trace linked: ${traceId}`,
    decisionTraceId: traceId,
    notificationStatus: "failed",
    coverageIds: normalizeCoverageIds(coverageIds),
    clock: options.clock,
  });
}

function buildInternalNoteEvent(traceId: DecisionTraceId, coverageIds: CoverageId[], options: LegacyTimelineEventOptions = {}) {
  return createServiceCaseTimelineEvent({
    type: "internal_note_added",
    at: normalizeTimestamp(options.at, options.clock),
    actor: "system",
    summary: "Nota interna adicionada",
    details: `Decision trace linked: ${traceId}`,
    decisionTraceId: traceId,
    coverageIds: normalizeCoverageIds(coverageIds),
    clock: options.clock,
  });
}

function reservationTypeFromSignal(signal: LegacyReservationSignal): ServiceCaseType {
  const status = normalizeString(signal.status)?.toLowerCase() ?? "";
  if (status.includes("cancel")) return "reservation_cancel";
  if (status.includes("change") || status.includes("alter")) return "reservation_change";
  return "reservation";
}

function reservationPriorityFromSignal(signal: LegacyReservationSignal) {
  const status = normalizeString(signal.status)?.toLowerCase() ?? "";
  return status.includes("urgent") || status.includes("high") ? "high" : "normal";
}

function conversationPriorityFromIntent(intent: ConversationIntent, signal: LegacyConversationSignal) {
  const status = normalizeString(signal.status)?.toLowerCase() ?? "";
  if (status.includes("urgent") || status.includes("high")) return "high";
  if (intent === "complaint" || intent === "manager_request" || intent === "technical_issue") return "high";
  if (intent === "praise") return "normal";
  if (intent === "job_application") return "normal";
  return "normal";
}

function handoffPriority(signal: LegacyHandoffSignal) {
  const reason = normalizeString(signal.reason)?.toLowerCase() ?? "";
  return /manager|gerente|urgent|high|reclama|complaint|problema|issue/.test(reason) ? "high" : "normal";
}

function errorPriority(signal: LegacyOperationalErrorSignal) {
  const providerStatus = normalizeString(signal.providerStatus)?.toLowerCase() ?? "";
  const impact = normalizeString(signal.customerFacingImpact)?.toLowerCase() ?? "";
  return /fail|error|timeout|down|offline|disconnect|rejeit|invalid/.test(providerStatus) || /cliente|customer|user|usuario|usuário/.test(impact)
    ? "high"
    : "normal";
}

function buildConversationDraft(signal: LegacyConversationSignal) {
  const intent = normalizeString(signal.detectedIntent)?.toLowerCase() as ConversationIntent | null;
  if (!intent || !shouldCreateServiceCaseForIntent(intent)) return null;
  const type = protocolTypeFromIntent(intent);
  if (!type) return null;
  const sourceChannel = normalizeChannel(signal.channel);
  const coverageIds = normalizeCoverageIds(signal.coverageIds);
  return createServiceCaseDraft({
    type,
    title: buildServiceCaseTitle(type),
    summary: buildServiceCaseSummary(type, signal.houseKey ?? null, signal.messageText ?? null),
    customerId: signal.customerId ?? null,
    conversationId: signal.conversationId ?? null,
    sourceChannel,
    houseKey: normalizeHouseKey(signal.houseKey ?? null),
    priority: conversationPriorityFromIntent(intent, signal),
    primaryIntent: intent,
    coverageIds,
    initialTimelineEvent: buildInitialEvent("legacyConversationSignal", `Sinal legado de ${caseTypeLabel(type)} observado`, coverageIds),
  });
}

function buildReservationDraft(signal: LegacyReservationSignal) {
  if (!shouldCreateServiceCaseDraftFromLegacyReservation(signal)) return null;
  const type = reservationTypeFromSignal(signal);
  const sourceChannel = normalizeChannel(signal.sourceChannel ?? null);
  const coverageIds = normalizeCoverageIds(signal.coverageIds);
  const reservationDetails = [signal.date, signal.time, signal.partySize].filter(Boolean).join(" ");
  return createServiceCaseDraft({
    type,
    title: buildServiceCaseTitle(type),
    summary: buildServiceCaseSummary(type, signal.houseKey ?? null, reservationDetails || signal.messageText || null),
    customerId: signal.customerId ?? null,
    conversationId: signal.conversationId ?? null,
    sourceChannel,
    houseKey: normalizeHouseKey(signal.houseKey ?? null),
    priority: reservationPriorityFromSignal(signal),
    primaryIntent: type,
    coverageIds,
    initialTimelineEvent: buildInitialEvent("legacyReservationSignal", `Sinal legado de ${caseTypeLabel(type)} observado`, coverageIds),
  });
}

function buildHandoffDraft(signal: LegacyHandoffSignal) {
  if (!shouldCreateServiceCaseDraftFromLegacyHandoff(signal)) return null;
  const reason = normalizeString(signal.reason)?.toLowerCase() ?? "";
  const type: ServiceCaseType =
    signal.requestedBy === "manager" || /manager|gerente|aprova/.test(reason)
      ? "manager_request"
      : /complaint|reclama|problema|issue|error/.test(reason)
        ? "complaint"
        : "general_request";
  const sourceChannel = normalizeChannel(signal.channel);
  const coverageIds = normalizeCoverageIds(signal.coverageIds);
  return createServiceCaseDraft({
    type,
    title: buildServiceCaseTitle(type),
    summary: buildServiceCaseSummary(type, signal.houseKey ?? null, signal.messageText ?? signal.reason ?? null),
    customerId: signal.customerId ?? null,
    conversationId: signal.conversationId ?? null,
    sourceChannel,
    houseKey: normalizeHouseKey(signal.houseKey ?? null),
    priority: handoffPriority(signal),
    primaryIntent: type === "manager_request" ? "manager_request" : "human_handoff",
    coverageIds,
    initialTimelineEvent: buildInitialEvent("legacyHandoffSignal", `Sinal legado de ${caseTypeLabel(type)} observado`, coverageIds),
  });
}

function buildErrorDraft(signal: LegacyOperationalErrorSignal) {
  if (!shouldCreateServiceCaseDraftFromLegacyError(signal)) return null;
  const sourceChannel = normalizeChannel(signal.channel ?? null);
  const coverageIds = normalizeCoverageIds(signal.coverageIds);
  return createServiceCaseDraft({
    type: "technical_issue",
    title: buildServiceCaseTitle("technical_issue"),
    summary: buildServiceCaseSummary("technical_issue", signal.houseKey ?? null, signal.customerFacingImpact ?? signal.reason ?? null),
    customerId: null,
    conversationId: null,
    sourceChannel,
    houseKey: normalizeHouseKey(signal.houseKey ?? null),
    priority: errorPriority(signal),
    primaryIntent: "technical_issue",
    coverageIds,
    initialTimelineEvent: buildInitialEvent(signal.component || "legacyOperationalErrorSignal", "Sinal legado de problema tecnico observado", coverageIds),
  });
}

function shouldCreateServiceCaseDraftFromLegacyReservation(signal: LegacyReservationSignal) {
  return Boolean(
    normalizeHouseKey(signal.houseKey ?? null) ||
      normalizeString(signal.date) ||
      normalizeString(signal.time) ||
      signal.partySize != null ||
      normalizeString(signal.reservationId ?? null),
  );
}

function shouldCreateServiceCaseDraftFromLegacyHandoff(signal: LegacyHandoffSignal) {
  return Boolean(normalizeString(signal.reason) || normalizeString(signal.requestedBy));
}

function shouldCreateServiceCaseDraftFromLegacyError(signal: LegacyOperationalErrorSignal) {
  const providerStatus = normalizeString(signal.providerStatus)?.toLowerCase() ?? "";
  const impact = normalizeString(signal.customerFacingImpact)?.toLowerCase() ?? "";
  return Boolean(
    normalizeString(signal.reason) ||
      /fail|error|timeout|down|offline|disconnect|rejeit|invalid/.test(providerStatus) ||
      /cliente|customer|user|usuario|usuário/.test(impact),
  );
}

function shouldCreateDraftForConversation(signal: LegacyConversationSignal) {
  const intent = normalizeString(signal.detectedIntent)?.toLowerCase() as ConversationIntent | null;
  return Boolean(intent && shouldCreateServiceCaseForIntent(intent));
}

function buildTraceAndDraft(signal: LegacyConversationSignal | LegacyReservationSignal | LegacyHandoffSignal | LegacyOperationalErrorSignal) {
  if ("component" in signal) {
    const errorSignal = signal as LegacyOperationalErrorSignal;
    const decisionTrace = mapLegacyOperationalErrorSignalToDecisionTrace(errorSignal);
    const serviceCaseDraft = buildErrorDraft(errorSignal);
    return { decisionTrace, serviceCaseDraft, legacyComponents: [signal.component, "legacyOperationalErrorSignal"] };
  }
  if ("requestedBy" in signal) {
    const handoffSignal = signal as LegacyHandoffSignal;
    const decisionTrace = mapLegacyHandoffSignalToDecisionTrace(handoffSignal);
    const serviceCaseDraft = buildHandoffDraft(handoffSignal);
    return { decisionTrace, serviceCaseDraft, legacyComponents: ["legacyHandoffSignal"] };
  }
  if ("reservationId" in signal || "date" in signal || "time" in signal || "partySize" in signal || "sourceChannel" in signal) {
    const reservationSignal = signal as LegacyReservationSignal;
    const decisionTrace = mapLegacyReservationSignalToDecisionTrace(reservationSignal);
    const serviceCaseDraft = buildReservationDraft(reservationSignal);
    return { decisionTrace, serviceCaseDraft, legacyComponents: ["legacyReservationSignal"] };
  }
  const conversationSignal = signal as LegacyConversationSignal;
  const decisionTrace = mapLegacyConversationSignalToDecisionTrace(conversationSignal);
  const serviceCaseDraft = buildConversationDraft(conversationSignal);
  return { decisionTrace, serviceCaseDraft, legacyComponents: ["legacyConversationSignal"] };
}

function buildTimelineEvents(
  signal: LegacyInstrumentationSignal,
  decisionTrace: DecisionTrace,
  coverageIds: CoverageId[],
  options: LegacyTimelineEventOptions = {},
) {
  const events: ServiceCaseTimelineEvent[] = [];
  const baseComponent =
    "component" in signal
      ? signal.component
      : "requestedBy" in signal
        ? "legacyHandoffSignal"
        : "reservationId" in signal || "date" in signal || "time" in signal || "partySize" in signal || "sourceChannel" in signal
          ? "legacyReservationSignal"
          : "legacyConversationSignal";

  events.push(buildInitialEvent(baseComponent, "Componente legado vinculado", coverageIds, options));
  events.push(buildTraceLinkedEvent(decisionTrace.id, coverageIds, options));

  if ("requestedBy" in signal) {
    if (decisionTrace.handoffReason === "manager_required") {
      events.push(buildManagerAlertEvent(decisionTrace.id, coverageIds, options));
    } else {
      events.push(buildHumanHandoffEvent(decisionTrace.id, coverageIds, options));
    }
  }

  if ("component" in signal) {
    if (decisionTrace.fallbackReason === "provider_error") {
      events.push(buildNotificationFailedEvent(decisionTrace.id, coverageIds, options));
    } else {
      events.push(buildInternalNoteEvent(decisionTrace.id, coverageIds, options));
    }
  }

  return events;
}

function buildWarnings(
  signal: LegacyInstrumentationSignal,
  serviceCaseDraft: ServiceCaseDraft | null,
  coverageIds: CoverageId[],
) {
  const warnings = new Set<LegacyInstrumentationWarning>();
  if (coverageIds.length === 0) warnings.add("coverage_ids_missing");
  if (!serviceCaseDraft) warnings.add("signal_incomplete");
  if ("component" in signal) {
    const errorSignal = signal as LegacyOperationalErrorSignal;
    if (shouldNotifyManagerForServiceCase({
      type: "technical_issue",
      priority: errorPriority(errorSignal),
      status: "new",
      currentFlowState: "awaiting_manager",
      metadata: { requiresManager: Boolean(errorSignal.customerFacingImpact) },
    })) {
      warnings.add("missing_required_context");
    }
  }
  return Array.from(warnings);
}

export function shouldCreateServiceCaseDraftFromLegacySignal(signal: LegacyInstrumentationSignal) {
  if ("component" in signal) return shouldCreateServiceCaseDraftFromLegacyError(signal);
  if ("requestedBy" in signal) return shouldCreateServiceCaseDraftFromLegacyHandoff(signal);
  if ("reservationId" in signal || "date" in signal || "time" in signal || "partySize" in signal || "sourceChannel" in signal) {
    return shouldCreateServiceCaseDraftFromLegacyReservation(signal);
  }
  return shouldCreateDraftForConversation(signal as LegacyConversationSignal);
}

export function mapLegacyConversationSignalToServiceCaseDraft(signal: LegacyConversationSignal) {
  return buildConversationDraft(signal);
}

export function mapLegacyReservationSignalToServiceCaseDraft(signal: LegacyReservationSignal) {
  return buildReservationDraft(signal);
}

export function mapLegacyHandoffSignalToServiceCaseDraft(signal: LegacyHandoffSignal) {
  return buildHandoffDraft(signal);
}

export function mapLegacyOperationalErrorSignalToServiceCaseDraft(signal: LegacyOperationalErrorSignal) {
  return buildErrorDraft(signal);
}

export function createLegacyLinkedTimelineEvent(
  componentName: string,
  summary: string,
  coverageIds: CoverageId[],
  options: LegacyTimelineEventOptions = {},
) {
  return buildInitialEvent(componentName, summary, coverageIds, options);
}

export function buildLegacyInstrumentationResult(input: LegacyInstrumentationInput): LegacyInstrumentationResult {
  const signal = input.signal;
  const { decisionTrace, serviceCaseDraft, legacyComponents } = buildTraceAndDraft(signal);
  const coverageIds = serviceCaseDraft?.coverageIds ?? decisionTrace.coverageIds ?? [];
  const timelineEvents = serviceCaseDraft ? buildTimelineEvents(signal, decisionTrace, coverageIds, input) : null;
  const warnings = buildWarnings(signal, serviceCaseDraft, coverageIds);

  return {
    decisionTrace: redactDecisionTraceForLog(decisionTrace),
    serviceCaseDraft,
    timelineEvents,
    warnings,
    legacyComponents,
  };
}

export type { LegacyInstrumentationResult, LegacyInstrumentationInput };
