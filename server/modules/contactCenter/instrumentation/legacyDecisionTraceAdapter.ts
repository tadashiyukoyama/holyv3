import {
  AI_RESPONSE_MODES,
  CONTACT_CENTER_CHANNELS,
  CONVERSATION_INTENTS,
  CONVERSATION_OWNERS,
  GENERAL_CONVERSATION_FLOW_STATES,
  JOB_APPLICATION_CONVERSATION_FLOW_STATES,
  RESERVATION_CONVERSATION_FLOW_STATES,
  COMPLAINT_CONVERSATION_FLOW_STATES,
  type AIResponseMode,
  type ChannelCode,
  type ConversationFlowState,
  type ConversationIntent,
  type ConversationOwner,
  type CoverageId,
  type FieldCandidate,
  type ManagerAction,
} from "../../../../shared/contactCenter";
import {
  createDecisionTrace,
  type DecisionTrace,
  type AmbiguityFlag,
  type HandoffReason,
  type NextBestAction,
} from "../../../../shared/contactCenterTrace";
import type {
  LegacyConversationSignal,
  LegacyHandoffSignal,
  LegacyInstrumentationWarning,
  LegacyOperationalErrorSignal,
  LegacyReservationSignal,
} from "./legacyInstrumentationTypes";
import type { OperationalHouseKey } from "../../../../shared/operationalConfig";

const KNOWN_HOUSE_KEYS = ["jundiai", "scs"] as const;
const PHONE_RE = /(?:\+?55\s*)?(?:\(?\d{2}\)?[\s-]*)?\d{4,5}[\s-]?\d{4}\b/;
const AMBIGUOUS_EIGHT_RE = /\b8\b/;

type LegacySignalMetadata = Record<string, unknown> | null | undefined;

function normalizeString(value?: string | null) {
  const next = value?.trim() ?? "";
  return next.length ? next : null;
}

function normalizeTimestamp(value?: string | Date | number | null) {
  const candidate = value ?? new Date();
  const date = candidate instanceof Date ? candidate : new Date(candidate);
  if (Number.isNaN(date.getTime())) return new Date().toISOString();
  return date.toISOString();
}

function isKnownChannel(value: string): value is ChannelCode {
  return CONTACT_CENTER_CHANNELS.includes(value as ChannelCode);
}

function isKnownIntent(value: string): value is ConversationIntent {
  return CONVERSATION_INTENTS.includes(value as ConversationIntent);
}

function isKnownOwner(value: string): value is ConversationOwner {
  return CONVERSATION_OWNERS.includes(value as ConversationOwner);
}

function isKnownFlowState(value: string): value is ConversationFlowState {
  return [
    ...GENERAL_CONVERSATION_FLOW_STATES,
    ...RESERVATION_CONVERSATION_FLOW_STATES,
    ...COMPLAINT_CONVERSATION_FLOW_STATES,
    ...JOB_APPLICATION_CONVERSATION_FLOW_STATES,
  ].some(state => state === value);
}

function isKnownHouseKey(value: string): value is OperationalHouseKey {
  return KNOWN_HOUSE_KEYS.includes(value.toLowerCase() as (typeof KNOWN_HOUSE_KEYS)[number]);
}

function resolveHouseKey(value?: string | null): OperationalHouseKey | null {
  const next = normalizeString(value);
  if (!next) return null;
  return isKnownHouseKey(next) ? (next.toLowerCase() as OperationalHouseKey) : null;
}

function readMetadataString(metadata: LegacySignalMetadata, keys: string[]) {
  if (!metadata) return null;
  for (const key of keys) {
    const value = metadata[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function readMetadataBool(metadata: LegacySignalMetadata, keys: string[]) {
  if (!metadata) return false;
  for (const key of keys) {
    const value = metadata[key];
    if (typeof value === "boolean") return value;
    if (typeof value === "string") {
      const normalized = value.trim().toLowerCase();
      if (["true", "1", "yes", "sim"].includes(normalized)) return true;
      if (["false", "0", "no", "nao", "não"].includes(normalized)) return false;
    }
  }
  return false;
}

function readMetadataNumber(metadata: LegacySignalMetadata, keys: string[]) {
  if (!metadata) return null;
  for (const key of keys) {
    const value = metadata[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function normalizeCoverageIds(ids?: CoverageId[] | null, warnings: LegacyInstrumentationWarning[] = []) {
  if (!Array.isArray(ids) || ids.length === 0) {
    warnings.push("coverage_ids_missing");
    return [] as CoverageId[];
  }
  return ids.filter((id): id is CoverageId => typeof id === "string" && id.length > 0);
}

function resolveChannel(value: string | null | undefined, fallback: ChannelCode, warnings: LegacyInstrumentationWarning[]) {
  const next = normalizeString(value);
  if (!next) {
    warnings.push("channel_unknown");
    return fallback;
  }
  if (isKnownChannel(next)) return next;
  warnings.push("channel_unknown");
  return fallback;
}

function resolveResponseMode(metadata: LegacySignalMetadata, warnings: LegacyInstrumentationWarning[]) {
  const raw = readMetadataString(metadata, ["responseMode", "response_mode", "aiResponseMode", "ai_response_mode", "mode", "aiMode"]);
  const normalized = raw?.toLowerCase() ?? null;
  if (normalized && AI_RESPONSE_MODES.includes(normalized as AIResponseMode)) {
    return normalized as AIResponseMode;
  }
  warnings.push("response_mode_unknown");
  return "deterministic" as const;
}

function resolveIntent(value: string | null | undefined, warnings: LegacyInstrumentationWarning[]) {
  const next = normalizeString(value);
  if (next && isKnownIntent(next)) return next;
  warnings.push("intent_unknown");
  return "unknown" as const;
}

function resolveConversationOwner(
  status: string | null | undefined,
  ownerHint: string | null | undefined,
  direction: string | null | undefined,
  warnings: LegacyInstrumentationWarning[],
) {
  const normalizedStatus = normalizeString(status)?.toLowerCase() ?? "";
  if (normalizedStatus.includes("manager")) return "manager" as const;
  if (normalizedStatus.includes("needs_human") || normalizedStatus.includes("awaiting_human") || normalizedStatus.includes("human")) {
    return "human" as const;
  }

  const normalizedOwner = normalizeString(ownerHint)?.toLowerCase() ?? "";
  if (normalizedOwner && isKnownOwner(normalizedOwner)) return normalizedOwner;

  if (normalizeString(direction)?.toLowerCase() === "internal") return "system" as const;
  warnings.push("signal_incomplete");
  return "ai" as const;
}

function detectPhone(messageText?: string | null) {
  const text = normalizeString(messageText);
  if (!text) return null;
  return text.match(PHONE_RE)?.[0] ?? null;
}

function detectEightAmbiguity(messageText?: string | null) {
  const text = normalizeString(messageText)?.toLowerCase();
  if (!text || !AMBIGUOUS_EIGHT_RE.test(text)) return null;
  const mentionsParty = /\b(pessoa|pessoas|mesa|lugares|cadeira|cadeiras|grupo)\b/.test(text);
  const mentionsTime = /\b(h|hora|horas|horario|horário|noite|manha|manhã|tarde|am|pm|:)\b/.test(text);
  if (mentionsParty && !mentionsTime) return "ambiguous_party_size" as const;
  return "ambiguous_time" as const;
}

function detectUnclearMessage(messageText?: string | null) {
  const text = normalizeString(messageText)?.toLowerCase();
  if (!text) return false;
  return text.length <= 3 || /^(ok|sim|nao|não|talvez|sei la|sei lá|blz|\?)$/.test(text);
}

function buildConversationFieldCandidates(signal: LegacyConversationSignal, channel: ChannelCode, intent: ConversationIntent) {
  const candidates: FieldCandidate[] = [
    {
      field: "channel",
      value: channel,
      confidence: 1,
      evidence: `legacy channel ${signal.channel}`,
      source: "legacyConversationSignal",
      needsConfirmation: false,
      validationStatus: "valid",
    },
  ];

  const houseKey = resolveHouseKey(signal.houseKey ?? null);
  if (houseKey) {
    candidates.push({
      field: "houseKey",
      value: houseKey,
      confidence: 0.95,
      evidence: `legacy house ${houseKey}`,
      source: "legacyConversationSignal",
      needsConfirmation: false,
      validationStatus: "valid",
    });
  }

  if (intent !== "unknown") {
    candidates.push({
      field: "requestType",
      value: intent,
      confidence: 0.88,
      evidence: `legacy intent ${intent}`,
      source: "legacyConversationSignal",
      needsConfirmation: false,
      validationStatus: "valid",
    });
  }

  const phone = detectPhone(signal.messageText);
  if (phone) {
    candidates.push({
      field: "phone",
      value: phone,
      confidence: 0.93,
      evidence: phone,
      source: "legacyConversationSignal",
      needsConfirmation: false,
      validationStatus: "valid",
    });
  }

  const eightAmbiguity = detectEightAmbiguity(signal.messageText);
  if (eightAmbiguity) {
    candidates.push({
      field: eightAmbiguity === "ambiguous_party_size" ? "partySize" : "time",
      value: 8,
      confidence: 0.4,
      evidence: signal.messageText?.trim() ?? "8",
      source: "legacyConversationSignal",
      needsConfirmation: true,
      validationStatus: "ambiguous",
      reason: "numero ambíguo no sinal legado",
    });
  }

  return candidates;
}

function buildReservationFieldCandidates(signal: LegacyReservationSignal, channel: ChannelCode) {
  const candidates: FieldCandidate[] = [
    {
      field: "channel",
      value: channel,
      confidence: 1,
      evidence: `legacy reservation channel ${channel}`,
      source: "legacyReservationSignal",
      needsConfirmation: false,
      validationStatus: "valid",
    },
  ];

  const houseKey = resolveHouseKey(signal.houseKey ?? null);
  if (houseKey) {
    candidates.push({
      field: "houseKey",
      value: houseKey,
      confidence: 0.96,
      evidence: `legacy reservation house ${houseKey}`,
      source: "legacyReservationSignal",
      needsConfirmation: false,
      validationStatus: "valid",
    });
  }

  if (normalizeString(signal.date)) {
    candidates.push({
      field: "date",
      value: normalizeString(signal.date),
      confidence: 0.94,
      evidence: `legacy date ${signal.date}`,
      source: "legacyReservationSignal",
      needsConfirmation: false,
      validationStatus: "valid",
    });
  }

  if (normalizeString(signal.time)) {
    candidates.push({
      field: "time",
      value: normalizeString(signal.time),
      confidence: 0.94,
      evidence: `legacy time ${signal.time}`,
      source: "legacyReservationSignal",
      needsConfirmation: false,
      validationStatus: "valid",
    });
  }

  if (signal.partySize != null && signal.partySize !== "") {
    const numeric = Number(signal.partySize);
    candidates.push({
      field: "partySize",
      value: Number.isFinite(numeric) ? numeric : signal.partySize,
      confidence: Number.isFinite(numeric) ? 0.9 : 0.5,
      evidence: `legacy party ${signal.partySize}`,
      source: "legacyReservationSignal",
      needsConfirmation: !Number.isFinite(numeric),
      validationStatus: Number.isFinite(numeric) ? "valid" : "ambiguous",
      reason: Number.isFinite(numeric) ? null : "quantidade ambígua no sinal legado",
    });
  }

  return candidates;
}

function buildHandoffFieldCandidates(signal: LegacyHandoffSignal, channel: ChannelCode) {
  const candidates: FieldCandidate[] = [
    {
      field: "channel",
      value: channel,
      confidence: 1,
      evidence: `legacy handoff channel ${signal.channel}`,
      source: "legacyHandoffSignal",
      needsConfirmation: false,
      validationStatus: "valid",
    },
  ];

  const houseKey = resolveHouseKey(signal.houseKey ?? null);
  if (houseKey) {
    candidates.push({
      field: "houseKey",
      value: houseKey,
      confidence: 0.9,
      evidence: `legacy handoff house ${houseKey}`,
      source: "legacyHandoffSignal",
      needsConfirmation: false,
      validationStatus: "valid",
    });
  }

  if (normalizeString(signal.reason)) {
    candidates.push({
      field: "requestType",
      value: normalizeString(signal.reason),
      confidence: 0.72,
      evidence: signal.reason!,
      source: "legacyHandoffSignal",
      needsConfirmation: true,
      validationStatus: "candidate",
      reason: "motivo de handoff legado",
    });
  }

  return candidates;
}

function buildErrorFieldCandidates(signal: LegacyOperationalErrorSignal, channel: ChannelCode) {
  const candidates: FieldCandidate[] = [
    {
      field: "channel",
      value: channel,
      confidence: 1,
      evidence: `legacy error channel ${signal.channel ?? "unknown"}`,
      source: "legacyOperationalErrorSignal",
      needsConfirmation: false,
      validationStatus: "valid",
    },
  ];

  const houseKey = resolveHouseKey(signal.houseKey ?? null);
  if (houseKey) {
    candidates.push({
      field: "houseKey",
      value: houseKey,
      confidence: 0.9,
      evidence: `legacy error house ${houseKey}`,
      source: "legacyOperationalErrorSignal",
      needsConfirmation: false,
      validationStatus: "valid",
    });
  }

  if (normalizeString(signal.reason)) {
    candidates.push({
      field: "requestType",
      value: normalizeString(signal.reason),
      confidence: 0.68,
      evidence: signal.reason!,
      source: "legacyOperationalErrorSignal",
      needsConfirmation: true,
      validationStatus: "candidate",
      reason: "motivo operacional legado",
    });
  }

  return candidates;
}

function buildConversationAmbiguityFlags(
  signal: LegacyConversationSignal,
  confidence: number,
  houseKey: OperationalHouseKey | null,
  warnings: LegacyInstrumentationWarning[],
): AmbiguityFlag[] {
  const flags = new Set<AmbiguityFlag>();
  if (confidence < 0.7) flags.add("low_confidence_intent");
  if (resolveIntent(signal.detectedIntent ?? null, [] as LegacyInstrumentationWarning[]) === "reservation" && !houseKey) {
    flags.add("missing_house");
  }
  const eightAmbiguity = detectEightAmbiguity(signal.messageText);
  if (eightAmbiguity) flags.add(eightAmbiguity);
  if (readMetadataBool(signal.metadata, ["customerChangedContext", "contextChanged", "changedContext"])) {
    flags.add("customer_changed_context");
  }
  const previousHouse = resolveHouseKey(readMetadataString(signal.metadata, ["previousHouseKey", "previous_house_key", "fromHouseKey", "from_house_key"]) ?? null);
  if (previousHouse && houseKey && previousHouse !== houseKey) {
    flags.add("conflicting_house");
  }
  if (readMetadataBool(signal.metadata, ["channelIdentityConflict", "conflictingChannelIdentity"])) {
    flags.add("conflicting_channel_identity");
  }
  if (detectUnclearMessage(signal.messageText)) flags.add("customer_message_unclear");
  if (!signal.coverageIds || signal.coverageIds.length === 0) warnings.push("coverage_ids_missing");
  return Array.from(flags);
}

function buildReservationAmbiguityFlags(signal: LegacyReservationSignal, warnings: LegacyInstrumentationWarning[]) {
  const flags = new Set<AmbiguityFlag>();
  if (!resolveHouseKey(signal.houseKey ?? null)) flags.add("missing_house");
  if (signal.partySize != null && signal.partySize !== "" && !Number.isFinite(Number(signal.partySize))) {
    flags.add("ambiguous_party_size");
  }
  if (signal.time && /\b8\b/.test(signal.time)) flags.add("ambiguous_time");
  if (signal.date && /\b8\b/.test(signal.date)) flags.add("ambiguous_date");
  if (!signal.coverageIds || signal.coverageIds.length === 0) warnings.push("coverage_ids_missing");
  return Array.from(flags);
}

function buildHandoffAmbiguityFlags(signal: LegacyHandoffSignal, warnings: LegacyInstrumentationWarning[]) {
  const flags = new Set<AmbiguityFlag>();
  if (!normalizeString(signal.reason)) flags.add("customer_message_unclear");
  if (!resolveHouseKey(signal.houseKey ?? null) && /reserva|evento|fila|pedido/i.test(normalizeString(signal.reason) ?? "")) {
    flags.add("missing_house");
  }
  if (!signal.coverageIds || signal.coverageIds.length === 0) warnings.push("coverage_ids_missing");
  return Array.from(flags);
}

function buildErrorAmbiguityFlags(signal: LegacyOperationalErrorSignal, warnings: LegacyInstrumentationWarning[]) {
  const flags = new Set<AmbiguityFlag>();
  if (!normalizeString(signal.reason)) flags.add("customer_message_unclear");
  if (!signal.coverageIds || signal.coverageIds.length === 0) warnings.push("coverage_ids_missing");
  return Array.from(flags);
}

function resolveConversationFlowState(
  intent: ConversationIntent,
  status: string | null | undefined,
  houseKey: OperationalHouseKey | null,
) {
  const normalized = normalizeString(status)?.toLowerCase() ?? "";
  if (normalized.includes("manager")) return "awaiting_manager" as const;
  if (normalized.includes("human")) return "awaiting_human" as const;
  if (intent === "reservation") {
    return houseKey ? "validating_availability" : "collecting_house";
  }
  if (intent === "complaint") return "detecting_complaint";
  if (intent === "job_application") return "collecting_area";
  if (intent === "manager_request" || intent === "human_handoff") return "awaiting_manager";
  return "collecting_context";
}

function resolveReservationFlowState(signal: LegacyReservationSignal) {
  return resolveHouseKey(signal.houseKey ?? null) ? "validating_availability" : "collecting_house";
}

function resolveHandoffFlowState(signal: LegacyHandoffSignal) {
  const reason = normalizeString(signal.reason)?.toLowerCase() ?? "";
  if (normalizeString(signal.requestedBy)?.toLowerCase() === "manager" || /manager|gerente/.test(reason)) return "awaiting_manager" as const;
  return "awaiting_human" as const;
}

function resolveErrorFlowState(signal: LegacyOperationalErrorSignal) {
  return normalizeString(signal.customerFacingImpact) ? "awaiting_manager" : "awaiting_human";
}

function resolveConversationConfidence(signal: LegacyConversationSignal, intent: ConversationIntent, warnings: LegacyInstrumentationWarning[]) {
  const explicit = Number(signal.confidence);
  if (Number.isFinite(explicit)) return Math.max(0, Math.min(1, explicit));
  if (intent === "unknown") return 0.55;
  if (intent === "reservation") return signal.houseKey ? 0.9 : 0.72;
  if (intent === "complaint" || intent === "manager_request" || intent === "technical_issue") return 0.78;
  if (intent === "job_application") return 0.76;
  if (warnings.includes("response_mode_unknown")) return 0.68;
  return 0.74;
}

function resolveConversationHandoffReason(
  signal: LegacyConversationSignal,
  intent: ConversationIntent,
  owner: ConversationOwner,
  metadata: LegacySignalMetadata,
): HandoffReason | null {
  if (readMetadataBool(metadata, ["customerRequestedHuman", "customer_requested_human"])) return "customer_requested_human";
  if (readMetadataBool(metadata, ["managerRequired", "manager_required"])) return "manager_required";
  const status = normalizeString(signal.status)?.toLowerCase() ?? "";
  if (status.includes("manager")) return "manager_required";
  if (status.includes("human")) return "customer_requested_human";
  if (owner === "human" && intent !== "manager_request") return "customer_requested_human";
  if (intent === "complaint") return "complaint_detected";
  if (intent === "manager_request") return "manager_required";
  if (readMetadataBool(metadata, ["unsafeAction", "unsafe_action", "unsafe"])) return "unsafe_to_automate";
  if (readMetadataBool(metadata, ["channelDeliveryIssue", "channel_delivery_issue"])) return "channel_delivery_issue";
  if (Number.isFinite(signal.confidence ?? NaN) && Number(signal.confidence) < 0.7) return "low_confidence";
  return null;
}

function resolveConversationManagerAction(
  intent: ConversationIntent,
  handoffReason: HandoffReason | null,
): ManagerAction | null {
  if (!handoffReason) return null;
  if (handoffReason === "manager_required" || intent === "manager_request") return "assume_conversation";
  if (handoffReason === "complaint_detected") return "consult_protocol";
  return null;
}

function resolveConversationFallbackReason(
  intent: ConversationIntent,
  confidence: number,
  ambiguityFlags: AmbiguityFlag[],
  metadata: LegacySignalMetadata,
) {
  if (readMetadataBool(metadata, ["unsafeAction", "unsafe_action", "unsafe"])) return "unsafe_action" as const;
  if (readMetadataBool(metadata, ["providerError", "provider_error", "providerFailure"])) return "provider_error" as const;
  if (confidence < 0.7 && ambiguityFlags.length === 0) return "ai_low_confidence" as const;
  if (intent === "unknown" || ambiguityFlags.length > 0) return "missing_required_context" as const;
  return null;
}

function resolveReservationFallbackReason(ambiguityFlags: AmbiguityFlag[], hasRequiredFields: boolean) {
  if (!hasRequiredFields || ambiguityFlags.length > 0) return "missing_required_context" as const;
  return null;
}

function resolveHandoffFallbackReason(signal: LegacyHandoffSignal) {
  const reason = normalizeString(signal.reason)?.toLowerCase() ?? "";
  if (!reason) return "missing_required_context" as const;
  if (/unsafe|risky|policy|bloque|segur/.test(reason)) return "policy_blocked" as const;
  return null;
}

function resolveErrorFallbackReason(signal: LegacyOperationalErrorSignal) {
  const providerStatus = normalizeString(signal.providerStatus)?.toLowerCase() ?? "";
  if (/fail|error|timeout|down|offline|disconnect|rejeit|invalid/.test(providerStatus)) return "provider_error" as const;
  if (normalizeString(signal.customerFacingImpact)) return "missing_required_context" as const;
  return "unknown" as const;
}

function resolveConversationNextBestAction(
  intent: ConversationIntent,
  ambiguityFlags: AmbiguityFlag[],
  confidence: number,
  handoffReason: HandoffReason | null,
  managerAction: ManagerAction | null,
  signal: LegacyConversationSignal,
) {
  if (handoffReason === "manager_required" || managerAction === "assume_conversation") return "notify_manager" as const;
  if (handoffReason === "customer_requested_human" || handoffReason === "low_confidence") return "notify_human" as const;
  if (ambiguityFlags.length > 0 || confidence < 0.7 || intent === "unknown") {
    return ambiguityFlags.includes("missing_house") || ambiguityFlags.includes("missing_phone") || ambiguityFlags.includes("conflicting_house")
      ? "confirm_field"
      : "ask_clarification";
  }
  if (intent === "reservation") {
    const hasRequired = Boolean(resolveHouseKey(signal.houseKey ?? null) && normalizeString(signal.messageText));
    return hasRequired ? "validate_reservation_window" : "confirm_field";
  }
  if (intent === "technical_issue") return "create_service_case";
  return "reply_with_answer";
}

function resolveReservationNextBestAction(ambiguityFlags: AmbiguityFlag[], hasRequiredFields: boolean) {
  if (ambiguityFlags.length > 0) {
    return ambiguityFlags.includes("missing_house") || ambiguityFlags.includes("ambiguous_party_size") ? "confirm_field" : "ask_clarification";
  }
  if (hasRequiredFields) return "validate_reservation_window";
  return "ask_clarification";
}

function resolveHandoffNextBestAction(handoffReason: HandoffReason | null) {
  if (handoffReason === "manager_required") return "notify_manager" as const;
  return "notify_human" as const;
}

function resolveErrorNextBestAction(signal: LegacyOperationalErrorSignal) {
  const providerStatus = normalizeString(signal.providerStatus)?.toLowerCase() ?? "";
  if (/fail|error|timeout|down|offline|disconnect|rejeit|invalid/.test(providerStatus)) {
    return normalizeString(signal.customerFacingImpact) ? "notify_manager" : "fallback_reply";
  }
  if (normalizeString(signal.customerFacingImpact)) return "notify_manager";
  return "fallback_reply";
}

function buildTraceNotes(warnings: LegacyInstrumentationWarning[]) {
  return warnings.length ? warnings.join("; ") : null;
}

function buildConversationTrace(signal: LegacyConversationSignal) {
  const warnings: LegacyInstrumentationWarning[] = [];
  const metadata = signal.metadata ?? null;
  const channel = resolveChannel(signal.channel, "site_chat", warnings);
  const intent = resolveIntent(signal.detectedIntent ?? null, warnings);
  const houseKey = resolveHouseKey(signal.houseKey ?? null);
  const owner = resolveConversationOwner(signal.status ?? null, signal.ownerHint ?? null, signal.messageDirection ?? null, warnings);
  const responseMode = resolveResponseMode(metadata, warnings);
  const fieldCandidates = buildConversationFieldCandidates(signal, channel, intent);
  const coverageIds = normalizeCoverageIds(signal.coverageIds, warnings);
  const confidence = resolveConversationConfidence(signal, intent, warnings);
  const ambiguityFlags = buildConversationAmbiguityFlags(signal, confidence, houseKey, warnings);
  const handoffReason = resolveConversationHandoffReason(signal, intent, owner, metadata);
  const managerAction = resolveConversationManagerAction(intent, handoffReason);
  const nextBestAction = resolveConversationNextBestAction(intent, ambiguityFlags, confidence, handoffReason, managerAction, signal);
  const fallbackReason = resolveConversationFallbackReason(intent, confidence, ambiguityFlags, metadata);
  const flowState = resolveConversationFlowState(intent, signal.flowStateHint ?? null, houseKey);

  return {
    warnings,
    trace: createDecisionTrace({
      conversationId: signal.conversationId ?? null,
      customerId: signal.customerId ?? null,
      channel,
      channelInstanceKey: signal.channelInstanceKey ?? null,
      houseKey,
      owner,
      responseMode,
      primaryIntent: intent,
      confidence,
      flowState,
      fieldCandidates,
      ambiguityFlags,
      nextBestAction,
      fallbackReason,
      handoffReason,
      managerAction,
      coverageIds,
      notes: buildTraceNotes(warnings),
    }),
  };
}

function buildReservationTrace(signal: LegacyReservationSignal) {
  const warnings: LegacyInstrumentationWarning[] = [];
  const channel = resolveChannel(signal.sourceChannel ?? null, "site_chat", warnings);
  const houseKey = resolveHouseKey(signal.houseKey ?? null);
  if (!houseKey) warnings.push("missing_house");
  const fieldCandidates = buildReservationFieldCandidates(signal, channel);
  const coverageIds = normalizeCoverageIds(signal.coverageIds, warnings);
  const hasRequiredFields = Boolean(houseKey && normalizeString(signal.date) && normalizeString(signal.time) && signal.partySize != null && signal.partySize !== "");
  const ambiguityFlags = buildReservationAmbiguityFlags(signal, warnings);
  const confidence = hasRequiredFields ? 0.92 : houseKey ? 0.78 : 0.62;
  const nextBestAction = resolveReservationNextBestAction(ambiguityFlags, hasRequiredFields);
  const fallbackReason = resolveReservationFallbackReason(ambiguityFlags, hasRequiredFields);
  const flowState = resolveReservationFlowState(signal);

  return {
    warnings,
    trace: createDecisionTrace({
      conversationId: signal.conversationId ?? null,
      customerId: signal.customerId ?? null,
      channel,
      channelInstanceKey: null,
      houseKey,
      owner: "ai",
      responseMode: "deterministic",
      primaryIntent: "reservation",
      confidence,
      flowState,
      fieldCandidates,
      ambiguityFlags,
      nextBestAction,
      fallbackReason,
      handoffReason: null,
      managerAction: null,
      coverageIds,
      notes: buildTraceNotes(warnings),
    }),
  };
}

function buildHandoffTrace(signal: LegacyHandoffSignal) {
  const warnings: LegacyInstrumentationWarning[] = [];
  const requestedBy = normalizeString(signal.requestedBy)?.toLowerCase();
  const reason = normalizeString(signal.reason);
  const channel = resolveChannel(signal.channel, requestedBy === "manager" ? "telegram_manager" : "site_chat", warnings);
  const houseKey = resolveHouseKey(signal.houseKey ?? null);
  const coverageIds = normalizeCoverageIds(signal.coverageIds, warnings);
  const managerRequired = requestedBy === "manager" || /manager|gerente|aprova/i.test(reason ?? "");
  const handoffReason: HandoffReason | null = managerRequired
    ? "manager_required"
    : requestedBy === "customer" || requestedBy === "human" || /human|atendente|humano/.test(reason ?? "")
      ? "customer_requested_human"
      : reason
        ? "low_confidence"
        : "operational_question_unconfirmed";
  const owner: ConversationOwner = managerRequired ? "manager" : "human";
  const confidence = managerRequired ? 0.84 : 0.76;
  const fieldCandidates = buildHandoffFieldCandidates(signal, channel);
  const ambiguityFlags = buildHandoffAmbiguityFlags(signal, warnings);
  const nextBestAction = resolveHandoffNextBestAction(handoffReason);
  const fallbackReason = resolveHandoffFallbackReason(signal);
  const flowState = resolveHandoffFlowState(signal);
  const managerAction: ManagerAction | null = managerRequired ? "assume_conversation" : null;

  return {
    warnings,
    trace: createDecisionTrace({
      conversationId: signal.conversationId ?? null,
      customerId: signal.customerId ?? null,
      channel,
      channelInstanceKey: null,
      houseKey,
      owner,
      responseMode: "deterministic",
      primaryIntent: managerRequired ? "manager_request" : "human_handoff",
      confidence,
      flowState,
      fieldCandidates,
      ambiguityFlags,
      nextBestAction,
      fallbackReason,
      handoffReason,
      managerAction,
      coverageIds,
      notes: buildTraceNotes(warnings),
    }),
  };
}

function buildErrorTrace(signal: LegacyOperationalErrorSignal) {
  const warnings: LegacyInstrumentationWarning[] = [];
  const providerStatus = normalizeString(signal.providerStatus);
  const customerFacingImpact = normalizeString(signal.customerFacingImpact);
  const channel = resolveChannel(signal.channel ?? null, customerFacingImpact ? "site_chat" : "telegram_manager", warnings);
  const houseKey = resolveHouseKey(signal.houseKey ?? null);
  const coverageIds = normalizeCoverageIds(signal.coverageIds, warnings);
  const fallbackReason = resolveErrorFallbackReason(signal);
  const nextBestAction = resolveErrorNextBestAction(signal);
  const handoffReason: HandoffReason | null = customerFacingImpact ? "channel_delivery_issue" : fallbackReason === "provider_error" ? "operational_question_unconfirmed" : null;
  const managerAction: ManagerAction | null = customerFacingImpact ? "consult_protocol" : "assume_conversation";
  const confidence = customerFacingImpact || providerStatus ? 0.83 : 0.66;
  const fieldCandidates = buildErrorFieldCandidates(signal, channel);
  const ambiguityFlags = buildErrorAmbiguityFlags(signal, warnings);
  const flowState = resolveErrorFlowState(signal);
  const responseMode: AIResponseMode = fallbackReason === "provider_error" ? "fallback" : "deterministic";
  const owner: ConversationOwner = customerFacingImpact ? "manager" : "system";

  return {
    warnings,
    trace: createDecisionTrace({
      conversationId: null,
      customerId: null,
      channel,
      channelInstanceKey: null,
      houseKey,
      owner,
      responseMode,
      primaryIntent: "technical_issue",
      confidence,
      flowState,
      fieldCandidates,
      ambiguityFlags,
      nextBestAction,
      fallbackReason,
      handoffReason,
      managerAction,
      coverageIds,
      notes: buildTraceNotes(warnings),
    }),
  };
}

export function mapLegacyConversationSignalToDecisionTrace(signal: LegacyConversationSignal) {
  return buildConversationTrace(signal).trace;
}

export function mapLegacyReservationSignalToDecisionTrace(signal: LegacyReservationSignal) {
  return buildReservationTrace(signal).trace;
}

export function mapLegacyHandoffSignalToDecisionTrace(signal: LegacyHandoffSignal) {
  return buildHandoffTrace(signal).trace;
}

export function mapLegacyOperationalErrorSignalToDecisionTrace(signal: LegacyOperationalErrorSignal) {
  return buildErrorTrace(signal).trace;
}
