import type { PublicAssistantAction, PublicAssistantIntent } from "./assistantBrain";
import type { HouseKey } from "./houseDirectory";
import type { PublicServiceSector } from "./serviceTaxonomy";
import type { ReplyLanguage } from "./conversationHelpers";

export const CONVERSATION_DIALOG_STATE_KEY = "conversation_state";

const RUNTIME_METADATA_KEYS = [
  "selectedHouseKey",
  "houseKey",
  "publicHouseKey",
  "house",
  "unit",
  "serviceSector",
  "servicePriority",
  "handoffRequestedAt",
  "handoffAutoReleasedAt",
  "handoffAutoReleaseReason",
  "handbackAt",
  "handbackReason",
  "lastReservationBridgeAt",
  "lastReservationBridgeSummary",
  "lastReservationBridgeId",
  "lastReservationBridgeRoomId",
  "lastReservationBridgeHouseLabel",
  "lastReservationBridgeRequestedDate",
  "lastReservationBridgeRequestedTime",
] as const;

export type ConversationDialogState = {
  version: 1;
  houseKey: HouseKey | null;
  serviceSector: PublicServiceSector | null;
  preferredLanguage: ReplyLanguage | null;
  intentStates?: Partial<Record<ConversationIntentKey, ConversationIntentState>>;
  lastIntent: PublicAssistantIntent | null;
  lastAction: PublicAssistantAction | null;
  lastGreetingAt: string | null;
  lastAssistantAt: string | null;
  lastUserAt: string | null;
  lastReservationStep: string | null;
  lastReservationDate: string | null;
  lastReservationTime: string | null;
  lastUpdatedAt: string | null;
};

export type ConversationIntentKey =
  | "reservation"
  | "menu"
  | "hours"
  | "location"
  | "events"
  | "jobs"
  | "human_handoff"
  | "service"
  | "general"
  | "faq"
  | "other";

export type ConversationIntentState = {
  status: "idle" | "active" | "paused" | "completed" | "cancelled";
  updatedAt: string;
  expiresAt: string | null;
  summary: string | null;
};

type ConversationMessageLike = {
  direction?: string;
  role?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function toNullableString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function toNullableHouseKey(value: unknown): HouseKey | null {
  if (value === "brewery" || value === "jundiai" || value === "scs") return value;
  return null;
}

function toNullableServiceSector(value: unknown): PublicServiceSector | null {
  if (
    value === "reservation" ||
    value === "complaint" ||
    value === "suggestion" ||
    value === "financial" ||
    value === "purchases" ||
    value === "commercial" ||
    value === "human" ||
    value === "general"
  ) {
    return value;
  }
  return null;
}

function toNullableAction(value: unknown): PublicAssistantAction | null {
  if (value === "reply" || value === "clarify" || value === "handoff" || value === "reservation_create" || value === "reservation_continue" || value === "reservation_cancel") {
    return value;
  }
  return null;
}

function toNullableIntent(value: unknown): PublicAssistantIntent | null {
  if (value === "reservation" || value === "hours" || value === "location" || value === "menu" || value === "events" || value === "human_handoff" || value === "faq" || value === "other") {
    return value;
  }
  return null;
}

function toNullableReplyLanguage(value: unknown): ReplyLanguage | null {
  if (value === "pt" || value === "en") return value;
  return null;
}

function toIntentStates(value: unknown): ConversationDialogState["intentStates"] {
  if (!isRecord(value)) return {};
  const result: NonNullable<ConversationDialogState["intentStates"]> = {};
  for (const [key, rawState] of Object.entries(value)) {
    if (
      key !== "reservation" &&
      key !== "menu" &&
      key !== "hours" &&
      key !== "location" &&
      key !== "events" &&
      key !== "jobs" &&
      key !== "human_handoff" &&
      key !== "service" &&
      key !== "general" &&
      key !== "faq" &&
      key !== "other"
    ) {
      continue;
    }
    if (!isRecord(rawState)) continue;
    const status = rawState.status;
    if (status !== "idle" && status !== "active" && status !== "paused" && status !== "completed" && status !== "cancelled") {
      continue;
    }
    result[key] = {
      status,
      updatedAt: toNullableString(rawState.updatedAt) ?? new Date(0).toISOString(),
      expiresAt: toNullableString(rawState.expiresAt),
      summary: toNullableString(rawState.summary),
    };
  }
  return result;
}

function buildDefaultConversationDialogState(): ConversationDialogState {
  return {
    version: 1,
    houseKey: null,
    serviceSector: null,
    preferredLanguage: null,
    intentStates: {},
    lastIntent: null,
    lastAction: null,
    lastGreetingAt: null,
    lastAssistantAt: null,
    lastUserAt: null,
    lastReservationStep: null,
    lastReservationDate: null,
    lastReservationTime: null,
    lastUpdatedAt: null,
  };
}

export function extractConversationDialogState(metadata?: Record<string, unknown> | null): ConversationDialogState | null {
  if (!metadata) return null;

  const source = metadata[CONVERSATION_DIALOG_STATE_KEY] ?? metadata.dialogState ?? metadata.conversationState;
  if (!isRecord(source)) return null;

  return {
    ...buildDefaultConversationDialogState(),
    version: 1,
    houseKey: toNullableHouseKey(source.houseKey),
    serviceSector: toNullableServiceSector(source.serviceSector),
    preferredLanguage: toNullableReplyLanguage(source.preferredLanguage),
    intentStates: toIntentStates(source.intentStates),
    lastIntent: toNullableIntent(source.lastIntent),
    lastAction: toNullableAction(source.lastAction),
    lastGreetingAt: toNullableString(source.lastGreetingAt),
    lastAssistantAt: toNullableString(source.lastAssistantAt),
    lastUserAt: toNullableString(source.lastUserAt),
    lastReservationStep: toNullableString(source.lastReservationStep),
    lastReservationDate: toNullableString(source.lastReservationDate),
    lastReservationTime: toNullableString(source.lastReservationTime),
    lastUpdatedAt: toNullableString(source.lastUpdatedAt),
  };
}

export function buildConversationDialogState(patch?: Partial<ConversationDialogState> | null): ConversationDialogState {
  return {
    ...buildDefaultConversationDialogState(),
    ...(patch ?? {}),
    version: 1,
    houseKey: toNullableHouseKey(patch?.houseKey),
    serviceSector: toNullableServiceSector(patch?.serviceSector),
    preferredLanguage: toNullableReplyLanguage(patch?.preferredLanguage),
    intentStates: toIntentStates(patch?.intentStates),
    lastIntent: toNullableIntent(patch?.lastIntent),
    lastAction: toNullableAction(patch?.lastAction),
    lastGreetingAt: toNullableString(patch?.lastGreetingAt),
    lastAssistantAt: toNullableString(patch?.lastAssistantAt),
    lastUserAt: toNullableString(patch?.lastUserAt),
    lastReservationStep: toNullableString(patch?.lastReservationStep),
    lastReservationDate: toNullableString(patch?.lastReservationDate),
    lastReservationTime: toNullableString(patch?.lastReservationTime),
    lastUpdatedAt: toNullableString(patch?.lastUpdatedAt),
  };
}

export function mergeConversationDialogState(
  metadata?: Record<string, unknown> | null,
  patch?: Partial<ConversationDialogState> | null
) {
  const existing = extractConversationDialogState(metadata);
  const nextState = buildConversationDialogState({
    ...(existing ?? {}),
    ...(patch ?? {}),
    version: 1,
    lastUpdatedAt: patch?.lastUpdatedAt ?? new Date().toISOString(),
  });

  return {
    ...(metadata ?? {}),
    [CONVERSATION_DIALOG_STATE_KEY]: nextState,
  } as Record<string, unknown>;
}

export function mapPublicIntentToConversationIntentKey(intent?: PublicAssistantIntent | null): ConversationIntentKey {
  switch (intent) {
    case "reservation":
      return "reservation";
    case "menu":
      return "menu";
    case "hours":
      return "hours";
    case "location":
      return "location";
    case "events":
      return "events";
    case "human_handoff":
      return "human_handoff";
    case "faq":
      return "faq";
    case "other":
    default:
      return "other";
  }
}

export function upsertConversationIntentState(
  state: ConversationDialogState | null | undefined,
  intentKey: ConversationIntentKey,
  patch: Partial<ConversationIntentState>,
  nowIso = new Date().toISOString()
) {
  const currentStates = state?.intentStates ?? {};
  const existing = currentStates[intentKey] ?? null;
  return buildConversationDialogState({
    ...(state ?? {}),
    intentStates: {
      ...currentStates,
      [intentKey]: {
        status: patch.status ?? existing?.status ?? "active",
        updatedAt: patch.updatedAt ?? nowIso,
        expiresAt: patch.expiresAt === undefined ? existing?.expiresAt ?? null : patch.expiresAt,
        summary: patch.summary === undefined ? existing?.summary ?? null : patch.summary,
      },
    },
  });
}

export function clearExpiredConversationIntentStates(state: ConversationDialogState, now = new Date()) {
  const intentStates = state.intentStates ?? {};
  const nextStates: NonNullable<ConversationDialogState["intentStates"]> = {};
  for (const [key, value] of Object.entries(intentStates) as Array<[ConversationIntentKey, ConversationIntentState]>) {
    if (value.expiresAt && new Date(value.expiresAt).getTime() <= now.getTime()) continue;
    nextStates[key] = value;
  }
  return buildConversationDialogState({
    ...state,
    intentStates: nextStates,
  });
}

export function buildClosedConversationMetadata(
  metadata?: Record<string, unknown> | null,
  closedAt = new Date().toISOString(),
  reason: string = "customer_requested"
) {
  const nextMetadata: Record<string, unknown> = { ...(metadata ?? {}) };
  for (const key of RUNTIME_METADATA_KEYS) {
    delete nextMetadata[key];
  }

  nextMetadata.conversationClosedAt = closedAt;
  nextMetadata.conversationClosedReason = reason;
  nextMetadata[CONVERSATION_DIALOG_STATE_KEY] = buildConversationDialogState({
    houseKey: null,
    serviceSector: "general",
    preferredLanguage: null,
    intentStates: {},
      lastIntent: "other",
      lastAction: "reply",
      lastGreetingAt: null,
    lastAssistantAt: closedAt,
    lastUserAt: closedAt,
    lastReservationStep: null,
    lastReservationDate: null,
    lastReservationTime: null,
    lastUpdatedAt: closedAt,
  });

  return nextMetadata;
}

export function hasPriorAssistantReply(messages: ConversationMessageLike[]) {
  return messages.some(message => message.direction === "outbound" || message.role === "restaurant");
}

export function shouldUseOpeningGreeting(params: {
  dialogState?: ConversationDialogState | null;
  recentMessages: ConversationMessageLike[];
}) {
  const priorAssistantReply = hasPriorAssistantReply(params.recentMessages);
  return !priorAssistantReply && !params.dialogState?.lastGreetingAt && !params.dialogState?.lastAssistantAt;
}

export function isGreetingReply(value: string) {
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  return /^(bom dia|boa tarde|boa noite|ola|oi|hello|hi|good morning|good afternoon|good evening)(?:[!,.]\s*|\s+)/.test(normalized);
}

export function stripGreetingPrefix(value: string) {
  const trimmed = value.trim().replace(/\s+/g, " ");
  const stripped = trimmed.replace(/^(bom dia|boa tarde|boa noite|ola|oi|hello|hi|good morning|good afternoon|good evening)(?:[!,.]\s*|\s+)*/i, "").trim();
  if (!stripped) return trimmed;
  return stripped.replace(/^[,.\-:;]\s*/, "").trim();
}
