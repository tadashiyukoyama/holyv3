import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, like, or } from "drizzle-orm";
import { db, schema } from "../db";
import { buildCentralHouseIntro, buildHouseListReply, buildHouseReply, detectHouseFromMessage, getHouseByKey, HOUSE_DIRECTORY, type HouseKey } from "./houseDirectory";
import { analyzePublicMessage, isLikelyUnconfirmedOperationalQuestion, type PublicAssistantAnalysis, type ReservationDraftSnapshot } from "./assistantBrain";
import { buildClosedConversationMetadata, buildConversationDialogState, extractConversationDialogState, mapPublicIntentToConversationIntentKey, mergeConversationDialogState, upsertConversationIntentState, type ConversationDialogState, type ConversationIntentKey } from "./conversationState";
import { buildConversationDecisionAudit, logConversationDecision } from "./conversationAudit";
import { getBirthdayCoupon, summarizeCouponPolicy, type PublicCoupon } from "./replyGeneration";
import { buildBreweryBeerReply, buildPublicAssistantKnowledgeBlock, type AssistantEventSummary } from "./assistantKnowledge";
import { buildPublicConversationPlan } from "./publicConversationOrchestrator";
import type { PublicReplyRouteTag } from "./publicReplyRouting";
import { extractReservationBridgeContext, parseReservationBridgeContext } from "./reservationBridgeContext";
import {
  appendHistoryEntry,
  buildCustomerHistoryEntry,
  buildLatestPreferenceMap,
  clearPreferences,
  extractReservationPhoneDigits,
  detectPreferredReplyLanguage,
  isGenericDisplayName,
  isTruthlike,
  normalizeFlowText,
  normalizePhone,
  savePreferences,
} from "./conversationHelpers";
import { createTelegramAlert, createTelegramAlertSafe } from "./managerAlerts";
import { createManagerContact, createManagerDocument, createManagerTask, hasTelegramSource } from "./managerRecords";
import { syncConversationServiceContext, updateCustomerServiceSnapshot } from "./serviceContext";
import { ensureServiceCaseRecord } from "./serviceCases";
import { buildWaitlistNotes } from "./reservationReplies";
import { buildPremiumUnknownInfoFallbackReply } from "./fallbackReplies";
import { maybeHandleCareerConversation } from "./careerConversation";
import { maybeHandleReservationConversation } from "./reservationConversation";
import { maybeHandleServiceSectorConversation } from "./serviceSectorConversation";
import { buildPublicGeneralHelpReply, buildPublicInformationReply, type PublicInformationIntent } from "./publicResponseTools";
import { shouldRotateConversationSession } from "./conversationLifecycle";
import { buildTelegramManagerAlertText, flushTelegramManagerNotificationOutbox } from "./managerNotifications";
import { getSettingsMap } from "./settings";
import {
  detectServiceSectorFromMessage,
  isServiceSectorUrgent,
  serviceSectorLabel,
  serviceSectorRequiresCompany,
  serviceSectorRequiresHuman,
  type PublicServiceSector,
} from "./serviceTaxonomy";
import {
  normalizeReservationDateValue,
  normalizeReservationPartySizeValue,
  normalizeReservationTimeValue,
  normalizeReservationDraftValues,
} from "./reservationNormalization";
import { getSaoPauloDateTimeLabel } from "./timeContext";
import { normalizeInboundMessage, normalizeOutboundQuickReplies } from "./channelContracts";
import type { NormalizedAttachment } from "./channelContracts";
import { resolveReservationRoomId } from "../reservations/rooms";
import { createWaitlistRecord } from "../waitlist/service";
import { composePublicReply } from "./responseComposer";
import { buildInstagramChannelConfig, extractInstagramSenderId, normalizeInstagramInstanceConfig, resolveInstagramInstance } from "./instagramInstances";
import { isSecretMarker } from "@shared/settingsSecrets";
import {
  toPublicInstagramInstanceCollection,
  toPublicMessagingChannel,
  type PublicMessagingChannel,
  type PublicMessagingStatus,
} from "@shared/messagingStatus";
import {
  REALTIME_EVENTS,
  createRealtimeEnvelope,
  emitRealtimeEvent,
  type RealtimeSource,
} from "../realtime";
import { dispatchOutboundDelivery } from "./outbound";
import { getWhatsAppRequiredConfigKeys } from "./whatsappDelivery";
import {
  buildTelegramNotificationText,
  deleteTelegramWebhook,
  registerTelegramWebhook,
  resolveTelegramRuntimeConfig,
} from "./telegram";

export {
  buildReservationHouseSelectionPrompt,
  buildReservationPromptReply,
  buildReservationConfirmationReply,
  buildReservationExecutionConfirmationQuestion,
  buildReservationRecoveryReply,
  buildWaitlistConfirmationReply,
  formatReservationConfirmationLabel,
  isWaitlistAcceptanceReply,
  isWaitlistDeclineReply,
} from "./reservationReplies";

export type PublicChannelCode = "whatsapp" | "instagram" | "site_chat";
export type MessagingChannelCode = PublicChannelCode | "telegram";

const DEFAULT_CHANNELS = [
  { code: "whatsapp", name: "WhatsApp", kind: "public", provider: "meta", enabled: false },
  { code: "instagram", name: "Instagram", kind: "public", provider: "meta", enabled: false },
  { code: "site_chat", name: "Chat do Site", kind: "public", provider: "web", enabled: true },
  { code: "telegram", name: "Telegram", kind: "internal", provider: "telegram", enabled: true },
] as const;

type ContactPreferences = Record<string, string | number | boolean | null | undefined>;
type ReservationDraftStep = "house" | "name" | "phone" | "date" | "time" | "partySize" | "completed";
type ServiceCaptureStep = "name" | "phone" | "company" | "completed";

type ReservationDraftState = {
  flowId: string;
  active: boolean;
  pausedAt?: string | null;
  step: ReservationDraftStep;
  stepAttempts?: Partial<Record<Exclude<ReservationDraftStep, "completed">, number>>;
  houseKey?: HouseKey | null;
  roomId?: string | null;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  date?: string | null;
  time?: string | null;
  partySize?: number | null;
  waitlistOfferPending?: boolean;
  waitlistEntryId?: string | null;
  waitlistRequestedAt?: string | null;
  waitlistRequestedDate?: string | null;
  waitlistRequestedTime?: string | null;
  waitlistAvailableSeats?: number | null;
  rescheduleOfferPending?: boolean;
  rescheduleMode?: "date" | "time" | null;
  rescheduleAskedAt?: string | null;
  confirmationPending?: boolean;
  confirmationAskedAt?: string | null;
  reservationId?: string | null;
  startedAt: string;
  updatedAt: string;
};

type ServiceCaptureDraftState = {
  flowId: string;
  active: boolean;
  pausedAt?: string | null;
  step: ServiceCaptureStep;
  sector: PublicServiceSector;
  requiresCompany: boolean;
  name?: string | null;
  phone?: string | null;
  company?: string | null;
  taskId?: string | null;
  alertId?: string | null;
  startedAt: string;
  updatedAt: string;
};

const SAO_PAULO_TIME_ZONE = "America/Sao_Paulo";
const RESERVATION_DRAFT_KEY = "reservation_draft";
const SERVICE_CAPTURE_DRAFT_KEY = "service_capture_draft";
const RESERVATION_DRAFT_TTL_MS = 6 * 60 * 60 * 1000;

export interface PublicMessageInput {
  channelCode: PublicChannelCode;
  externalId: string;
  messageId?: string;
  displayName: string;
  phone?: string | null;
  email?: string | null;
  message: string;
  intent?: "reservation" | "faq" | "event" | "location" | "hours" | "chef" | "other" | null;
  partySize?: number | null;
  attachments?: NormalizedAttachment[] | null;
  metadata?: Record<string, unknown> | null;
  preferences?: ContactPreferences | null;
}

export interface ManagerTaskInput {
  taskType?: string;
  title: string;
  description?: string | null;
  priority?: string;
  dueAt?: Date | string | null;
  contact?: {
    contactType?: string;
    name: string;
    company?: string | null;
    role?: string | null;
    phone?: string | null;
    email?: string | null;
    notes?: string | null;
    metadata?: Record<string, unknown> | null;
  } | null;
  payload?: Record<string, unknown> | null;
}

export interface ManagerDocumentInput {
  title: string;
  category?: string;
  description?: string | null;
  fileName?: string | null;
  storagePath?: string | null;
  tags?: string[] | null;
  contactId?: string | null;
  payload?: Record<string, unknown> | null;
}

export interface ManagerAlertInput {
  alertType: string;
  severity?: string;
  title: string;
  message: string;
  deliveryChannel?: string;
  contactId?: string | null;
  conversationId?: string | null;
  reservationId?: string | null;
  payload?: Record<string, unknown> | null;
}

type PublicReplyResult = {
  reply: string | null;
  handoffRequested?: boolean;
  conversationStatus?: string;
  conversationSummary?: string;
  alertId?: string | null;
  quickReplies?: Array<{ id: string; title: string }> | null;
};

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

const HOUSE_REFERENCE_TEXTS = Array.from(
  new Set(HOUSE_DIRECTORY.flatMap(house => [house.key, house.label, house.shortLabel, ...house.aliases]).map(value => normalizeFlowText(value)))
);

function isHouseLikeReservationText(message: string) {
  const normalized = normalizeFlowText(message);
  if (!normalized) return false;
  if (normalized === "holy water" || normalized === "holywater") return true;
  return HOUSE_REFERENCE_TEXTS.some(reference => normalized === reference || normalized.includes(reference));
}

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function getSaoPauloDateParts(base = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SAO_PAULO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(base);
  const map = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
  };
}

function getSaoPauloDateWithOffset(offsetDays = 0) {
  const { year, month, day } = getSaoPauloDateParts();
  return new Date(Date.UTC(year, month - 1, day + offsetDays, 12, 0, 0));
}

function formatCurrentTimeLabel() {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: SAO_PAULO_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

function buildPremiumGreeting(language: "pt" | "en" = "pt") {
  const hour = Number.parseInt(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: SAO_PAULO_TIME_ZONE,
      hour: "2-digit",
      hour12: false,
    }).format(new Date()),
    10
  );
  if (!Number.isFinite(hour)) return language === "en" ? "Hello" : "Olá";
  if (language === "en") {
    if (hour >= 5 && hour < 12) return "Good morning";
    if (hour >= 12 && hour < 18) return "Good afternoon";
    return "Good evening";
  }
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  return "Boa noite";
}

export function extractReservationDraft(raw?: string | null): ReservationDraftState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ReservationDraftState>;
    if (!parsed || typeof parsed !== "object" || typeof parsed.flowId !== "string") return null;
    return {
      flowId: parsed.flowId,
      active: Boolean(parsed.active),
      pausedAt: typeof parsed.pausedAt === "string" ? parsed.pausedAt : null,
      step:
        parsed.step === "house" ||
        parsed.step === "name" ||
        parsed.step === "phone" ||
        parsed.step === "date" ||
        parsed.step === "time" ||
        parsed.step === "partySize" ||
        parsed.step === "completed"
          ? parsed.step
          : "name",
      stepAttempts:
        parsed.stepAttempts && typeof parsed.stepAttempts === "object"
          ? (Object.fromEntries(
              Object.entries(parsed.stepAttempts).filter(
                ([key, value]) =>
                  key !== "completed" &&
                  typeof value === "number" &&
                  Number.isFinite(value) &&
                  value >= 0
              )
            ) as Partial<Record<Exclude<ReservationDraftStep, "completed">, number>>)
          : undefined,
      houseKey:
        typeof parsed.houseKey === "string" && (parsed.houseKey === "jundiai" || parsed.houseKey === "scs")
          ? parsed.houseKey
          : null,
      roomId: typeof parsed.roomId === "string" ? parsed.roomId : null,
      name: typeof parsed.name === "string" ? parsed.name : null,
      phone: typeof parsed.phone === "string" ? parsed.phone : null,
      email: typeof parsed.email === "string" ? parsed.email : null,
      date: typeof parsed.date === "string" ? parsed.date : null,
      time: typeof parsed.time === "string" ? parsed.time : null,
      partySize: typeof parsed.partySize === "number" ? parsed.partySize : null,
      waitlistOfferPending: Boolean(parsed.waitlistOfferPending),
      waitlistEntryId: typeof parsed.waitlistEntryId === "string" ? parsed.waitlistEntryId : null,
      waitlistRequestedAt: typeof parsed.waitlistRequestedAt === "string" ? parsed.waitlistRequestedAt : null,
      waitlistRequestedDate: typeof parsed.waitlistRequestedDate === "string" ? parsed.waitlistRequestedDate : null,
      waitlistRequestedTime: typeof parsed.waitlistRequestedTime === "string" ? parsed.waitlistRequestedTime : null,
      waitlistAvailableSeats: typeof parsed.waitlistAvailableSeats === "number" ? parsed.waitlistAvailableSeats : null,
      rescheduleOfferPending: Boolean(parsed.rescheduleOfferPending),
      rescheduleMode:
        parsed.rescheduleMode === "date" || parsed.rescheduleMode === "time"
          ? parsed.rescheduleMode
          : null,
      rescheduleAskedAt: typeof parsed.rescheduleAskedAt === "string" ? parsed.rescheduleAskedAt : null,
      confirmationPending: Boolean(parsed.confirmationPending),
      confirmationAskedAt: typeof parsed.confirmationAskedAt === "string" ? parsed.confirmationAskedAt : null,
      reservationId: typeof parsed.reservationId === "string" ? parsed.reservationId : null,
      startedAt: typeof parsed.startedAt === "string" ? parsed.startedAt : new Date().toISOString(),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function serializeReservationDraft(draft: ReservationDraftState) {
  return JSON.stringify(draft);
}

function toReservationDraftSnapshot(draft: ReservationDraftState | null): ReservationDraftSnapshot | null {
  if (!draft) return null;
  return {
    active: draft.active,
    step: draft.step,
    houseKey: draft.houseKey ?? null,
    name: draft.name ?? null,
    phone: draft.phone ?? null,
    email: draft.email ?? null,
    date: draft.date ?? null,
    time: draft.time ?? null,
    partySize: draft.partySize ?? null,
    rescheduleOfferPending: draft.rescheduleOfferPending ?? false,
  };
}

export function buildFreshReservationDraft(nowIso: string): ReservationDraftState {
  return {
    flowId: randomUUID(),
    active: true,
    pausedAt: null,
    step: "name",
    stepAttempts: {},
    houseKey: null,
    roomId: null,
    startedAt: nowIso,
    updatedAt: nowIso,
    name: null,
    phone: null,
    email: null,
    date: null,
    time: null,
    partySize: null,
    waitlistOfferPending: false,
    waitlistEntryId: null,
    waitlistRequestedAt: null,
    waitlistRequestedDate: null,
    waitlistRequestedTime: null,
    waitlistAvailableSeats: null,
    rescheduleOfferPending: false,
    rescheduleMode: null,
    rescheduleAskedAt: null,
    confirmationPending: false,
    confirmationAskedAt: null,
    reservationId: null,
  };
}

export function isReservationDraftExpired(draft: Pick<ReservationDraftState, "updatedAt" | "step"> | null, now: Date) {
  if (!draft || draft.step === "completed") return false;
  const updatedAt = new Date(draft.updatedAt);
  if (Number.isNaN(updatedAt.getTime())) return true;
  return now.getTime() - updatedAt.getTime() > RESERVATION_DRAFT_TTL_MS;
}

function isConversationCloseIntent(message: string) {
  const normalized = normalizeFlowText(message);
  if (!normalized) return false;
  return [
    "encerrar",
    "encerrar conversa",
    "finalizar",
    "finalizar conversa",
    "fechar conversa",
    "fim",
    "era isso",
    "so isso",
    "só isso",
  ].includes(normalized);
}

async function clearPublicConversationDrafts(contactId: string) {
  await clearPreferences(contactId, [RESERVATION_DRAFT_KEY, SERVICE_CAPTURE_DRAFT_KEY, "career_application_draft"]);
}

function buildPublicQuickReplies(input: {
  channelCode: PublicChannelCode;
  intent: string | null;
  routeTag: PublicReplyRouteTag | null;
  conversationStatus?: string | null;
  handoffRequested?: boolean;
  responseText?: string | null;
  language?: "pt" | "en";
}) {
  if (input.channelCode !== "whatsapp" && input.channelCode !== "site_chat") return null;
  const language = input.language ?? "pt";
  if (input.handoffRequested || input.conversationStatus === "needs_human") {
    return [{ id: "close_conversation", title: language === "en" ? "Close" : "Encerrar" }];
  }

  const text = normalizeFlowText(input.responseText ?? "");
  const confirmationPending =
    text.includes("posso confirmar a reserva") ||
    text.includes("voce confirma a reserva") ||
    text.includes("você confirma a reserva") ||
    text.includes("can i confirm the reservation") ||
    text.includes("reply yes to confirm");

  const suggestions = confirmationPending
    ? [
        { id: "reservation_confirm_yes", title: language === "en" ? "Yes, confirm" : "Sim, confirmar" },
        { id: "reservation_confirm_edit", title: language === "en" ? "I want to edit" : "Quero ajustar" },
        { id: "close_conversation", title: language === "en" ? "Close" : "Encerrar" },
      ]
    : input.intent === "reservation"
      ? [
          { id: "reservation_continue", title: language === "en" ? "I want to reserve" : "Quero reservar" },
          { id: "show_hours", title: language === "en" ? "See hours" : "Ver horarios" },
          { id: "close_conversation", title: language === "en" ? "Close" : "Encerrar" },
        ]
      : input.intent === "menu" || input.routeTag === "information"
        ? [
            { id: "show_menu", title: language === "en" ? "See menu" : "Ver cardapio" },
            { id: "reservation_start", title: language === "en" ? "I want to reserve" : "Quero reservar" },
            { id: "show_location", title: language === "en" ? "Where is it" : "Onde fica" },
          ]
        : input.intent === "location" || input.routeTag === "location"
          ? [
              { id: "show_menu", title: language === "en" ? "See menu" : "Ver cardapio" },
              { id: "show_hours", title: language === "en" ? "See hours" : "Ver horarios" },
              { id: "reservation_start", title: language === "en" ? "I want to reserve" : "Quero reservar" },
            ]
          : input.intent === "hours"
            ? [
                { id: "reservation_start", title: language === "en" ? "I want to reserve" : "Quero reservar" },
                { id: "show_menu", title: language === "en" ? "See menu" : "Ver cardapio" },
                { id: "show_location", title: language === "en" ? "Where is it" : "Onde fica" },
              ]
            : input.intent === "events"
              ? [
                  { id: "show_events", title: language === "en" ? "See events" : "Ver eventos" },
                  { id: "reservation_start", title: language === "en" ? "I want to reserve" : "Quero reservar" },
                  { id: "show_menu", title: language === "en" ? "See menu" : "Ver cardapio" },
                ]
              : [
                  { id: "show_menu", title: language === "en" ? "See menu" : "Ver cardapio" },
                  { id: "reservation_start", title: language === "en" ? "I want to reserve" : "Quero reservar" },
                  { id: "close_conversation", title: language === "en" ? "Close" : "Encerrar" },
                ];

  return suggestions.slice(0, 3);
}

export function buildCompoundInformationLead(input: {
  message: string;
  primaryIntent?: string | null;
  houseKey: HouseKey | null;
  events: AssistantEventSummary[];
  language?: "pt" | "en";
}) {
  const normalized = normalizeFlowText(input.message);
  const isReservationPrimary = input.primaryIntent === "reservation" || /\b(reserva|reservar|mesa)\b/.test(normalized);
  if (!isReservationPrimary) return null;

  if (/\b(cerveja|cervejas|chopp|chope|rotulo|rotulos|ipa|lager|pilsen|stout)\b/.test(normalized)) {
    return buildBreweryBeerReply();
  }

  const informationIntent: PublicInformationIntent | null =
    /\b(cardapio|cardápio|menu|prato|comida|bebida|drinks?)\b/.test(normalized)
      ? "menu"
      : /\b(horario|horarios|horário|horários|abre|fecha|funcionamento)\b/.test(normalized)
        ? "hours"
        : /\b(onde fica|endereco|endereço|localizacao|localização|mapa|rota)\b/.test(normalized)
          ? "location"
          : /\b(evento|eventos|show|agenda)\b/.test(normalized)
            ? "events"
            : null;

  if (!informationIntent) return null;
  return buildPublicInformationReply({
    intent: informationIntent,
    houseKey: input.houseKey,
    events: input.events,
    language: input.language ?? "pt",
  });
}

export function buildPausedReservationDraft(draft: ReservationDraftState, nowIso: string) {
  return {
    ...draft,
    active: false,
    pausedAt: nowIso,
    updatedAt: nowIso,
    stepAttempts: draft.stepAttempts ?? {},
  };
}

export function buildActiveReservationDraft(draft: ReservationDraftState, nowIso: string) {
  return {
    ...draft,
    active: true,
    pausedAt: null,
    updatedAt: nowIso,
    stepAttempts: draft.stepAttempts ?? {},
  };
}

export function applyReservationAnalysisToDraft(
  draft: ReservationDraftState,
  analysis?: PublicAssistantAnalysis | null,
  explicitHouseKey?: HouseKey | null,
  message?: string
) {
  const detectedHouseKey =
    explicitHouseKey ??
    analysis?.reservation.houseKey ??
    (analysis?.house.key && analysis.house.confidence >= 0.8 ? analysis.house.key : null);

  if (!analysis) {
    if (detectedHouseKey) draft.houseKey = detectedHouseKey;
    return;
  }

  if (detectedHouseKey) draft.houseKey = detectedHouseKey;

  if (!draft.name && analysis.reservation.name) draft.name = analysis.reservation.name.trim();
  if (!draft.phone && analysis.reservation.phone) draft.phone = analysis.reservation.phone.trim();
  if (!draft.email && analysis.reservation.email) draft.email = analysis.reservation.email.trim();
  const normalizedDraft = normalizeReservationDraftValues({
    message: message ?? "",
    date: analysis.reservation.date,
    time: analysis.reservation.time,
    partySize: analysis.reservation.partySize,
  });
  if (!draft.date && normalizedDraft.date) draft.date = normalizedDraft.date;
  if (!draft.time && normalizedDraft.time) draft.time = normalizedDraft.time;
  if (!draft.partySize && typeof normalizedDraft.partySize === "number") draft.partySize = normalizedDraft.partySize;
}

export function extractServiceCaptureDraft(raw?: string | null): ServiceCaptureDraftState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceCaptureDraftState>;
    if (!parsed || typeof parsed !== "object" || typeof parsed.flowId !== "string") return null;
    const sector =
      typeof parsed.sector === "string" &&
      (parsed.sector === "reservation" ||
        parsed.sector === "complaint" ||
        parsed.sector === "suggestion" ||
        parsed.sector === "financial" ||
        parsed.sector === "purchases" ||
        parsed.sector === "commercial" ||
        parsed.sector === "human" ||
        parsed.sector === "general")
        ? parsed.sector
        : "general";
    return {
      flowId: parsed.flowId,
      active: Boolean(parsed.active),
      pausedAt: typeof parsed.pausedAt === "string" ? parsed.pausedAt : null,
      step: parsed.step === "name" || parsed.step === "phone" || parsed.step === "company" || parsed.step === "completed" ? parsed.step : "name",
      sector,
      requiresCompany: Boolean(parsed.requiresCompany),
      name: typeof parsed.name === "string" ? parsed.name : null,
      phone: typeof parsed.phone === "string" ? parsed.phone : null,
      company: typeof parsed.company === "string" ? parsed.company : null,
      taskId: typeof parsed.taskId === "string" ? parsed.taskId : null,
      alertId: typeof parsed.alertId === "string" ? parsed.alertId : null,
      startedAt: typeof parsed.startedAt === "string" ? parsed.startedAt : new Date().toISOString(),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function serializeServiceCaptureDraft(draft: ServiceCaptureDraftState) {
  return JSON.stringify(draft);
}

export function buildFreshServiceCaptureDraft(nowIso: string, sector: PublicServiceSector, requiresCompany: boolean) {
  return {
    flowId: randomUUID(),
    active: true,
    pausedAt: null,
    step: "name" as const,
    sector,
    requiresCompany,
    name: null,
    phone: null,
    company: null,
    taskId: null,
    alertId: null,
    startedAt: nowIso,
    updatedAt: nowIso,
  } satisfies ServiceCaptureDraftState;
}

export function buildPausedServiceCaptureDraft(draft: ServiceCaptureDraftState, nowIso: string) {
  return {
    ...draft,
    active: false,
    pausedAt: nowIso,
    updatedAt: nowIso,
  } satisfies ServiceCaptureDraftState;
}

export function buildActiveServiceCaptureDraft(draft: ServiceCaptureDraftState, nowIso: string) {
  return {
    ...draft,
    active: true,
    pausedAt: null,
    updatedAt: nowIso,
  } satisfies ServiceCaptureDraftState;
}

export function getServiceCaptureMissingSteps(
  draft: Pick<ServiceCaptureDraftState, "name" | "phone" | "company" | "sector" | "requiresCompany">
) {
  const missingSteps: Exclude<ServiceCaptureStep, "completed">[] = [];
  if (!draft.name) missingSteps.push("name");
  if (!draft.phone) missingSteps.push("phone");
  if (draft.requiresCompany || serviceSectorRequiresCompany(draft.sector)) {
    if (!draft.company) missingSteps.push("company");
  }
  return missingSteps;
}

export function parseServiceCaptureCompany(message: string) {
  const trimmed = message.trim().replace(/\s+/g, " ");
  const normalized = normalizeFlowText(trimmed);
  const explicit = trimmed.match(/(?:empresa|sou da empresa|represento|empresa:|companhia|trabalho na)\s+(.+)/i);
  if (explicit) {
    const candidate = explicit[1].trim().replace(/[.,!?]+$/g, "");
    if (candidate && candidate.length >= 2) return candidate;
  }

  const hasBusinessSignals = /\b(ltda|mei|me|s\/a|sa|empresa|grupo|holding|pinturas|comercial|servicos|serviços|marketing|studio|clube|store|shop|bar|restaurante|consultoria|advocacia|clinica|clínica|construtora|imobiliaria|imobiliária)\b/.test(normalized);
  if (hasBusinessSignals && /^[A-Za-zÀ-ÿ0-9\s.'&/-]{2,80}$/.test(trimmed)) {
    return trimmed.replace(/[.,!?]+$/g, "");
  }

  return null;
}

export function parseServiceCaptureName(message: string) {
  const explicitName = parseReservationName(message);
  if (explicitName) return explicitName;
  const trimmed = message.trim().replace(/\s+/g, " ");
  if (!trimmed || trimmed.length < 2 || trimmed.length > 60) return null;
  if (/\b(empresa|ltda|mei|me|s\/a|sa|grupo|holding|pinturas|comercial|servicos|serviços|marketing|studio|clube|store|shop|bar|restaurante|consultoria|advocacia|clinica|clínica|construtora|imobiliaria|imobiliária)\b/.test(normalizeFlowText(trimmed))) {
    return null;
  }
  if (!/^[A-Za-zÀ-ÿ\s.'-]+$/.test(trimmed)) return null;
  return trimmed.replace(/[.,!?]+$/g, "");
}

export function isServiceCaptureAnswerValid(
  step: Exclude<ServiceCaptureStep, "completed">,
  message: string,
  channelCode: PublicChannelCode,
  knownPhone?: string | null
) {
  switch (step) {
    case "name":
      return parseServiceCaptureName(message) !== null;
    case "phone":
      return parseReservationPhone(message) !== null || (channelCode === "whatsapp" && knownPhone && isTruthlike(message));
    case "company":
      return parseServiceCaptureCompany(message) !== null || /^[A-Za-zÀ-ÿ0-9\s.'&/-]{2,80}$/.test(message.trim());
    default:
      return false;
  }
}

export function normalizeHouseKeyFromMetadata(metadata?: Record<string, unknown> | null) {
  const candidates = [metadata?.selectedHouseKey, metadata?.houseKey, metadata?.publicHouseKey, metadata?.house, metadata?.unit];
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const house = getHouseByKey(candidate);
    if (house) return house.key;
  }
  return null;
}

function getPublicSessionId(metadata?: Record<string, unknown> | null) {
  if (!metadata) return null;
  const candidates = [metadata.publicSessionId, metadata.sessionId, metadata.siteSessionId];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return null;
}

function extractPublicSessionIdFromValue(value: unknown) {
  if (value == null) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object") {
        return getPublicSessionId(parsed as Record<string, unknown>);
      }
    } catch {
      // ignore plain text that is not JSON
    }
    return trimmed.startsWith("hw_") ? trimmed : null;
  }
  if (typeof value === "object") {
    return getPublicSessionId(value as Record<string, unknown>);
  }
  return null;
}

async function resolveConversationPublicSessionId(conversationId: string) {
  const rows = await db.select().from(schema.messagingConversations).where(eq(schema.messagingConversations.id, conversationId)).limit(1);
  const conversation = rows[0] ?? null;
  if (!conversation) return null;

  const contactRows = await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.id, conversation.contactId)).limit(1);
  const contact = contactRows[0] ?? null;

  if (contact) {
    const identityRows = await db
      .select()
      .from(schema.messagingChannelIdentities)
      .where(and(eq(schema.messagingChannelIdentities.contactId, contact.id), eq(schema.messagingChannelIdentities.channelCode, conversation.channelCode)))
      .limit(1);
    const identity = identityRows[0] ?? null;

    return (
      getPublicSessionId(conversation.metadata ?? null) ||
      extractPublicSessionIdFromValue(contact.profile ?? null) ||
      extractPublicSessionIdFromValue(contact.notes ?? null) ||
      extractPublicSessionIdFromValue(identity?.metadata ?? null) ||
      extractPublicSessionIdFromValue(identity?.externalId ?? null)
    );
  }

  return getPublicSessionId(conversation.metadata ?? null);
}

function resolveRealtimeSource(channelCode: PublicChannelCode, fallback: RealtimeSource = "system"): RealtimeSource {
  if (channelCode === "site_chat") return "site";
  if (channelCode === "whatsapp" || channelCode === "instagram") return "provider";
  return fallback;
}

async function emitConversationSnapshot(conversationId: string, source: RealtimeSource) {
  const rows = await db.select().from(schema.messagingConversations).where(eq(schema.messagingConversations.id, conversationId)).limit(1);
  const conversation = rows[0] ?? null;
  if (!conversation) return null;
  const publicSessionId = await resolveConversationPublicSessionId(conversation.id);

  emitRealtimeEvent(REALTIME_EVENTS.conversationUpdated, {
    ...createRealtimeEnvelope(source),
    conversationId: conversation.id,
    contactId: conversation.contactId,
    channelCode: conversation.channelCode,
    status: conversation.status,
    summary: conversation.summary,
    reservationId: conversation.reservationId ?? null,
    publicSessionId,
  });

  return conversation;
}

async function emitHandoffRequestedEvent(params: {
  conversationId: string;
  contactId: string;
  channelCode: PublicChannelCode;
  alertId: string | null;
  reason: string;
  publicSessionId: string | null;
}) {
  emitRealtimeEvent(REALTIME_EVENTS.handoffRequested, {
    ...createRealtimeEnvelope(resolveRealtimeSource(params.channelCode)),
    conversationId: params.conversationId,
    contactId: params.contactId,
    channelCode: params.channelCode,
    alertId: params.alertId,
    reason: params.reason,
    publicSessionId: params.publicSessionId,
  });
}

async function emitDeliveryChangedEvent(params: {
  conversationId: string;
  contactId: string;
  channelCode: PublicChannelCode;
  messageId: string;
  deliveryState: string;
  deliveryProvider: string | null;
  deliveryReason: string | null;
  publicSessionId: string | null;
}) {
  emitRealtimeEvent(REALTIME_EVENTS.deliveryChanged, {
    ...createRealtimeEnvelope("central"),
    ...params,
  });
}

function buildNameFirstPrompt(contactName: string, language: "pt" | "en" = "pt") {
  if (isGenericDisplayName(contactName)) {
    return language === "en"
      ? `${buildPremiumGreeting("en")}! I’m the Holy Water attendant and I’ll take care of this for you. First, what name should I use?`
      : `${buildPremiumGreeting()}! Sou atendente da Holy Water e vou cuidar disso com voce. Primeiro, qual nome devo usar?`;
  }
  return language === "en"
    ? `Perfect, ${contactName}! Which house do you prefer: Jundiaí or São Caetano do Sul?`
    : `Perfeito, ${contactName}! Qual unidade voce prefere: Jundiai ou Sao Caetano do Sul?`;
}

function mapAnalysisIntentToComposerIntent(intent: PublicAssistantAnalysis["intent"]): PublicMessageInput["intent"] {
  switch (intent) {
    case "menu":
      return "faq";
    case "events":
      return "event";
    case "hours":
      return "hours";
    case "location":
      return "location";
    case "reservation":
      return "reservation";
    case "human_handoff":
    case "faq":
    case "other":
    default:
      return "other";
  }
}

export function isReservationSignal(message: string) {
  const normalized = normalizeFlowText(message);
  if (isCancellationIntent(message)) return false;
  return /\b(reserva|reservar|mesa|mesas|agendar|agenda|booking)\b/.test(normalized);
}

function isCancellationIntent(message: string) {
  const normalized = normalizeFlowText(message);
  if (!normalized) return false;

  return [
    /\b(cancelar|cancelamento|cancelado|cancelada|desmarcar|desmarcado|desmarcada|anular|anulado|anulada)\b/,
    /\b(quero cancelar|quero desmarcar|quero anular|preciso cancelar|preciso desmarcar|gostaria de cancelar|gostaria de desmarcar)\b/,
  ].some(pattern => pattern.test(normalized));
}

export function isReservationResumeIntent(message: string) {
  const normalized = normalizeFlowText(message);
  if (!normalized) return false;

  return [
    /\b(continuar|retomar|seguir|prosseguir|voltar|recomeçar|recomecar)\b/,
    /\b(continuar|retomar|seguir|prosseguir|voltar|recomeçar|recomecar)\s+(a\s+)?(reserva|o\s+agendamento|o\s+atendimento)\b/,
    /\b(pode\s+continuar|vamos\s+continuar|quero\s+continuar|quero\s+retomar|quero\s+seguir)\b/,
    /\b(voltar\s+para\s+a\s+reserva|voltar\s+pra\s+reserva|voltar\s+com\s+a\s+reserva)\b/,
    /\b(onde\s+paramos|onde\s+ficamos)\b/,
  ].some(pattern => pattern.test(normalized));
}

export function parseReservationName(message: string) {
  const trimmed = message.trim().replace(/\s+/g, " ");
  const normalized = normalizeFlowText(trimmed);
  const explicit = trimmed.match(/(?:meu nome e|meu nome é|me chamo|sou o|sou a|pode registrar como|pode me chamar de|nome)\s+(.+)/i);
  if (explicit) {
    const candidate = explicit[1].trim().replace(/[.,!?]+$/g, "");
    if (candidate && candidate.length >= 2 && !isHouseLikeReservationText(candidate)) return candidate;
  }

  if (
    /^[A-Za-zÀ-ÿ\s.'-]{2,60}$/.test(trimmed) &&
    trimmed.split(/\s+/).length <= 4 &&
    !/\b(reserva|mesa|mesas|pessoa|pessoas|amanha|hoje|horario|hora|funcionamento)\b/.test(normalized) &&
    !isHouseLikeReservationText(trimmed)
  ) {
    return trimmed.replace(/[.,!?]+$/g, "");
  }

  return null;
}

export function parseReservationPhone(message: string) {
  return extractReservationPhoneDigits(message);
}

export function isGenericReservationNameMessage(message: string) {
  const normalized = normalizeFlowText(message);
  if (!normalized) return false;
  const exactMatches = new Set([
    "ok",
    "okay",
    "certo",
    "sim",
    "claro",
    "perfeito",
    "confirmar",
    "confirmado",
    "entendi",
    "beleza",
    "obrigado",
    "obrigada",
    "boa noite",
    "boa tarde",
    "bom dia",
  ]);
  if (exactMatches.has(normalized)) return true;

  const compact = normalized.replace(/[^A-Za-zÀ-ÿ0-9]+/g, " ").trim();
  if (!compact) return true;
  return /^((ok|okay|certo|sim|claro|perfeito|confirmar|confirmado|entendi|beleza|obrigado|obrigada|boa noite|boa tarde|bom dia))(?:\s+(?:ok|okay|certo|sim|claro|perfeito|confirmar|confirmado|entendi|beleza|obrigado|obrigada|boa noite|boa tarde|bom dia))*$/.test(compact);
}

export function isGenericReservationReplyMessage(message: string) {
  const normalized = normalizeFlowText(message);
  if (!normalized) return false;
  if (isGenericReservationNameMessage(message)) return true;

  const exactMatches = new Set([
    "nao",
    "n",
    "negativo",
    "negativa",
    "depois",
    "talvez",
    "outro horario",
    "outro hora",
    "prefiro outro horario",
    "prefiro outra hora",
    "nao quero",
    "nao precisa",
    "agora nao",
  ]);
  if (exactMatches.has(normalized)) return true;

  const compact = normalized.replace(/[^A-Za-z0-9]+/g, " ").trim();
  if (!compact) return true;

  return /^((ok|okay|certo|sim|nao|claro|perfeito|confirmar|confirmado|entendi|beleza|obrigado|obrigada|boa noite|boa tarde|bom dia|negativo|negativa|depois|talvez|outro horario|outro hora|prefiro outro horario|prefiro outra hora|nao quero|nao precisa|agora nao))(?:\s+(?:ok|okay|certo|sim|nao|claro|perfeito|confirmar|confirmado|entendi|beleza|obrigado|obrigada|boa noite|boa tarde|bom dia|negativo|negativa|depois|talvez|outro horario|outro hora|prefiro outro horario|prefiro outra hora|nao quero|nao precisa|agora nao))*$/.test(compact);
}

export function isLikelyReservationNameMessage(message: string) {
  const trimmed = message.trim().replace(/\s+/g, " ");
  if (!trimmed || trimmed.length < 2 || trimmed.length > 60) return false;
  if (isHouseLikeReservationText(trimmed) || detectHouseFromMessage(trimmed, null, undefined)) return false;
  if (/^\d{1,2}$/.test(trimmed)) return false;
  if (/^\d{1,2}[:h]\d{2}$/.test(trimmed) || /^\d{1,2}h$/.test(trimmed)) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(trimmed)) return false;

  const normalized = normalizeFlowText(trimmed);
  if (/\b(reserva|reservar|mesa|mesas|pessoa|pessoas|pax|amanha|depois de amanha|hoje|horario|hora|funcionamento|cardapio|menu|evento|show)\b/.test(normalized)) {
    return false;
  }
  if (isGenericReservationNameMessage(trimmed)) {
    return false;
  }

  return /[A-Za-zÀ-ÿ]/.test(trimmed);
}

export function parseReservationDate(message: string) {
  return normalizeReservationDateValue(message, null);
}

export function parseReservationTime(message: string, allowBareNumber = false) {
  return normalizeReservationTimeValue(message, null, allowBareNumber);
}

export function parseReservationPartySize(message: string, allowBareNumber = false) {
  return normalizeReservationPartySizeValue(message, null, allowBareNumber);
}

export function isReservationStepAnswerValid(step: Exclude<ReservationDraftStep, "completed">, message: string) {
  switch (step) {
    case "house": {
      const house = detectHouseFromMessage(message, null, undefined);
      return Boolean(house && (house.key === "jundiai" || house.key === "scs"));
    }
    case "partySize":
      return parseReservationPartySize(message, true) !== null;
    case "date":
      return parseReservationDate(message) !== null;
    case "time":
      return parseReservationTime(message, true) !== null;
    case "name":
      return !isHouseLikeReservationText(message) && !isGenericReservationNameMessage(message) && (parseReservationName(message) !== null || isLikelyReservationNameMessage(message));
    case "phone":
      return parseReservationPhone(message) !== null;
    default:
      return false;
  }
}

export function getReservationMissingSteps(
  draft: Pick<ReservationDraftState, "houseKey" | "partySize" | "date" | "time" | "name" | "phone">
) {
  const missingSteps: Array<Exclude<ReservationDraftStep, "completed">> = [];
  if (!draft.name) missingSteps.push("name");
  if (!draft.houseKey) missingSteps.push("house");
  if (!draft.phone) missingSteps.push("phone");
  if (!draft.partySize) missingSteps.push("partySize");
  if (!draft.date) missingSteps.push("date");
  if (!draft.time) missingSteps.push("time");
  return missingSteps;
}

function formatReservationReplyDate(dateValue: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: SAO_PAULO_TIME_ZONE,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(`${dateValue}T12:00:00Z`));
}

function formatReservationReplyTime(timeValue: string) {
  return timeValue.slice(0, 5).replace(":", "h");
}

const HUMAN_HANDOFF_AUTO_RELEASE_MINUTES = 10;
const HUMAN_HANDOFF_AUTO_RELEASE_MS = HUMAN_HANDOFF_AUTO_RELEASE_MINUTES * 60 * 1000;

type HumanHandoffAutoReleaseInput = {
  status?: string | null;
  metadata?: Record<string, unknown> | null;
  updatedAt?: Date | string | null;
  lastIncomingAt?: Date | string | null;
};

type HumanHandoffAutoReleaseResult =
  | {
      shouldRelease: true;
      requestedAt: string;
      elapsedMs: number;
      remainingMs: 0;
    }
  | {
      shouldRelease: false;
      requestedAt: string | null;
      elapsedMs: number | null;
      remainingMs: number | null;
      reason: "not_needs_human" | "missing_timestamp" | "still_active";
    };

function toValidDate(value: unknown) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function shouldAutoReleaseHumanHandoff(input: HumanHandoffAutoReleaseInput, now = new Date()): HumanHandoffAutoReleaseResult {
  if (input.status?.trim() !== "needs_human") {
    return {
      shouldRelease: false,
      requestedAt: null,
      elapsedMs: null,
      remainingMs: null,
      reason: "not_needs_human",
    };
  }

  const metadata = input.metadata ?? {};
  const requestedAt = [
    metadata.handoffRequestedAt,
    metadata.statusUpdatedAt,
    input.updatedAt,
    input.lastIncomingAt,
  ]
    .map(toValidDate)
    .find((date): date is Date => Boolean(date));

  if (!requestedAt) {
    return {
      shouldRelease: false,
      requestedAt: null,
      elapsedMs: null,
      remainingMs: null,
      reason: "missing_timestamp",
    };
  }

  const elapsedMs = now.getTime() - requestedAt.getTime();
  if (elapsedMs >= HUMAN_HANDOFF_AUTO_RELEASE_MS) {
    return {
      shouldRelease: true,
      requestedAt: requestedAt.toISOString(),
      elapsedMs,
      remainingMs: 0,
    };
  }

  return {
    shouldRelease: false,
    requestedAt: requestedAt.toISOString(),
    elapsedMs,
    remainingMs: HUMAN_HANDOFF_AUTO_RELEASE_MS - elapsedMs,
    reason: "still_active",
  };
}

function normalizeChannelCode(raw: string): MessagingChannelCode {
  const code = raw.trim().toLowerCase().replace(/-/g, "_");
  if (code === "whatsapp" || code === "instagram" || code === "site_chat" || code === "telegram") return code;
  throw new Error(`Unsupported channel: ${raw}`);
}

function isTruthySetting(value?: string | null) {
  return value === "true" || value === "1" || value === "on";
}

function buildChannelConfig(
  settings: Record<string, string | undefined>,
  code: MessagingChannelCode,
  existingConfig?: Record<string, unknown> | null
) {
  if (code === "whatsapp") {
    return {
      enabledSetting: settings.whatsapp_enabled ?? "",
      phoneNumber: settings.whatsapp_phone_number ?? "",
      phoneNumberId: settings.whatsapp_phone_number_id ?? "",
      accessToken: settings.whatsapp_access_token ?? "",
      businessAccountId: settings.whatsapp_business_account_id ?? "",
      webhookUrl: settings.whatsapp_webhook_url ?? "",
      verifyToken: settings.whatsapp_verify_token ?? settings.whatsapp_webhook_secret ?? settings.webhook_ingest_secret ?? "",
      webhookSecret: settings.whatsapp_webhook_secret ?? settings.webhook_ingest_secret ?? "",
      appSecret: settings.whatsapp_app_secret ?? "",
    };
  }

    if (code === "instagram") {
      return buildInstagramChannelConfig(settings, existingConfig) ?? {
        enabledSetting: settings.instagram_enabled ?? "",
        username: settings.instagram_username ?? "",
        accessToken: settings.instagram_access_token ?? "",
        businessAccountId: settings.instagram_business_account_id ?? "",
        webhookUrl: settings.instagram_webhook_url ?? "",
        appSecret: settings.instagram_app_secret ?? "",
        defaultInstanceKey: "instagram_scs",
        instances: [],
      };
    }

  if (code === "telegram") {
    return {
      enabledSetting: settings.telegram_enabled ?? "",
      botToken: settings.telegram_bot_token ?? "",
      chatId: settings.telegram_chat_id ?? "",
      webhookUrl: settings.telegram_webhook_url ?? "",
    };
  }

  return {
    enabledSetting: settings.site_chat_enabled ?? "",
    widgetKey: settings.site_chat_widget_key ?? "",
    webhookUrl: settings.site_chat_webhook_url ?? "",
  };
}

function resolveChannelEnabled(settings: Record<string, string | undefined>, code: MessagingChannelCode, fallback: boolean) {
  const enabledKey =
    code === "whatsapp"
      ? "whatsapp_enabled"
      : code === "instagram"
        ? "instagram_enabled"
        : code === "telegram"
          ? "telegram_enabled"
          : "site_chat_enabled";
  const raw = settings[enabledKey];
  return raw ? isTruthySetting(raw) : fallback;
}

export async function syncMessagingChannelsFromSettings(settingsInput?: Record<string, string | undefined>) {
  const settings = settingsInput ?? (await getSettingsMap());
  const existingChannels = await db.select().from(schema.messagingChannels);
  const existingChannelByCode = new Map(existingChannels.map(channel => [channel.code, channel]));
  const syncedChannels: Array<{ code: MessagingChannelCode; enabled: boolean }> = [];

  for (const channel of DEFAULT_CHANNELS) {
    const enabled = resolveChannelEnabled(settings, channel.code, channel.enabled);
    const existingConfig = (existingChannelByCode.get(channel.code)?.config ?? null) as Record<string, unknown> | null;
    const config = buildChannelConfig(settings, channel.code, existingConfig);
    await db
      .insert(schema.messagingChannels)
      .values({
        code: channel.code,
        name: channel.name,
        kind: channel.kind,
        provider: channel.provider,
        enabled,
        config,
      })
      .onDuplicateKeyUpdate({
        set: {
          name: channel.name,
          kind: channel.kind,
          provider: channel.provider,
          enabled,
          config,
          updatedAt: new Date(),
        },
      });
    const diagnostics = buildChannelDiagnostics({
      code: channel.code,
      name: channel.name,
      kind: channel.kind,
      provider: channel.provider,
      enabled,
      config,
    }, null);
    emitRealtimeEvent(REALTIME_EVENTS.channelStatusChanged, {
      ...createRealtimeEnvelope("system"),
      channelCode: diagnostics.code,
      name: diagnostics.name,
      provider: diagnostics.provider,
      enabled: diagnostics.enabled,
      ready: diagnostics.ready,
      status: diagnostics.status,
      missingKeys: [...diagnostics.missingKeys],
      requiredKeys: [...diagnostics.requiredKeys],
    });
    syncedChannels.push({ code: channel.code, enabled });
  }

  return syncedChannels;
}

type PublicEventRow = {
  title: string;
  eventDate: string;
  notes: string | null;
  houseKey?: HouseKey | null;
};

async function getUpcomingEvents(limit = 3, houseKey?: HouseKey | null) {
  const today = new Date().toISOString().slice(0, 10);
  const rows = await db.select().from(schema.restaurantEvents).orderBy(schema.restaurantEvents.eventDate);
  const upcoming = rows.filter(row => row.eventDate >= today);
  const filtered = houseKey ? upcoming.filter(row => row.houseKey == null || row.houseKey === houseKey) : upcoming;
  return (filtered.length ? filtered : upcoming).slice(0, limit) as PublicEventRow[];
}

async function getActiveCoupons() {
  return db.select().from(schema.coupons).where(eq(schema.coupons.active, true)).orderBy(desc(schema.coupons.createdAt));
}

function buildKeywordReply(
  message: string,
  settings: Record<string, string>,
  events: PublicEventRow[],
  coupons: PublicCoupon[],
  contactName: string,
  conversationHouseKey?: HouseKey | null,
  largeParty?: number | null
) {
  const text = normalizeFlowText(message);
  const birthdayCoupon = getBirthdayCoupon(coupons);
  const couponPolicy = summarizeCouponPolicy(coupons);

  if (text.includes("que horas") || text.includes("qual a hora") || text.includes("hora agora") || text.includes("hora atual")) {
    return `Agora sao ${formatCurrentTimeLabel()}.`;
  }

  if (largeParty && largeParty > 10) {
    if (birthdayCoupon && largeParty >= birthdayCoupon.minimumPartySize && (text.includes("anivers") || text.includes("cupom") || text.includes("desconto"))) {
      return `Oi, ${contactName}! Recebi seu pedido para ${largeParty} pessoas e ja encaminhei ao gerente para avaliarmos a melhor forma de atender voce. Se for aniversariante, a conta sai gratis em reservas de ${birthdayCoupon.minimumPartySize || 15} pessoas ou mais.`;
    }
    return `Oi, ${contactName}! Recebi seu pedido para ${largeParty} pessoas e ja encaminhei ao gerente para avaliarmos a melhor forma de atender voce.`;
  }

  if (text.includes("cupom") || text.includes("desconto") || text.includes("promo")) {
    return couponPolicy
      ? `Oi, ${contactName}! ${couponPolicy}.`
      : `Oi, ${contactName}! Posso verificar cupons e promocoes com a equipe.`;
  }

  if (text.includes("anivers")) {
    if (birthdayCoupon) {
      return `Oi, ${contactName}! Para aniversariante, a conta sai gratis com reservas de ${birthdayCoupon.minimumPartySize || 15} pessoas ou mais. Se quiser, eu tambem posso deixar o gerente avisado.`;
    }
    return `Oi, ${contactName}! Posso confirmar a regra de aniversariante com a equipe.`;
  }

  if (isCancellationIntent(message)) {
    return `Oi, ${contactName}! Se voce quiser cancelar uma reserva existente, me diga o codigo da reserva ou a data e horario para eu localizar o atendimento correto.`;
  }

  return buildPublicGeneralHelpReply();
}

function inferIntentFromMessage(message: string): PublicMessageInput["intent"] {
  const text = message.toLowerCase();

  if (text.includes("reserva") || text.includes("reservar") || text.includes("mesa")) return "reservation";
  if (text.includes("horar") || text.includes("funcion") || text.includes("abre") || text.includes("fecha")) return "hours";
  if (text.includes("localiza") || text.includes("endereco") || text.includes("onde fica") || text.includes("mapa")) return "location";
  if (text.includes("evento") || text.includes("proximo") || text.includes("show")) return "event";
  if (text.includes("chef") || text.includes("chefe")) return "chef";
  if (
    text.includes("animais") ||
    text.includes("animal") ||
    text.includes("pet") ||
    text.includes("cadeir") ||
    text.includes("acessibil") ||
    text.includes("pcd") ||
    text.includes("deficien")
  ) {
    return "faq";
  }
  if (text.includes("cerveja") || text.includes("cardápio") || text.includes("cardapio") || text.includes("menu") || text.includes("drinks") || text.includes("prato")) return "faq";

  return "other";
}

export function shouldPauseReservationDraftForMessage(message: string, intent?: PublicMessageInput["intent"] | null) {
  const normalized = normalizeFlowText(message);
  if (/\b(reserva|reservar|mesa|mesas|agendar|agenda|booking)\b/.test(normalized)) {
    return false;
  }
  if (
    /\b(cardapio|cardápio|menu|drinks|cerveja|prato|horario|horarios|hora|funcionamento|abre|fecha|onde fica|endereco|endereço|localiza|mapa|evento|eventos|show|agenda)\b/.test(
      normalized
    )
  ) {
    return true;
  }
  if (isCancellationIntent(message)) return false;
  if (isReservationResumeIntent(message)) return false;
  if (isTruthlike(message)) return false;
  if (hasReservationDetailSignal(message)) return false;
  return true;
}

export function shouldBypassHumanHandoffForMessage(message: string, intent?: PublicMessageInput["intent"] | null) {
  const sector = detectServiceSectorFromMessage(message, intent ?? null);
  return sector === "general" || !serviceSectorRequiresHuman(sector);
}

async function ensureCustomerAndContact(input: PublicMessageInput) {
  const phone = normalizePhone(input.phone);
  const externalId = input.externalId.trim();
  const channelCode = input.channelCode;

  const identity = await db
    .select({
      identityId: schema.messagingChannelIdentities.id,
      contactId: schema.messagingChannelIdentities.contactId,
      externalId: schema.messagingChannelIdentities.externalId,
    })
    .from(schema.messagingChannelIdentities)
    .where(and(eq(schema.messagingChannelIdentities.channelCode, channelCode), eq(schema.messagingChannelIdentities.externalId, externalId)))
    .limit(1);

  if (identity.length) {
    const contactRows = await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.id, identity[0].contactId)).limit(1);
    const contact = contactRows[0];
    if (!contact) throw new Error("contact_not_found");

    const nextDisplayName = isGenericDisplayName(input.displayName) ? contact.displayName : input.displayName;
    await db
      .update(schema.messagingContacts)
      .set({
        displayName: nextDisplayName,
        phone: phone ?? contact.phone,
        email: input.email ?? contact.email,
        sourceChannel: channelCode,
        lastSeenAt: new Date(),
        updatedAt: new Date(),
        notes: contact.notes,
        profile: input.metadata ?? contact.profile,
      })
      .where(eq(schema.messagingContacts.id, contact.id));

    if (contact.customerId) {
      await db
        .update(schema.customers)
        .set({
          name: nextDisplayName,
          phone: phone ?? null,
          lastContactAt: new Date(),
          lastChannel: channelCode,
          updatedAt: new Date(),
        })
        .where(eq(schema.customers.id, contact.customerId));
    }

    return contact;
  }

  const existingByPhone = phone
    ? await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.phone, phone)).limit(1)
    : [];
  let contact = existingByPhone[0] ?? null;

  let customerId: string | null = contact?.customerId ?? null;
  if (!customerId && phone) {
    const customerRows = await db.select().from(schema.customers).where(eq(schema.customers.phone, phone)).limit(1);
    const customer = customerRows[0] ?? null;
    if (customer) {
      customerId = customer.id;
      await db
        .update(schema.customers)
        .set({
          name: input.displayName || customer.name,
          phone,
          lastContactAt: new Date(),
          lastChannel: channelCode,
          updatedAt: new Date(),
        })
        .where(eq(schema.customers.id, customer.id));
    }
  }

  if (!customerId) {
    const customerInsert = await db
      .insert(schema.customers)
      .values({
        name: isGenericDisplayName(input.displayName) ? "Visitante do site" : input.displayName,
        company: null,
        phone,
        notes: `Contato criado via ${channelCode}`,
        historySummary: `Contato criado via ${channelCode}`,
        lastContactAt: new Date(),
        lastChannel: channelCode,
      })
      .$returningId();
    customerId = customerInsert[0]?.id ?? null;
  }

  const existingByCustomer = customerId
    ? await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.customerId, customerId)).limit(1)
    : [];
  const customerContact = existingByCustomer[0] ?? null;
  if (customerContact && (!contact || customerContact.id !== contact.id)) {
    contact = customerContact;
  }

  if (!contact) {
    const contactInsert = await db
      .insert(schema.messagingContacts)
      .values({
        customerId,
        contactType: "customer",
        displayName: isGenericDisplayName(input.displayName) ? "Visitante do site" : input.displayName,
        phone,
        email: input.email ?? null,
        notes: input.metadata ? JSON.stringify(input.metadata) : null,
        profile: input.metadata ? { ...input.metadata, sourceChannel: channelCode } : null,
        lastSeenAt: new Date(),
        sourceChannel: channelCode,
      })
      .$returningId();
    const contactId = contactInsert[0]?.id;
    if (!contactId) throw new Error("contact_insert_failed");
    const rows = await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.id, contactId)).limit(1);
    contact = rows[0] ?? null;
  } else {
    await db
      .update(schema.messagingContacts)
      .set({
        customerId,
        displayName: isGenericDisplayName(input.displayName) ? contact.displayName : input.displayName,
        phone,
        email: input.email ?? contact.email,
        notes: input.metadata ? JSON.stringify(input.metadata) : contact.notes,
        profile: input.metadata
          ? {
              ...(contact.profile ?? {}),
              ...input.metadata,
              sourceChannel: channelCode,
            }
          : contact.profile,
        lastSeenAt: new Date(),
        sourceChannel: channelCode,
        updatedAt: new Date(),
      })
      .where(eq(schema.messagingContacts.id, contact.id));
  }

  if (!contact) throw new Error("contact_not_found");

  await db
    .insert(schema.messagingChannelIdentities)
    .values({
      contactId: contact.id,
      channelCode,
      externalId,
      externalHandle: input.displayName,
      externalPhone: phone,
      isPrimary: true,
      metadata: input.metadata ?? null,
      lastSeenAt: new Date(),
    })
    .onDuplicateKeyUpdate({
      set: {
        contactId: contact.id,
        externalHandle: input.displayName,
        externalPhone: phone,
        isPrimary: true,
        metadata: input.metadata ?? null,
        lastSeenAt: new Date(),
        updatedAt: new Date(),
      },
    });

  return contact;
}

async function findOrCreateConversation(
  contactId: string,
  channelCode: PublicChannelCode,
  options?: { freshSessionOnStale?: boolean }
) {
  const conversationRows = await db
    .select()
    .from(schema.messagingConversations)
    .where(and(eq(schema.messagingConversations.contactId, contactId), eq(schema.messagingConversations.channelCode, channelCode)))
    .orderBy(desc(schema.messagingConversations.lastMessageAt), desc(schema.messagingConversations.createdAt))
    .limit(1);

  const existing = conversationRows[0] ?? null;
  if (existing) {
    const staleReservationRows = existing.reservationId
      ? await db
          .select({
            status: schema.reservations.status,
            reservationDate: schema.reservations.reservationDate,
            reservationTime: schema.reservations.reservationTime,
          })
          .from(schema.reservations)
          .where(eq(schema.reservations.id, existing.reservationId))
          .limit(1)
      : [];
    const shouldRotate = options?.freshSessionOnStale !== false && shouldRotateConversationSession({
      conversation: {
        id: existing.id,
        status: existing.status,
        metadata: existing.metadata ?? null,
        reservationId: existing.reservationId ?? null,
      },
      reservation: staleReservationRows[0] ?? null,
      now: new Date(),
    });

    if (!shouldRotate) return existing;

    const closedAt = new Date().toISOString();
    const rotatedMetadata = buildClosedConversationMetadata(existing.metadata ?? null, closedAt, "session_rotated");
    await db
      .update(schema.messagingConversations)
      .set({
        status: "resolved",
        metadata: rotatedMetadata,
        updatedAt: new Date(),
      })
      .where(eq(schema.messagingConversations.id, existing.id));
  }

  const inserted = await db
    .insert(schema.messagingConversations)
    .values({
      contactId,
      channelCode,
      status: "open",
      summary: "",
      metadata: null,
    })
    .$returningId();

  const conversationId = inserted[0]?.id;
  if (!conversationId) throw new Error("conversation_insert_failed");
  const rows = await db.select().from(schema.messagingConversations).where(eq(schema.messagingConversations.id, conversationId)).limit(1);
  const conversation = rows[0] ?? null;
  if (!conversation) throw new Error("conversation_not_found");
  return conversation;
}

export async function mergeConversationMetadata(conversationId: string, metadataPatch: Record<string, unknown>) {
  const rows = await db.select().from(schema.messagingConversations).where(eq(schema.messagingConversations.id, conversationId)).limit(1);
  const conversation = rows[0] ?? null;
  if (!conversation) return null;

  const nextMetadata = {
    ...(conversation.metadata ?? {}),
    ...metadataPatch,
  };

  await db
    .update(schema.messagingConversations)
    .set({
      metadata: nextMetadata,
      updatedAt: new Date(),
    })
    .where(eq(schema.messagingConversations.id, conversationId));

  return nextMetadata;
}

async function loadMessageByExternalId(externalMessageId: string) {
  const normalizedExternalId = externalMessageId.trim();
  if (!normalizedExternalId) return null;
  const rows = await db
    .select()
    .from(schema.messagingMessages)
    .where(eq(schema.messagingMessages.externalMessageId, normalizedExternalId))
    .limit(1);
  return rows[0] ?? null;
}

export function isDuplicateMessageError(error: unknown, depth = 0): boolean {
  if (!error || depth > 4) return false;
  if (typeof error !== "object") return false;
  const candidate = error as {
    code?: unknown;
    errno?: unknown;
    cause?: unknown;
    message?: unknown;
    sqlMessage?: unknown;
  };
  if (candidate.code === "ER_DUP_ENTRY" || candidate.errno === 1062) return true;
  const message = `${typeof candidate.message === "string" ? candidate.message : ""} ${typeof candidate.sqlMessage === "string" ? candidate.sqlMessage : ""}`;
  if (message.includes("Duplicate entry") || message.includes("ER_DUP_ENTRY")) return true;
  return isDuplicateMessageError(candidate.cause, depth + 1);
}

async function appendMessage(params: {
  conversationId: string;
  direction: "inbound" | "outbound" | "internal";
  role: string;
  content: string;
  payload?: Record<string, unknown> | null;
  externalMessageId?: string | null;
  status?: string;
  realtimeSource?: RealtimeSource;
  publicSessionId?: string | null;
}) {
  const externalMessageId = params.externalMessageId?.trim() ?? null;

  try {
    const inserted = await db
      .insert(schema.messagingMessages)
      .values({
        conversationId: params.conversationId,
        direction: params.direction,
        role: params.role,
        externalMessageId,
        content: params.content,
        payload: params.payload ?? null,
        status: params.status ?? (params.direction === "outbound" ? "sent" : "received"),
      })
      .$returningId();

    const messageId = inserted[0]?.id;
    if (!messageId) throw new Error("message_insert_failed");
    const rows = await db.select().from(schema.messagingMessages).where(eq(schema.messagingMessages.id, messageId)).limit(1);
    const message = rows[0] ?? null;
    if (!message) throw new Error("message_not_found");

    const now = new Date();
    const updatePayload: Record<string, unknown> = { lastMessageAt: now, updatedAt: now };
    if (params.direction === "inbound") updatePayload.lastIncomingAt = now;
    if (params.direction === "outbound") updatePayload.lastOutgoingAt = now;
    await db.update(schema.messagingConversations).set(updatePayload).where(eq(schema.messagingConversations.id, params.conversationId));

    const conversationRows = await db.select().from(schema.messagingConversations).where(eq(schema.messagingConversations.id, params.conversationId)).limit(1);
    const conversation = conversationRows[0] ?? null;
    const publicSessionId = params.publicSessionId ? getPublicSessionId(conversation?.metadata ?? null) : null;
    const source = params.realtimeSource ?? "system";

    if (conversation) {
      emitRealtimeEvent(REALTIME_EVENTS.messageCreated, {
        ...createRealtimeEnvelope(source),
        conversationId: conversation.id,
        contactId: conversation.contactId,
        channelCode: conversation.channelCode,
        messageId: message.id,
        direction: message.direction as "inbound" | "outbound" | "internal",
        role: message.role,
        content: message.content,
        status: message.status,
        externalMessageId: message.externalMessageId ?? null,
        publicSessionId,
      });

      emitRealtimeEvent(REALTIME_EVENTS.conversationUpdated, {
        ...createRealtimeEnvelope(source),
        conversationId: conversation.id,
        contactId: conversation.contactId,
        channelCode: conversation.channelCode,
        status: conversation.status,
        summary: conversation.summary,
        reservationId: conversation.reservationId ?? null,
        publicSessionId,
      });
    }

    return message;
  } catch (error) {
    if (externalMessageId && isDuplicateMessageError(error)) {
      const existing = await loadMessageByExternalId(externalMessageId);
      if (existing) return existing;
    }
    throw error;
  }
}

function getRequiredOutboundConfigKeys(channelCode: PublicChannelCode, config?: Record<string, unknown> | null) {
  switch (channelCode) {
    case "whatsapp":
      return getWhatsAppRequiredConfigKeys(config);
    case "instagram":
      return ["username", "accessToken", "businessAccountId", "webhookUrl"] as const;
    case "site_chat":
      return ["widgetKey", "webhookUrl"] as const;
    default:
      return [] as const;
  }
}

function hasOutboundDeliveryConfig(channelCode: PublicChannelCode, config?: Record<string, unknown> | null) {
  if (!config) return false;
  return getRequiredOutboundConfigKeys(channelCode, config).every(key => {
    const value = config[key];
    return isConfiguredValue(value, key);
  });
}

function getRequiredChannelConfigKeys(channelCode: MessagingChannelCode, config?: Record<string, unknown> | null) {
  switch (channelCode) {
    case "whatsapp":
      return getWhatsAppRequiredConfigKeys(config);
    case "instagram":
      return ["username", "accessToken", "businessAccountId", "webhookUrl"] as const;
    case "telegram":
      return ["botToken", "chatId", "webhookUrl"] as const;
    case "site_chat":
      return ["widgetKey", "webhookUrl"] as const;
    default:
      return [] as const;
  }
}

function isPlaceholderConfigValue(key: string, value: string) {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return true;
  if (normalized.startsWith("test-")) {
    return key === "accessToken" || key === "businessAccountId" || key === "phoneNumberId" || key === "appSecret" || key === "botToken";
  }
  if (normalized.includes("your-") || normalized.includes("<")) return true;
  return false;
}

function isConfiguredValue(value: unknown, key?: string) {
  if (typeof value !== "string") return Boolean(value);
  const trimmed = value.trim();
  if (!trimmed.length) return false;
  if (key && isPlaceholderConfigValue(key, trimmed)) return false;
  return true;
}

type ChannelActivitySummary = {
  conversationCount: number;
  inboundConversationCount: number;
  outboundConversationCount: number;
  lastMessageAt: string | null;
  lastIncomingAt: string | null;
  lastOutgoingAt: string | null;
};

type ChannelDeliverySummary = {
  outboundCount: number;
  sentCount: number;
  queuedCount: number;
  failedCount: number;
  lastFailureAt: string | null;
  lastFailureReason: string | null;
  lastProviderError: string | null;
};

function toIsoTimestamp(value: unknown) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function getEmptyChannelActivity(): ChannelActivitySummary {
  return {
    conversationCount: 0,
    inboundConversationCount: 0,
    outboundConversationCount: 0,
    lastMessageAt: null,
    lastIncomingAt: null,
    lastOutgoingAt: null,
  };
}

function getEmptyChannelDeliverySummary(): ChannelDeliverySummary {
  return {
    outboundCount: 0,
    sentCount: 0,
    queuedCount: 0,
    failedCount: 0,
    lastFailureAt: null,
    lastFailureReason: null,
    lastProviderError: null,
  };
}

function mergeTimestamp(current: string | null, next: string | null) {
  if (!current) return next;
  if (!next) return current;
  return next > current ? next : current;
}

export function summarizeChannelActivity(rows: Array<{
  channelCode: string;
  lastMessageAt: Date | string | null;
  lastIncomingAt: Date | string | null;
  lastOutgoingAt: Date | string | null;
}>) {
  const summaries = new Map<string, ChannelActivitySummary>();

  for (const row of rows) {
    const key = row.channelCode;
    const current = summaries.get(key) ?? getEmptyChannelActivity();
    current.conversationCount += 1;
    if (toIsoTimestamp(row.lastIncomingAt)) current.inboundConversationCount += 1;
    if (toIsoTimestamp(row.lastOutgoingAt)) current.outboundConversationCount += 1;
    current.lastMessageAt = mergeTimestamp(current.lastMessageAt, toIsoTimestamp(row.lastMessageAt));
    current.lastIncomingAt = mergeTimestamp(current.lastIncomingAt, toIsoTimestamp(row.lastIncomingAt));
    current.lastOutgoingAt = mergeTimestamp(current.lastOutgoingAt, toIsoTimestamp(row.lastOutgoingAt));
    summaries.set(key, current);
  }

  return summaries;
}

function readStringPayloadValue(payload: Record<string, unknown> | null | undefined, key: string) {
  const value = payload?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function summarizeChannelDelivery(rows: Array<{
  status: string | null;
  payload: Record<string, unknown> | null;
  createdAt: Date | string | null;
}>) {
  const summaries = new Map<string, ChannelDeliverySummary>();

  for (const row of rows) {
    const channelCode = readStringPayloadValue(row.payload, "channelCode");
    if (!channelCode) continue;
    const current = summaries.get(channelCode) ?? getEmptyChannelDeliverySummary();
    const status = `${row.status ?? readStringPayloadValue(row.payload, "deliveryState") ?? ""}`.trim().toLowerCase();
    current.outboundCount += 1;
    if (status === "sent" || status === "delivered") current.sentCount += 1;
    if (status === "queued") current.queuedCount += 1;
    if (status === "failed") {
      current.failedCount += 1;
      const createdAt = toIsoTimestamp(row.createdAt);
      if (!current.lastFailureAt || (createdAt && createdAt > current.lastFailureAt)) {
        current.lastFailureAt = createdAt;
        current.lastFailureReason = readStringPayloadValue(row.payload, "deliveryReason");
        current.lastProviderError = readStringPayloadValue(row.payload, "deliveryProviderError");
      }
    }
    summaries.set(channelCode, current);
  }

  return summaries;
}

export function buildChannelDiagnostics(channel: {
  code: string;
  name: string;
  kind: string;
  provider: string;
  enabled: boolean;
  config?: Record<string, unknown> | null;
}, activity?: ChannelActivitySummary | null, delivery?: ChannelDeliverySummary | null) {
  const channelCode = channel.code as MessagingChannelCode;
  const config = (channel.config ?? null) as Record<string, unknown> | null;
  const requiredKeys = getRequiredChannelConfigKeys(channelCode, config);
  const missingKeys = requiredKeys.filter(key => !isConfiguredValue(config?.[key], key));
  const ready = Boolean(channel.enabled) && missingKeys.length === 0;
  const lastInboundAt = activity?.lastIncomingAt ?? null;
  const lastMessageAt = activity?.lastMessageAt ?? null;
  const liveConnected = Boolean(lastInboundAt);
  const liveStatus = !channel.enabled
    ? "disabled"
    : missingKeys.length
      ? "needs_config"
      : liveConnected
        ? "connected"
        : "awaiting_event";

  return {
    code: channel.code,
    name: channel.name,
    kind: channel.kind,
    provider: channel.provider,
    enabled: channel.enabled,
    ready,
    status: !channel.enabled ? "disabled" : missingKeys.length ? "needs_config" : "ready",
    liveStatus,
    activity: activity ?? getEmptyChannelActivity(),
    delivery: delivery ?? getEmptyChannelDeliverySummary(),
    requiredKeys,
    missingKeys,
    lastInboundAt,
    lastMessageAt,
    lastOutgoingAt: activity?.lastOutgoingAt ?? null,
  } as const;
}

async function resolveOutboundDeliveryState(conversationId: string) {
  const settings = await getSettingsMap();
  const conversationRows = await db.select().from(schema.messagingConversations).where(eq(schema.messagingConversations.id, conversationId)).limit(1);
  const conversation = conversationRows[0] ?? null;
  if (!conversation) throw new Error("conversation_not_found");

  const conversationMetadata = (conversation.metadata ?? null) as Record<string, unknown> | null;
  const publicSessionId = await resolveConversationPublicSessionId(conversation.id);

  const channelRows = await db
    .select()
    .from(schema.messagingChannels)
    .where(eq(schema.messagingChannels.code, conversation.channelCode))
    .limit(1);
  const channel = channelRows[0] ?? null;
  let channelConfig = (channel?.config ?? null) as Record<string, unknown> | null;
  const publicChannelCode = conversation.channelCode as PublicChannelCode;
  let instagramInstanceEnabled = true;

  if (publicChannelCode === "instagram") {
    const collection = normalizeInstagramInstanceConfig(channelConfig, settings);
    const resolvedInstance =
      resolveInstagramInstance(collection, {
        instanceKey: typeof conversationMetadata?.instagramInstanceKey === "string" ? conversationMetadata.instagramInstanceKey : null,
        houseKey: typeof conversationMetadata?.instagramHouseKey === "string" ? conversationMetadata.instagramHouseKey : null,
        recipientId: typeof conversationMetadata?.instagramBusinessAccountId === "string" ? conversationMetadata.instagramBusinessAccountId : null,
        entryId: typeof conversationMetadata?.instagramRecipientId === "string" ? conversationMetadata.instagramRecipientId : null,
        senderUsername: typeof conversationMetadata?.instagramSenderUsername === "string" ? conversationMetadata.instagramSenderUsername : null,
      }) ??
      collection.instances.find(instance => instance.instanceKey === collection.defaultInstanceKey) ??
      collection.instances[0] ??
      null;
    if (resolvedInstance) {
      instagramInstanceEnabled = resolvedInstance.enabled;
      channelConfig = {
        enabledSetting: resolvedInstance.enabled ? "true" : "false",
        username: resolvedInstance.username,
        accessToken: resolvedInstance.accessToken,
        businessAccountId: resolvedInstance.businessAccountId,
        webhookUrl: resolvedInstance.webhookUrl,
        appSecret: resolvedInstance.appSecret,
        defaultInstanceKey: resolvedInstance.instanceKey,
        instances: [resolvedInstance],
      };
    }
  }

  const ready = Boolean(channel?.enabled) && instagramInstanceEnabled && hasOutboundDeliveryConfig(publicChannelCode, channelConfig);
  const contactRows = await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.id, conversation.contactId)).limit(1);
  const contact = contactRows[0] ?? null;
  const identityRows = contact
    ? await db
        .select()
        .from(schema.messagingChannelIdentities)
        .where(eq(schema.messagingChannelIdentities.contactId, contact.id))
        .orderBy(desc(schema.messagingChannelIdentities.isPrimary), desc(schema.messagingChannelIdentities.updatedAt))
    : [];
  const recipientPhone = (
    [
      contact?.phone,
      ...identityRows.flatMap(identity => [identity.externalPhone, identity.externalId]),
    ] as Array<string | null | undefined>
  )
    .map(value => normalizePhone(value))
    .find((value): value is string => Boolean(value)) ?? null;
  const instagramConversationInstanceKey =
    publicChannelCode === "instagram" && typeof conversationMetadata?.instagramInstanceKey === "string"
      ? conversationMetadata.instagramInstanceKey.trim()
      : "";
  const instagramRecipientIdentity = publicChannelCode === "instagram"
    ? identityRows.find(identity => {
        const identityMetadata = identity.metadata && typeof identity.metadata === "object" && !Array.isArray(identity.metadata) ? identity.metadata as Record<string, unknown> : null;
        const identityInstanceKey = typeof identityMetadata?.instagramInstanceKey === "string" ? identityMetadata.instagramInstanceKey.trim() : "";
        if (instagramConversationInstanceKey) return identityInstanceKey === instagramConversationInstanceKey;
        return identity.channelCode === conversation.channelCode;
      }) ?? identityRows.find(identity => identity.channelCode === conversation.channelCode) ?? null
    : null;
  const recipientExternalId = publicChannelCode === "instagram"
    ? (() => {
        const identityMetadata = instagramRecipientIdentity?.metadata && typeof instagramRecipientIdentity.metadata === "object" && !Array.isArray(instagramRecipientIdentity.metadata) ? instagramRecipientIdentity.metadata as Record<string, unknown> : null;
        const metadataSenderId = typeof conversationMetadata?.instagramSenderId === "string" ? conversationMetadata.instagramSenderId.trim() : "";
        const identitySenderId = typeof identityMetadata?.instagramSenderId === "string" ? identityMetadata.instagramSenderId.trim() : "";
        const rawSenderId = metadataSenderId || identitySenderId || instagramRecipientIdentity?.externalId?.trim() || "";
        return extractInstagramSenderId(rawSenderId) || rawSenderId || null;
      })()
    : identityRows.find(identity => identity.channelCode === conversation.channelCode)?.externalId?.trim() || null;

  return {
    conversation,
    channel,
    channelConfig,
    publicSessionId,
    recipientPhone,
    recipientExternalId,
    deliveryState: ready ? "sent" : "queued",
    deliveryReason: ready ? null : "channel_not_ready",
  } as const;
}

async function loadContactContext(contactId: string) {
  const contactRows = await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.id, contactId)).limit(1);
  const contact = contactRows[0] ?? null;
  if (!contact) throw new Error("contact_not_found");
  const customerRows = contact.customerId
    ? await db.select().from(schema.customers).where(eq(schema.customers.id, contact.customerId)).limit(1)
    : [];
  const customer = customerRows[0] ?? null;

  const identities = await db.select().from(schema.messagingChannelIdentities).where(eq(schema.messagingChannelIdentities.contactId, contactId)).orderBy(desc(schema.messagingChannelIdentities.updatedAt));
  const preferences = await db.select().from(schema.messagingPreferences).where(eq(schema.messagingPreferences.contactId, contactId)).orderBy(desc(schema.messagingPreferences.updatedAt));
  const conversations = await db
    .select()
    .from(schema.messagingConversations)
    .where(eq(schema.messagingConversations.contactId, contactId))
    .orderBy(desc(schema.messagingConversations.lastMessageAt), desc(schema.messagingConversations.updatedAt))
    .limit(3);

  return { contact, customer, identities, preferences, conversations };
}

async function loadConversationMessages(conversationId: string, limit = 8) {
  const rows = await db
    .select()
    .from(schema.messagingMessages)
    .where(eq(schema.messagingMessages.conversationId, conversationId))
    .orderBy(desc(schema.messagingMessages.createdAt))
    .limit(limit);
  return rows.reverse();
}

export async function syncTelegramWebhookFromSettings(settingsInput?: Record<string, string | undefined>) {
  try {
    const settings = settingsInput ?? (await getSettingsMap());
    const config = resolveTelegramRuntimeConfig(settings);

    if (!config.botToken) {
      return { status: "skipped" as const, reason: "missing_bot_token" };
    }

    if (!config.enabled) {
      const deleted = await deleteTelegramWebhook(config.botToken);
      if (!deleted.ok && !deleted.skipped) {
        console.warn("telegram_webhook_delete_failed", {
          status: deleted.status,
          description: deleted.description,
        });
      }
      return { status: deleted.ok ? "deleted" : "failed", reason: deleted.description ?? deleted.error };
    }

    if (!config.webhookUrl) {
      return { status: "skipped" as const, reason: "missing_webhook_url" };
    }

    const registered = await registerTelegramWebhook(config.botToken, config.webhookUrl);
    if (!registered.ok && !registered.skipped) {
      console.warn("telegram_webhook_sync_failed", {
        status: registered.status,
        description: registered.description,
        webhookUrl: config.webhookUrl,
      });
    }

    return {
      status: registered.ok ? "registered" : "failed",
      reason: registered.description ?? registered.error,
      webhookUrl: config.webhookUrl,
    };
  } catch (error) {
    console.warn("telegram_webhook_sync_skipped", {
      message: error instanceof Error ? error.message : String(error),
    });
    return { status: "failed" as const, reason: error instanceof Error ? error.message : String(error) };
  }
}

async function loadMessageById(messageId: string) {
  const normalizedMessageId = messageId.trim();
  if (!normalizedMessageId) return null;
  const rows = await db
    .select()
    .from(schema.messagingMessages)
    .where(eq(schema.messagingMessages.id, normalizedMessageId))
    .limit(1);
  return rows[0] ?? null;
}

function stripDeliveryMetadata(payload?: Record<string, unknown> | null) {
  if (!payload) return null;
  const next = { ...payload };
  delete next.deliveryState;
  delete next.deliveryProvider;
  delete next.deliveryReason;
  delete next.deliveryAck;
  delete next.deliveryProviderError;
  delete next.deliveryRetryNextAvailableAt;
  delete next.deliveryRetryBackoffMs;
  delete next.deliveryPermanentFailure;
  delete next.deliveryRetriedAt;
  delete next.deliveryRetryCount;
  delete next.retryOfMessageId;
  return next;
}

function isSyntheticTestOutboundPayload(payload?: Record<string, unknown> | null) {
  const source = typeof payload?.source === "string" ? payload.source.trim() : "";
  return source === "whatsapp_test" || payload?.synthetic === true;
}

const OUTBOUND_RETRY_BASE_BACKOFF_MS = 60_000;
const OUTBOUND_RETRY_MAX_BACKOFF_MS = 15 * 60_000;
const OUTBOUND_RETRY_MAX_ATTEMPTS = 5;

function readDeliveryRetryCount(payload?: Record<string, unknown> | null) {
  const raw = payload?.deliveryRetryCount;
  const value = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : 0;
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function isTransientDeliveryFailure(reason: string | null) {
  if (!reason) return false;
  if (reason === "transport_unreachable") return true;
  const match = reason.match(/^transport_http_(\d{3})$/);
  if (!match) return false;
  const status = Number(match[1]);
  return status === 429 || status >= 500;
}

function isRetryableOutboundStatus(status: unknown) {
  const normalized = `${status ?? ""}`.trim().toLowerCase();
  return normalized === "failed" || normalized === "queued";
}

function buildRetryBackoffMetadata(params: {
  deliveryState: string;
  deliveryReason: string | null;
  retryCount: number;
  now: Date;
}) {
  if (!isRetryableOutboundStatus(params.deliveryState)) return {};
  const transient = isTransientDeliveryFailure(params.deliveryReason);
  if (!transient) {
    return {
      deliveryPermanentFailure: true,
    };
  }

  const backoffMs = Math.min(
    OUTBOUND_RETRY_BASE_BACKOFF_MS * 2 ** Math.max(0, params.retryCount - 1),
    OUTBOUND_RETRY_MAX_BACKOFF_MS
  );
  return {
    deliveryRetryBackoffMs: backoffMs,
    deliveryRetryNextAvailableAt: new Date(params.now.getTime() + backoffMs).toISOString(),
    deliveryPermanentFailure: false,
  };
}

type WaitlistReplyDecision = "accept" | "decline" | "unknown";

export function hasReservationDetailSignal(message: string) {
  if (isGenericReservationReplyMessage(message)) return false;
  return (
    Boolean(parseReservationDate(message)) ||
    Boolean(parseReservationTime(message, true)) ||
    Boolean(parseReservationPartySize(message, true)) ||
    Boolean(parseReservationPhone(message)) ||
    Boolean(parseReservationName(message))
  );
}

export function classifyWaitlistReply(message: string): WaitlistReplyDecision {
  const normalized = normalizeFlowText(message);
  if (!normalized) return "unknown";
  const compact = normalized.replace(/[.,!?]+/g, " ").replace(/\s+/g, " ").trim();

  if (hasReservationDetailSignal(message)) return "unknown";

  const declinePatterns = [
    /\b(nao quero|não quero|nao|não|prefiro outro horario|prefiro outro horário|outro horario|outro horário|outra hora|depois|agora nao|agora não|dispenso|nao precisa|não precisa)\b/,
    /^\b(nao|não|nao quero|não quero|prefiro outro horario|prefiro outro horário|outro horario|outro horário)\b/,
  ];
  if (declinePatterns.some(pattern => pattern.test(compact))) return "decline";

  const acceptPatterns = [
    /^(sim|claro|ok|okay|certo|perfeito|pode|pode ser|pode colocar|pode me colocar|coloca(.*)?na fila|quero entrar na fila|entrar na fila|fila de espera|aceito|aceitar|deixa na fila)$/,
    /^\b(sim|claro|ok|okay|certo|perfeito|pode|pode ser|pode colocar|pode me colocar|quero entrar na fila|entrar na fila|aceito|aceitar|deixa na fila)\b/,
  ];
  if (acceptPatterns.some(pattern => pattern.test(compact))) return "accept";

  return "unknown";
}

export async function createWaitlistFromReservationDraft(params: {
  draft: ReservationDraftState;
  contact: Awaited<ReturnType<typeof loadContactContext>>["contact"];
  input: PublicMessageInput;
  houseLabel?: string | null;
}) {
  const roomId =
    params.draft.roomId ??
    (params.draft.houseKey ? await resolveReservationRoomId({ houseKey: params.draft.houseKey }) : null);

  const entry = await createWaitlistRecord({
    customerName: params.draft.name?.trim() || params.contact.displayName,
    customerPhone: params.draft.phone ?? params.input.phone ?? params.contact.phone ?? null,
    roomId,
    partySize: params.draft.partySize ?? 2,
    notes: buildWaitlistNotes({ draft: params.draft, houseLabel: params.houseLabel }),
  });

  return { entry, roomId };
}

async function loadReservationById(reservationId: string) {
  const rows = await db.select().from(schema.reservations).where(eq(schema.reservations.id, reservationId)).limit(1);
  return rows[0] ?? null;
}

async function maybeHandleReservationCancellation(params: {
  input: PublicMessageInput;
  contact: Awaited<ReturnType<typeof loadContactContext>>["contact"];
  conversationId: string;
  conversationReservationId: string | null;
  preferenceRows: Awaited<ReturnType<typeof loadContactContext>>["preferences"];
}) {
  const { input, contact, conversationId, conversationReservationId, preferenceRows } = params;
  if (!isCancellationIntent(input.message)) return null;

  const preferenceMap = buildLatestPreferenceMap(preferenceRows);
  const savedDraft = extractReservationDraft(preferenceMap[RESERVATION_DRAFT_KEY]);
  const reservationId = conversationReservationId ? savedDraft?.reservationId ?? null : null;

  if (!reservationId) {
    if (savedDraft?.active) {
      await clearPreferences(contact.id, [RESERVATION_DRAFT_KEY]);
      return {
        handled: true,
        reply: `Entendi, ${contact.displayName}. Vou encerrar a solicitação de reserva que estava em andamento. Se quiser retomar depois, é só me chamar.`,
        reservationCancelled: false,
      } as const;
    }

    return {
      handled: true,
      reply: `Oi, ${contact.displayName}. Não encontrei uma reserva vinculada a esta conversa. Se quiser, me envie o código da reserva ou a data e horário para eu localizar o atendimento correto.`,
      reservationCancelled: false,
    } as const;
  }

  const reservation = await loadReservationById(reservationId);
  if (!reservation) {
    await clearPreferences(contact.id, [RESERVATION_DRAFT_KEY]);
    return {
      handled: true,
      reply: `Oi, ${contact.displayName}. Não encontrei a reserva vinculada a esta conversa. Se quiser, me envie o código da reserva ou a data e horário para eu localizar novamente.`,
      reservationCancelled: false,
    } as const;
  }

  if (reservation.status === "cancelled") {
    await clearPreferences(contact.id, [RESERVATION_DRAFT_KEY]);
    return {
      handled: true,
      reply: reservation.code
        ? `Oi, ${contact.displayName}. A reserva ${reservation.code} já estava cancelada.`
        : `Oi, ${contact.displayName}. Essa reserva já estava cancelada.`,
      reservationCancelled: false,
    } as const;
  }

  await db
    .update(schema.reservations)
    .set({
      status: "cancelled",
      updatedAt: new Date(),
    })
    .where(eq(schema.reservations.id, reservation.id));

  await clearPreferences(contact.id, [RESERVATION_DRAFT_KEY]);
  await db
    .update(schema.messagingConversations)
    .set({
      summary: reservation.code ? `Reserva cancelada ${reservation.code}` : "Reserva cancelada",
      updatedAt: new Date(),
    })
    .where(eq(schema.messagingConversations.id, conversationId));

  return {
    handled: true,
    reply: reservation.code
      ? `Pronto, ${contact.displayName}. A reserva ${reservation.code} foi cancelada.`
      : `Pronto, ${contact.displayName}. Sua reserva foi cancelada.`,
    reservationCancelled: true,
    reservationId: reservation.id,
  } as const;
}

function normalizeServiceSectorFromMetadata(metadata?: Record<string, unknown> | null): PublicServiceSector | null {
  const candidate = metadata?.serviceSector;
  if (typeof candidate !== "string") return null;
  if (candidate === "reservation" || candidate === "complaint" || candidate === "suggestion" || candidate === "financial" || candidate === "purchases" || candidate === "commercial" || candidate === "human" || candidate === "general") {
    return candidate;
  }
  return null;
}

export async function updateConversationStatus(input: {
  conversationId: string;
  status: string;
  summary?: string | null;
  clearReservationDraft?: boolean;
  source?: RealtimeSource;
}) {
  const conversationRows = await db
    .select()
    .from(schema.messagingConversations)
    .where(eq(schema.messagingConversations.id, input.conversationId))
    .limit(1);
  const conversation = conversationRows[0] ?? null;
  if (!conversation) throw new Error("conversation_not_found");

  const shouldClearDraft = input.clearReservationDraft ? input.status !== "needs_human" : false;
  if (shouldClearDraft) {
    await clearPreferences(conversation.contactId, [RESERVATION_DRAFT_KEY]);
    await clearPreferences(conversation.contactId, [SERVICE_CAPTURE_DRAFT_KEY]);
  }

  const nextMetadata = {
    ...(conversation.metadata ?? {}),
    statusUpdatedAt: new Date().toISOString(),
    statusUpdatedSource: input.source ?? "central",
    ...(input.status === "needs_human"
      ? {
          handoffRequestedAt: new Date().toISOString(),
        }
      : shouldClearDraft
        ? {
            handbackAt: new Date().toISOString(),
          }
        : {}),
  };

  await db
    .update(schema.messagingConversations)
    .set({
      status: input.status,
      summary: input.summary ?? conversation.summary,
      metadata: nextMetadata,
      updatedAt: new Date(),
    })
    .where(eq(schema.messagingConversations.id, conversation.id));

  await emitConversationSnapshot(conversation.id, input.source ?? "central");

  return {
    conversationId: conversation.id,
    status: input.status,
  };
}

async function buildReplyForPublicMessage(
  input: PublicMessageInput,
  context: Awaited<ReturnType<typeof loadContactContext>>,
  conversation: {
    id: string;
    status: string;
    summary: string | null;
    metadata: Record<string, unknown> | null;
    reservationId?: string | null;
  }
): Promise<PublicReplyResult> {
  const settings = await getSettingsMap();
  const coupons = await getActiveCoupons();
  const recentMessages = context.conversations.length ? await loadConversationMessages(context.conversations[0].id, 20) : [];
  const preferenceMap = buildLatestPreferenceMap(context.preferences);
  const preferences = Object.entries(preferenceMap).map(([prefKey, prefValue]) => ({ prefKey, prefValue }));
  let conversationState = extractConversationDialogState(conversation.metadata ?? null);
  const preferredLanguage = detectPreferredReplyLanguage(input.message, conversationState?.preferredLanguage ?? null);
  if (preferredLanguage && conversationState?.preferredLanguage !== preferredLanguage) {
    conversationState = buildConversationDialogState({
      ...(conversationState ?? {}),
      preferredLanguage,
    });
  }
  const resolvedPreferredLanguage = preferredLanguage ?? conversationState?.preferredLanguage ?? undefined;
  const currentGreeting = buildPremiumGreeting(resolvedPreferredLanguage ?? "pt");
  const currentDateTime = getSaoPauloDateTimeLabel();
  const nowIso = new Date().toISOString();
  const publicSessionId = getPublicSessionId(input.metadata ?? null);
  const reservationBridgeDetails = parseReservationBridgeContext(input.metadata ?? null);
  const reservationBridgeContext = extractReservationBridgeContext(input.metadata ?? null);
  const effectiveContactName = reservationBridgeDetails?.attempt?.clientName?.trim() || context.contact.displayName;
  const extractedReservationDraft = extractReservationDraft(preferenceMap[RESERVATION_DRAFT_KEY]);
  const savedDraft = isReservationDraftExpired(extractedReservationDraft, new Date()) ? null : extractedReservationDraft;
  if (extractedReservationDraft && !savedDraft) {
    await clearPreferences(context.contact.id, [RESERVATION_DRAFT_KEY]);
  }
  const savedServiceDraft = extractServiceCaptureDraft(preferenceMap[SERVICE_CAPTURE_DRAFT_KEY]);
  const activeReservationDraft =
    savedDraft?.active && shouldPauseReservationDraftForMessage(input.message, input.intent ?? null)
      ? buildPausedReservationDraft(savedDraft, nowIso)
      : savedDraft;
  let conversationHouseKey = normalizeHouseKeyFromMetadata(conversation.metadata ?? null) ?? conversationState?.houseKey ?? null;
  let conversationServiceSector = normalizeServiceSectorFromMetadata(conversation.metadata ?? null) ?? conversationState?.serviceSector ?? null;
  const messageServiceSector = detectServiceSectorFromMessage(input.message, input.intent ?? null);
  let serviceSectorHint = messageServiceSector !== "general" ? messageServiceSector : savedServiceDraft?.sector ?? null;
  const detectedHouse = detectHouseFromMessage(input.message, input.metadata ?? null, undefined);
  if (detectedHouse && (detectedHouse.key === "jundiai" || detectedHouse.key === "scs")) {
    conversationHouseKey = detectedHouse.key;
    await mergeConversationMetadata(conversation.id, { selectedHouseKey: detectedHouse.key });
    conversation.metadata = {
      ...(conversation.metadata ?? {}),
      selectedHouseKey: detectedHouse.key,
    };
  }

  const humanHandoffAutoRelease = shouldAutoReleaseHumanHandoff(
    {
      status: conversation.status?.trim(),
      metadata: conversation.metadata ?? null,
      updatedAt: (conversation as { updatedAt?: Date | string | null }).updatedAt ?? null,
      lastIncomingAt: (conversation as { lastIncomingAt?: Date | string | null }).lastIncomingAt ?? null,
    },
    new Date()
  );
  if (humanHandoffAutoRelease.shouldRelease) {
    const autoReleaseSummary = "Atendimento retomado automaticamente após 10 minutos sem resposta humana";
    const releasedAtIso = new Date().toISOString();
    conversationState = buildConversationDialogState({
      ...(conversationState ?? {}),
      serviceSector: "general",
      lastUpdatedAt: releasedAtIso,
    });
    conversation.metadata = mergeConversationDialogState(
      {
        ...(conversation.metadata ?? {}),
        serviceSector: "general",
        servicePriority: "normal",
        handoffAutoReleasedAt: releasedAtIso,
        handoffAutoReleaseReason: "timeout_10m",
      },
      conversationState
    );
    conversation.status = "open";
    conversation.summary = autoReleaseSummary;
    conversationServiceSector = "general";
    serviceSectorHint = messageServiceSector !== "general" ? messageServiceSector : savedServiceDraft?.sector ?? null;
    await db
      .update(schema.messagingConversations)
      .set({
        status: "open",
        serviceSector: "general",
        priority: "normal",
        summary: autoReleaseSummary,
        metadata: conversation.metadata,
        updatedAt: new Date(),
      })
      .where(eq(schema.messagingConversations.id, conversation.id));
    console.info("conversation_handoff_auto_released", {
      conversationId: conversation.id,
      contactId: context.contact.id,
      channelCode: input.channelCode,
      requestedAt: humanHandoffAutoRelease.requestedAt,
      elapsedMs: humanHandoffAutoRelease.elapsedMs,
      remainingMs: humanHandoffAutoRelease.remainingMs,
    });
  }

  const conversationStatus = conversation.status?.trim();
  const canBypassHumanHandoff = shouldBypassHumanHandoffForMessage(input.message, input.intent ?? null);
  if (conversationStatus === "needs_human" && canBypassHumanHandoff) {
    const resumedAtIso = new Date().toISOString();
    const resumedSummary = "Atendimento retomado automaticamente para resposta do bot";
    conversationState = buildConversationDialogState({
      ...(conversationState ?? {}),
      serviceSector: "general",
      lastUpdatedAt: resumedAtIso,
    });
    conversation.metadata = mergeConversationDialogState(
      {
        ...(conversation.metadata ?? {}),
        serviceSector: "general",
        servicePriority: "normal",
        handbackAt: resumedAtIso,
        handbackReason: "low_risk_message",
      },
      conversationState
    );
    conversation.status = "open";
    conversation.summary = resumedSummary;
    conversationServiceSector = "general";
    serviceSectorHint = messageServiceSector !== "general" ? messageServiceSector : savedServiceDraft?.sector ?? null;
    await db
      .update(schema.messagingConversations)
      .set({
        status: "open",
        serviceSector: "general",
        priority: "normal",
        summary: resumedSummary,
        metadata: conversation.metadata,
        updatedAt: new Date(),
      })
      .where(eq(schema.messagingConversations.id, conversation.id));
  }
  if (conversationStatus === "needs_human" && !canBypassHumanHandoff && !isConversationCloseIntent(input.message)) {
    return {
      reply: null,
      conversationStatus: "needs_human",
      conversationSummary: conversation.summary ?? "Atendimento humano em andamento",
    };
  }

  async function syncReservationBridgeConversation() {
    if (!reservationBridgeDetails?.attempt) return;
    const clientName = reservationBridgeDetails.attempt.clientName?.trim() || null;
    const clientPhone = reservationBridgeDetails.attempt.clientPhone?.trim() || null;
    const clientEmail = reservationBridgeDetails.attempt.clientEmail?.trim() || null;
    const bridgedReservationId =
      reservationBridgeDetails.reservationId && reservationBridgeDetails.outcome?.kind === "success"
        ? reservationBridgeDetails.reservationId
        : null;
    let resolvedReservationId: string | null = null;
    if (bridgedReservationId) {
      const reservationRows = await db
        .select({ id: schema.reservations.id })
        .from(schema.reservations)
        .where(eq(schema.reservations.id, bridgedReservationId))
        .limit(1);
      resolvedReservationId = reservationRows[0]?.id ?? null;
    }
    const summaryLabel = clientName || reservationBridgeDetails.attempt.roomLabel || "Reserva";

    const contactUpdate: Record<string, unknown> = {
      lastSeenAt: new Date(),
      updatedAt: new Date(),
      sourceChannel: input.channelCode,
    };
    if (clientName) contactUpdate.displayName = clientName;
    if (clientPhone) contactUpdate.phone = clientPhone;
    if (clientEmail) contactUpdate.email = clientEmail;
    await db.update(schema.messagingContacts).set(contactUpdate).where(eq(schema.messagingContacts.id, context.contact.id));

    if (context.customer?.id) {
      const customerUpdate: Record<string, unknown> = {
        updatedAt: new Date(),
        lastContactAt: new Date(),
        lastChannel: input.channelCode,
      };
      if (clientName) customerUpdate.name = clientName;
      if (clientPhone) customerUpdate.phone = clientPhone;
      await db.update(schema.customers).set(customerUpdate).where(eq(schema.customers.id, context.customer.id));
    }

    const metadataPatch: Record<string, unknown> = {
      lastReservationBridgeAt: nowIso,
      lastReservationBridgeSummary: summaryLabel,
    };
    if (reservationBridgeDetails.attempt.houseKey) {
      metadataPatch.selectedHouseKey = reservationBridgeDetails.attempt.houseKey;
    }
    if (bridgedReservationId) {
      metadataPatch.lastReservationBridgeId = bridgedReservationId;
    }
    await mergeConversationMetadata(conversation.id, metadataPatch);

    const conversationUpdate: Record<string, unknown> = {
      summary: summaryLabel,
      updatedAt: new Date(),
    };
    if (resolvedReservationId) {
      conversationUpdate.reservationId = resolvedReservationId;
    }
    await db.update(schema.messagingConversations).set(conversationUpdate).where(eq(schema.messagingConversations.id, conversation.id));

    conversation.summary = summaryLabel;
    if (resolvedReservationId) {
      conversation.reservationId = resolvedReservationId;
    }
    conversation.metadata = {
      ...(conversation.metadata ?? {}),
      ...metadataPatch,
    };
  }

  if (reservationBridgeDetails) {
    await syncReservationBridgeConversation();
  }

  if (isConversationCloseIntent(input.message)) {
    await clearPublicConversationDrafts(context.contact.id);
    const closedAt = new Date().toISOString();
    const closedMetadata = buildClosedConversationMetadata(conversation.metadata ?? null, closedAt, "customer_requested");
    await db
      .update(schema.messagingConversations)
      .set({
        status: "resolved",
        serviceSector: "general",
        priority: "normal",
        summary: "Conversa encerrada pelo cliente",
        metadata: closedMetadata,
        reservationId: null,
        updatedAt: new Date(),
      })
      .where(eq(schema.messagingConversations.id, conversation.id));
    conversation.status = "resolved";
    conversation.summary = "Conversa encerrada pelo cliente";
    conversation.reservationId = null;
    conversation.metadata = closedMetadata;
    return {
      reply: "Perfeito. Vou encerrar por aqui. Se quiser retomar depois, e so me chamar. 🍻",
      conversationStatus: "resolved",
      conversationSummary: "Conversa encerrada pelo cliente",
      quickReplies: buildPublicQuickReplies({
        channelCode: input.channelCode,
        intent: input.intent ?? null,
        routeTag: null,
        responseText: "encerrar",
        language: resolvedPreferredLanguage,
      }),
    };
  }

  const analysis = await analyzePublicMessage({
    channelCode: input.channelCode,
    contactName: effectiveContactName,
    message: input.message,
    preferredLanguage: resolvedPreferredLanguage,
    intentHint: input.intent ?? null,
    history: recentMessages.map(msg => ({ role: msg.role, content: msg.content })),
    events: await getUpcomingEvents(8, conversationHouseKey),
    preferences,
    currentHouseKey: conversationHouseKey,
    reservationDraft: toReservationDraftSnapshot(activeReservationDraft),
    explicitHouseKey: detectedHouse?.key ?? null,
    restaurantLabel: settings.restaurant_name?.trim() || "Holy Water",
    serviceSectorHint,
    currentGreeting,
    currentDateTime,
    bridgeContext: reservationBridgeContext,
    customerSnapshot: context.customer
      ? {
          name: context.customer.name,
          phone: context.customer.phone ?? null,
          company: context.customer.company ?? null,
          historySummary: context.customer.historySummary ?? null,
        }
      : null,
  });

  const analysisHouseKey = analysis.house.key && analysis.house.confidence >= 0.8 && (analysis.house.key === "jundiai" || analysis.house.key === "scs") ? analysis.house.key : null;
  const resolvedHouseKey = ((detectedHouse?.key === "jundiai" || detectedHouse?.key === "scs") ? detectedHouse.key : null) ??
    analysisHouseKey ??
    (conversationHouseKey === "jundiai" || conversationHouseKey === "scs" ? conversationHouseKey : null) ??
    null;
  if (!conversationHouseKey && resolvedHouseKey) {
    conversationHouseKey = resolvedHouseKey;
  }
  const events = await getUpcomingEvents(6, resolvedHouseKey);
  const houseKnowledge = buildPublicAssistantKnowledgeBlock({ houseKey: resolvedHouseKey ?? null, events });
  const conversationPlan = buildPublicConversationPlan({
    analysis,
    message: input.message,
    conversationMetadata: conversation.metadata ?? null,
    recentMessages,
    conversationHouseKey,
    detectedHouseKey: detectedHouse?.key ?? null,
    resolvedHouseKey: resolvedHouseKey ?? null,
    houseKnowledge,
    events,
    contactName: effectiveContactName,
    language: resolvedPreferredLanguage,
  });

  const managerCheckRequested =
    conversationPlan.replyResolution.routeTag === "manager-check" ||
    isLikelyUnconfirmedOperationalQuestion(input.message, houseKnowledge);
  if (managerCheckRequested) {
    const houseLabel = resolvedHouseKey
      ? getHouseByKey(resolvedHouseKey)?.label ?? resolvedHouseKey
      : conversationHouseKey
        ? getHouseByKey(conversationHouseKey)?.label ?? conversationHouseKey
        : "Nao informada";
    const managerSeedReply =
      conversationPlan.replyResolution.routeTag === "manager-check"
        ? conversationPlan.replyResolution.seedReply
        : buildPremiumUnknownInfoFallbackReply(effectiveContactName, resolvedPreferredLanguage ?? "pt");
    const managerSummary =
      conversationPlan.replyResolution.routeTag === "manager-check"
        ? conversationPlan.replyResolution.conversationSummary ?? null
        : resolvedPreferredLanguage === "en"
          ? "Information pending manager confirmation"
          : "Informacao pendente de confirmacao";
    const managerAlertText = buildTelegramManagerAlertText("Consulta sem confirmacao", [
      ["Canal", input.channelCode],
      ["Cliente", effectiveContactName],
      ["Unidade", houseLabel],
      ["Pergunta", input.message],
      ["Resposta sugerida", managerSeedReply],
    ]);
    await createTelegramAlertSafe({
      alertType: "public_knowledge_gap",
      severity: "info",
      title: "Consulta sem confirmacao",
      message: managerAlertText,
      deliveryChannel: "telegram",
      contactId: context.contact.id,
      conversationId: conversation.id,
      payload: {
        channelCode: input.channelCode,
        houseKey: resolvedHouseKey ?? conversationHouseKey ?? null,
        contactName: effectiveContactName,
        question: input.message,
      },
    });

    return {
      reply: await finalizeReply(managerSeedReply, mapAnalysisIntentToComposerIntent(analysis.intent) ?? undefined),
      handoffRequested: true,
      conversationSummary: managerSummary ?? conversation.summary ?? undefined,
      quickReplies: buildPublicQuickReplies({
        channelCode: input.channelCode,
        intent: "other",
        routeTag: "manager-check",
        handoffRequested: true,
        responseText: managerSeedReply,
        language: resolvedPreferredLanguage,
      }),
    };
  }

  async function finalizeReply(
    seedReply: string,
    intentOverride?: PublicMessageInput["intent"],
    stateOverride?: Partial<ConversationDialogState>,
    intentStateKeyOverride?: ConversationIntentKey
  ) {
    const cleanSeed = seedReply.trim();
    if (!cleanSeed) return cleanSeed;

    const polished = await composePublicReply({
      channelCode: input.channelCode,
      contactName: effectiveContactName,
      message: input.message,
      seedReply: cleanSeed,
      intent: intentOverride ?? input.intent ?? mapAnalysisIntentToComposerIntent(analysis.intent) ?? undefined,
      currentGreeting: conversationPlan.policy.shouldUseGreeting ? currentGreeting : null,
      currentDateTime,
      history: recentMessages.map(msg => ({ role: msg.role, content: msg.content })),
      settings,
      events,
      preferences,
      coupons,
      houseKnowledge,
      bridgeContext: reservationBridgeContext,
      currentHouseLabel: resolvedHouseKey
        ? (getHouseByKey(resolvedHouseKey)?.label ?? null)
        : conversationHouseKey
          ? (getHouseByKey(conversationHouseKey)?.label ?? null)
          : null,
      hasPriorAssistantReply: conversationPlan.policy.hasPriorAssistantReply,
      missingFields: analysis.missingFields,
      responseSummary: analysis.responseSummary,
      executionSummary: analysis.executionSummary,
      routeTag: conversationPlan.replyResolution.routeTag,
      responseLanguage: resolvedPreferredLanguage,
    });

    const baseReply = polished.reply?.trim() || cleanSeed;
    const previousDecisionReplyPreview = (conversation.metadata as { lastConversationDecision?: { replyPreview?: string | null } } | null)?.lastConversationDecision?.replyPreview ?? null;
    const isRepeatedClarification =
      analysis.action === "clarify" &&
      Boolean(previousDecisionReplyPreview) &&
      normalizeFlowText(baseReply) === normalizeFlowText(previousDecisionReplyPreview ?? "");
    const reply = isRepeatedClarification
      ? `So para eu seguir certinho: ${baseReply}`
      : baseReply;
    const isReservationDialogIntent =
      analysis.intent === "reservation" ||
      analysis.action === "reservation_create" ||
      analysis.action === "reservation_continue" ||
      analysis.action === "reservation_cancel";
    const nextDialogState = buildConversationDialogState({
      ...(conversationState ?? {}),
      houseKey: stateOverride?.houseKey ?? resolvedHouseKey ?? conversationState?.houseKey ?? null,
      serviceSector: stateOverride?.serviceSector ?? analysis.serviceSector ?? conversationServiceSector ?? conversationState?.serviceSector ?? null,
      preferredLanguage: resolvedPreferredLanguage ?? null,
      lastIntent: stateOverride?.lastIntent ?? analysis.intent,
      lastAction: stateOverride?.lastAction ?? analysis.action,
      lastGreetingAt: conversationPlan.policy.shouldUseGreeting && polished.greeted ? nowIso : conversationState?.lastGreetingAt ?? null,
      lastAssistantAt: nowIso,
      lastUserAt: nowIso,
      lastReservationStep: stateOverride?.lastReservationStep ?? (isReservationDialogIntent ? savedDraft?.step ?? conversationState?.lastReservationStep ?? null : null),
      lastReservationDate: stateOverride?.lastReservationDate ?? (isReservationDialogIntent ? savedDraft?.date ?? conversationState?.lastReservationDate ?? null : null),
      lastReservationTime: stateOverride?.lastReservationTime ?? (isReservationDialogIntent ? savedDraft?.time ?? conversationState?.lastReservationTime ?? null : null),
      lastUpdatedAt: nowIso,
    });
    const nextDialogStateWithIntent = upsertConversationIntentState(
      nextDialogState,
      intentStateKeyOverride ?? mapPublicIntentToConversationIntentKey(analysis.intent),
      {
        status: analysis.action === "reservation_cancel" ? "cancelled" : analysis.shouldClarify ? "active" : "completed",
        summary: analysis.responseSummary,
      },
      nowIso
    );
    const decisionAudit = buildConversationDecisionAudit({
      conversationId: conversation.id,
      contactId: context.contact.id,
      channelCode: input.channelCode,
      route: conversationPlan.policy.route,
      routeTag: conversationPlan.replyResolution.routeTag,
      houseKey: nextDialogStateWithIntent.houseKey,
      serviceSector: nextDialogStateWithIntent.serviceSector,
      intent: nextDialogStateWithIntent.lastIntent,
      action: nextDialogStateWithIntent.lastAction,
      analysis,
      replySource: polished.replySource,
      shouldUseGreeting: conversationPlan.policy.shouldUseGreeting,
      hasPriorAssistantReply: conversationPlan.policy.hasPriorAssistantReply,
      reply,
      state: nextDialogStateWithIntent,
    });
    logConversationDecision(decisionAudit);

    const nextMetadata = mergeConversationDialogState(conversation.metadata ?? null, nextDialogStateWithIntent);
    const metadataWithAudit = {
      ...nextMetadata,
      lastConversationDecision: decisionAudit,
      lastConversationDecisionAt: decisionAudit.at,
    };
    await mergeConversationMetadata(conversation.id, metadataWithAudit);
    conversation.metadata = metadataWithAudit;
    conversationState = nextDialogStateWithIntent;

    return reply;
  }

  const cancellationFlow = await maybeHandleReservationCancellation({
    input,
    contact: context.contact,
    conversationId: conversation.id,
    conversationReservationId: conversation.reservationId ?? null,
    preferenceRows: context.preferences,
  });
  if (cancellationFlow?.reply !== undefined) {
    return {
      reply: await finalizeReply(cancellationFlow.reply, "reservation"),
      conversationStatus: cancellationFlow.reservationCancelled ? "open" : conversationStatus ?? "open",
      conversationSummary: cancellationFlow.reservationCancelled ? "Reserva cancelada" : (conversation.summary ?? undefined),
      quickReplies: buildPublicQuickReplies({
        channelCode: input.channelCode,
        intent: "reservation",
        routeTag: "analysis",
        conversationStatus: cancellationFlow.reservationCancelled ? "open" : conversationStatus ?? "open",
        responseText: cancellationFlow.reply,
        language: resolvedPreferredLanguage,
      }),
    };
  }

  if (!reservationBridgeContext) {
    const reservationFlow = await maybeHandleReservationConversation({
      input,
      contact: context.contact,
      conversationId: conversation.id,
      conversationHouseKey: resolvedHouseKey,
      settings,
      preferenceRows: context.preferences,
      analysis,
      preferredLanguage: resolvedPreferredLanguage,
    });
    if (reservationFlow?.reply) {
      const compoundLead = buildCompoundInformationLead({
        message: input.message,
        primaryIntent: analysis.intent,
        houseKey: resolvedHouseKey,
        events,
        language: resolvedPreferredLanguage,
      });
      const seedReply = compoundLead
        ? `${compoundLead}\n\nSobre a reserva: ${reservationFlow.reply}`
        : reservationFlow.reply;
      return {
        reply: await finalizeReply(seedReply, "reservation"),
        quickReplies: buildPublicQuickReplies({
        channelCode: input.channelCode,
        intent: "reservation",
        routeTag: "analysis",
        responseText: seedReply,
        language: resolvedPreferredLanguage,
      }),
    };
  }
  }

  const serviceSectorFlow = await maybeHandleServiceSectorConversation({
    input,
    contact: context.contact,
    customer: context.customer,
    conversationId: conversation.id,
    conversationMetadata: conversation.metadata ?? null,
    preferenceRows: context.preferences,
    analysis,
  });
  if (serviceSectorFlow?.reply) {
    return {
      reply: await finalizeReply(serviceSectorFlow.reply, "other", undefined, "service"),
      handoffRequested: serviceSectorFlow.handoffRequested ?? false,
      conversationStatus: serviceSectorFlow.conversationStatus ?? conversation.status,
      conversationSummary: serviceSectorFlow.conversationSummary ?? conversation.summary ?? undefined,
      quickReplies: buildPublicQuickReplies({
        channelCode: input.channelCode,
        intent: "other",
        routeTag: "analysis",
        conversationStatus: serviceSectorFlow.conversationStatus ?? conversation.status,
        handoffRequested: serviceSectorFlow.handoffRequested ?? false,
        responseText: serviceSectorFlow.reply,
        language: resolvedPreferredLanguage,
      }),
    };
  }

  const careerFlow = await maybeHandleCareerConversation({
    input,
    contact: context.contact,
    customer: context.customer,
    conversationId: conversation.id,
    preferenceRows: context.preferences,
  });
  if (careerFlow?.reply) {
    return {
      reply: await finalizeReply(careerFlow.reply, "other", undefined, "jobs"),
      conversationStatus: careerFlow.conversationStatus ?? conversation.status,
      conversationSummary: careerFlow.conversationSummary ?? conversation.summary ?? undefined,
      quickReplies: careerFlow.quickReplies ?? null,
    };
  }

  if (conversationPlan.replyResolution.routeTag === "information") {
    const infoHouseKey = resolvedHouseKey ?? conversationHouseKey ?? null;
    return {
      reply: await finalizeReply(conversationPlan.replyResolution.seedReply, mapAnalysisIntentToComposerIntent(analysis.intent), {
        houseKey: infoHouseKey,
        lastIntent: analysis.intent,
      }),
      conversationSummary: conversationPlan.replyResolution.conversationSummary ?? conversation.summary ?? undefined,
      quickReplies: buildPublicQuickReplies({
        channelCode: input.channelCode,
        intent: mapAnalysisIntentToComposerIntent(analysis.intent) ?? null,
        routeTag: conversationPlan.replyResolution.routeTag,
        responseText: conversationPlan.replyResolution.seedReply,
        language: resolvedPreferredLanguage,
      }),
    };
  }

  return {
    reply: await finalizeReply(conversationPlan.replyResolution.seedReply, mapAnalysisIntentToComposerIntent(analysis.intent)),
    quickReplies: buildPublicQuickReplies({
      channelCode: input.channelCode,
      intent: mapAnalysisIntentToComposerIntent(analysis.intent) ?? null,
      routeTag: conversationPlan.replyResolution.routeTag,
      responseText: conversationPlan.replyResolution.seedReply,
      language: resolvedPreferredLanguage,
    }),
  };
}

export async function ensureMessagingChannels() {
  await syncMessagingChannelsFromSettings();
  await syncTelegramWebhookFromSettings();
  await flushTelegramManagerNotificationOutbox(10);
  const { flushPublicInboundMessageQueue } = await import("./publicInboundQueue");
  await flushPublicInboundMessageQueue(25);
}

export async function getMessagingStatus(): Promise<PublicMessagingStatus> {
  const [settingsRows, channels, conversationActivityRows, outboundDeliveryRows, contacts, conversations, messages, alerts, tasks, documents, managerContacts] = await Promise.all([
    db.select().from(schema.settings),
    db.select().from(schema.messagingChannels).orderBy(schema.messagingChannels.kind, schema.messagingChannels.name),
    db
      .select({
        channelCode: schema.messagingConversations.channelCode,
        lastMessageAt: schema.messagingConversations.lastMessageAt,
        lastIncomingAt: schema.messagingConversations.lastIncomingAt,
        lastOutgoingAt: schema.messagingConversations.lastOutgoingAt,
      })
      .from(schema.messagingConversations),
    db
      .select({
        status: schema.messagingMessages.status,
        payload: schema.messagingMessages.payload,
        createdAt: schema.messagingMessages.createdAt,
      })
      .from(schema.messagingMessages)
      .where(eq(schema.messagingMessages.direction, "outbound"))
      .orderBy(desc(schema.messagingMessages.createdAt))
      .limit(200),
    db.$count(schema.messagingContacts),
    db.$count(schema.messagingConversations),
    db.$count(schema.messagingMessages),
    db.$count(schema.messagingAlerts),
    db.$count(schema.managerTasks),
      db.$count(schema.managerDocuments),
      db.$count(schema.managerContacts),
    ]);
  const settingsMap = Object.fromEntries(settingsRows.map(row => [row.key, row.value ?? ""]));
  const activityByChannel = summarizeChannelActivity(
    conversationActivityRows.map(conversation => ({
      channelCode: conversation.channelCode,
      lastMessageAt: conversation.lastMessageAt,
      lastIncomingAt: conversation.lastIncomingAt,
      lastOutgoingAt: conversation.lastOutgoingAt,
    }))
  );
  const deliveryByChannel = summarizeChannelDelivery(outboundDeliveryRows);
  const diagnostics = channels.map(channel =>
      buildChannelDiagnostics(channel as any, activityByChannel.get(channel.code) ?? null, deliveryByChannel.get(channel.code) ?? null)
    );
  const instagramChannel = channels.find(channel => channel.code === "instagram") ?? null;
  const instagramInstances = normalizeInstagramInstanceConfig((instagramChannel?.config ?? null) as Record<string, unknown> | null, settingsMap);

  return {
    channels: channels.map(channel => toPublicMessagingChannel(channel as PublicMessagingChannel)),
    diagnostics,
    instagramInstances: toPublicInstagramInstanceCollection(instagramInstances),
    counts: {
      contacts,
      conversations,
      messages,
      alerts,
      tasks,
      documents,
      managerContacts,
    },
  };
}

export async function listMessagingChannels(): Promise<PublicMessagingChannel[]> {
  const channels = await db.select().from(schema.messagingChannels).orderBy(schema.messagingChannels.kind, schema.messagingChannels.name);
  return channels.map(channel => toPublicMessagingChannel(channel as PublicMessagingChannel));
}

function toText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function preserveInstagramSecretValue(nextValue: unknown, fallbackValue: string | null | undefined) {
  const nextText = toText(nextValue);
  if (!nextText || isSecretMarker(nextText)) return fallbackValue ?? "";
  return nextText;
}

function mergeInstagramChannelConfigForPersist(
  incomingConfig: Record<string, unknown>,
  currentConfig: Record<string, unknown> | null | undefined,
  settings: Record<string, string | undefined>
) {
  const normalizedCurrent = normalizeInstagramInstanceConfig(currentConfig, settings);
  const currentByKey = new Map(normalizedCurrent.instances.map(instance => [instance.instanceKey, instance]));
  const currentDefault = normalizedCurrent.defaultInstanceKey;
  const incomingInstances = Array.isArray(incomingConfig.instances) ? incomingConfig.instances : [];

  if (!incomingInstances.length) {
    return buildInstagramChannelConfig(settings, currentConfig);
  }

  const mergedInstances = incomingInstances.map((rawInstance, index) => {
    const record = rawInstance && typeof rawInstance === "object" && !Array.isArray(rawInstance) ? (rawInstance as Record<string, unknown>) : {};
    const instanceKey = toText(record.instanceKey) || currentDefault || `instagram_instance_${index + 1}`;
    const fallbackInstance = currentByKey.get(instanceKey) ?? normalizedCurrent.instances[index] ?? null;

    return {
      instanceKey,
      houseKey: typeof record.houseKey === "string" ? record.houseKey.trim() || null : fallbackInstance?.houseKey ?? null,
      username: typeof record.username === "string" ? record.username.trim() : fallbackInstance?.username ?? "",
      businessAccountId: typeof record.businessAccountId === "string" ? record.businessAccountId.trim() : fallbackInstance?.businessAccountId ?? "",
      accessToken: preserveInstagramSecretValue(record.accessToken, fallbackInstance?.accessToken),
      appSecret: preserveInstagramSecretValue(record.appSecret, fallbackInstance?.appSecret),
      webhookUrl: typeof record.webhookUrl === "string" ? record.webhookUrl.trim() : fallbackInstance?.webhookUrl ?? "",
      enabled: typeof record.enabled === "boolean" ? record.enabled : fallbackInstance?.enabled ?? true,
    };
  });

  const persistedConfig = {
    ...incomingConfig,
    defaultInstanceKey: toText(incomingConfig.defaultInstanceKey) || currentDefault || mergedInstances[0]?.instanceKey || null,
    instances: mergedInstances,
  };

  const validated = normalizeInstagramInstanceConfig(persistedConfig, settings);
  if (!validated.instances.length) {
    return buildInstagramChannelConfig(settings, currentConfig);
  }

  return persistedConfig;
}

export async function upsertInstagramChannelConfig(input: { config: Record<string, unknown>; enabled?: boolean | null }) {
  const settings = await getSettingsMap();

  const currentRows = await db
    .select()
    .from(schema.messagingChannels)
    .where(eq(schema.messagingChannels.code, "instagram"))
    .limit(1);
  const current = currentRows[0] ?? null;
  const enabled = typeof input.enabled === "boolean" ? input.enabled : current?.enabled ?? isTruthySetting(settings.instagram_enabled ?? "true");
  const incomingConfig = input.config && typeof input.config === "object" && !Array.isArray(input.config) ? input.config : {};
  const persistedConfig = mergeInstagramChannelConfigForPersist(
    incomingConfig,
    (current?.config as Record<string, unknown> | null) ?? null,
    settings
  );

  if (!persistedConfig) {
    throw new Error("invalid_instagram_config");
  }

  await db
    .insert(schema.messagingChannels)
    .values({
      code: "instagram",
      name: current?.name ?? "Instagram",
      kind: current?.kind ?? "public",
      provider: current?.provider ?? "meta",
      enabled,
      config: persistedConfig as Record<string, unknown>,
    })
    .onDuplicateKeyUpdate({
      set: {
        name: current?.name ?? "Instagram",
        kind: current?.kind ?? "public",
        provider: current?.provider ?? "meta",
        enabled,
        config: persistedConfig as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });

  const rows = await db
    .select()
    .from(schema.messagingChannels)
    .where(eq(schema.messagingChannels.code, "instagram"))
    .limit(1);
  return rows[0] ?? null;
}

export async function listMessagingContacts(limit = 50, q?: string) {
  const query = q?.trim();
  if (query) {
    return db
      .select()
      .from(schema.messagingContacts)
      .where(
        or(
          like(schema.messagingContacts.displayName, `%${query}%`),
          like(schema.messagingContacts.phone, `%${query}%`),
          like(schema.messagingContacts.email, `%${query}%`),
          like(schema.messagingContacts.notes, `%${query}%`)
        )
      )
      .orderBy(desc(schema.messagingContacts.updatedAt))
      .limit(limit);
  }

  return db.select().from(schema.messagingContacts).orderBy(desc(schema.messagingContacts.updatedAt)).limit(limit);
}

export async function listMessagingConversations(limit = 50, filters?: { channelCode?: MessagingChannelCode; status?: string; q?: string }) {
  const query = filters?.q?.trim();
  const channelCode = filters?.channelCode;
  const status = filters?.status;
  const operationalStatus = status === "unread" || status === "delivery_failed" || status === "delivery_queued" ? status : null;
  const conversationStatus = operationalStatus ? null : status;

  const clauses = [] as any[];
  if (channelCode) clauses.push(eq(schema.messagingConversations.channelCode, channelCode));
  if (conversationStatus) clauses.push(eq(schema.messagingConversations.status, conversationStatus));
  if (query) {
    clauses.push(
      or(
        like(schema.messagingConversations.summary, `%${query}%`),
        like(schema.messagingConversations.channelCode, `%${query}%`),
        like(schema.messagingContacts.displayName, `%${query}%`)
      )
    );
  }

  const selection = {
    id: schema.messagingConversations.id,
    contactId: schema.messagingConversations.contactId,
    channelCode: schema.messagingConversations.channelCode,
    status: schema.messagingConversations.status,
    summary: schema.messagingConversations.summary,
    lastMessageAt: schema.messagingConversations.lastMessageAt,
    lastIncomingAt: schema.messagingConversations.lastIncomingAt,
    lastOutgoingAt: schema.messagingConversations.lastOutgoingAt,
    updatedAt: schema.messagingConversations.updatedAt,
    reservationId: schema.messagingConversations.reservationId,
    contactDisplayName: schema.messagingContacts.displayName,
    contactPhone: schema.messagingContacts.phone,
    contactEmail: schema.messagingContacts.email,
  };

  const queryBuilder = db
    .select(selection)
    .from(schema.messagingConversations)
    .leftJoin(schema.messagingContacts, eq(schema.messagingConversations.contactId, schema.messagingContacts.id));

  const fetchLimit = operationalStatus ? Math.max(limit * 4, 100) : limit;
  const rows = clauses.length
    ? await queryBuilder.where(and(...clauses)).orderBy(desc(schema.messagingConversations.lastMessageAt), desc(schema.messagingConversations.updatedAt)).limit(fetchLimit)
    : await queryBuilder.orderBy(desc(schema.messagingConversations.lastMessageAt), desc(schema.messagingConversations.updatedAt)).limit(fetchLimit);

  const conversationIds = rows.map(row => row.id).filter(Boolean);
  const deliveryRows = conversationIds.length
    ? await db
        .select({
          conversationId: schema.messagingMessages.conversationId,
          status: schema.messagingMessages.status,
        })
        .from(schema.messagingMessages)
        .where(
          and(
            inArray(schema.messagingMessages.conversationId, conversationIds),
            eq(schema.messagingMessages.direction, "outbound"),
            inArray(schema.messagingMessages.status, ["failed", "queued"])
          )
        )
    : [];
  const failedConversationIds = new Set(deliveryRows.filter(row => row.status === "failed").map(row => row.conversationId));
  const queuedConversationIds = new Set(deliveryRows.filter(row => row.status === "queued").map(row => row.conversationId));

  const enrichedRows = rows.map(row => {
    const lastIncomingAt = toIsoTimestamp(row.lastIncomingAt);
    const lastOutgoingAt = toIsoTimestamp(row.lastOutgoingAt);
    return {
      ...row,
      hasUnreadInbound: Boolean(lastIncomingAt && (!lastOutgoingAt || lastIncomingAt > lastOutgoingAt)),
      hasFailedOutbound: failedConversationIds.has(row.id),
      hasQueuedOutbound: queuedConversationIds.has(row.id),
    };
  });

  const filteredRows = operationalStatus === "unread"
    ? enrichedRows.filter(row => row.hasUnreadInbound)
    : operationalStatus === "delivery_failed"
      ? enrichedRows.filter(row => row.hasFailedOutbound)
      : operationalStatus === "delivery_queued"
        ? enrichedRows.filter(row => row.hasQueuedOutbound)
        : enrichedRows;

  return filteredRows.slice(0, limit);
}

export async function listMessagingAlerts(limit = 20) {
  return db.select().from(schema.messagingAlerts).orderBy(desc(schema.messagingAlerts.createdAt)).limit(limit);
}

export async function listManagerTasks(limit = 20) {
  return db.select().from(schema.managerTasks).orderBy(desc(schema.managerTasks.createdAt)).limit(limit);
}

export async function listManagerDocuments(limit = 20) {
  return db.select().from(schema.managerDocuments).orderBy(desc(schema.managerDocuments.createdAt)).limit(limit);
}

export async function listManagerContacts(limit = 20) {
  return db.select().from(schema.managerContacts).orderBy(desc(schema.managerContacts.updatedAt)).limit(limit);
}

export async function getConversationBundle(conversationId: string) {
  const conversationRows = await db.select().from(schema.messagingConversations).where(eq(schema.messagingConversations.id, conversationId)).limit(1);
  const conversation = conversationRows[0] ?? null;
  if (!conversation) return null;

  const contactRows = await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.id, conversation.contactId)).limit(1);
  const contact = contactRows[0] ?? null;
  const identities = await db.select().from(schema.messagingChannelIdentities).where(eq(schema.messagingChannelIdentities.contactId, conversation.contactId)).orderBy(desc(schema.messagingChannelIdentities.updatedAt));
  const preferences = await db.select().from(schema.messagingPreferences).where(eq(schema.messagingPreferences.contactId, conversation.contactId)).orderBy(desc(schema.messagingPreferences.updatedAt));
  const messages = await db.select().from(schema.messagingMessages).where(eq(schema.messagingMessages.conversationId, conversation.id)).orderBy(schema.messagingMessages.createdAt);
  const alerts = await db.select().from(schema.messagingAlerts).where(eq(schema.messagingAlerts.conversationId, conversation.id)).orderBy(desc(schema.messagingAlerts.createdAt));

  return { conversation, contact, identities, preferences, messages, alerts };
}

export async function ingestPublicMessage(input: PublicMessageInput) {
  const normalizedContract = normalizeInboundMessage({
    channelCode: input.channelCode,
    externalId: input.externalId,
    messageId: input.messageId ?? null,
    displayName: input.displayName,
    phone: input.phone ?? null,
    email: input.email ?? null,
    message: input.message,
    intent: input.intent ?? null,
    partySize: input.partySize ?? null,
    attachments: input.attachments ?? null,
    metadata: input.metadata ?? null,
    preferences: input.preferences ?? null,
  });
  const externalId = normalizedContract.externalId;
  const messageExternalId = normalizedContract.messageId;
  const existingInbound = await loadMessageByExternalId(messageExternalId);
  if (existingInbound) {
    const bundle = await getConversationBundle(existingInbound.conversationId);
    if (!bundle || !bundle.contact) throw new Error("contact_not_found");

    return {
      contact: bundle.contact,
      conversation: bundle.conversation,
      incoming: existingInbound,
      outgoing: null,
      reply: null,
    };
  }

  const normalizedInput: PublicMessageInput = {
    channelCode: normalizedContract.channelCode,
    externalId,
    messageId: messageExternalId,
    displayName: normalizedContract.displayName,
    phone: normalizedContract.phone,
    email: normalizedContract.email,
    message: normalizedContract.message,
    intent: normalizedContract.intent ?? inferIntentFromMessage(normalizedContract.message),
    partySize: normalizedContract.partySize,
    attachments: normalizedContract.attachments,
    metadata: normalizedContract.metadata,
    preferences: normalizedContract.preferences,
  };
  const contact = await ensureCustomerAndContact(normalizedInput);
  const conversation = await findOrCreateConversation(contact.id, normalizedInput.channelCode);
  const publicSessionId = getPublicSessionId(normalizedInput.metadata ?? null);
  const instagramConversationMetadata =
    normalizedInput.channelCode === "instagram" && normalizedInput.metadata ? normalizedInput.metadata : null;
  const instagramConversationInstanceKey =
    typeof instagramConversationMetadata?.instagramInstanceKey === "string" ? instagramConversationMetadata.instagramInstanceKey.trim() : "";
  const instagramConversationHouseKey =
    typeof instagramConversationMetadata?.instagramHouseKey === "string" ? instagramConversationMetadata.instagramHouseKey.trim() : "";
  const instagramConversationBusinessAccountId =
    typeof instagramConversationMetadata?.instagramBusinessAccountId === "string" ? instagramConversationMetadata.instagramBusinessAccountId.trim() : "";
  const instagramConversationSenderId =
    typeof instagramConversationMetadata?.instagramSenderId === "string" ? instagramConversationMetadata.instagramSenderId.trim() : "";
  const instagramConversationSenderUsername =
    typeof instagramConversationMetadata?.instagramSenderUsername === "string" ? instagramConversationMetadata.instagramSenderUsername.trim() : "";
  const instagramConversationRecipientId =
    typeof instagramConversationMetadata?.instagramRecipientId === "string" ? instagramConversationMetadata.instagramRecipientId.trim() : "";
  const conversationMetadataPatch: Record<string, unknown> = {
    publicChannelCode: normalizedInput.channelCode,
    publicExternalId: normalizedInput.externalId,
  };
  if (publicSessionId) conversationMetadataPatch.publicSessionId = publicSessionId;
  if (instagramConversationInstanceKey) conversationMetadataPatch.instagramInstanceKey = instagramConversationInstanceKey;
  if (instagramConversationHouseKey) conversationMetadataPatch.instagramHouseKey = instagramConversationHouseKey;
  if (instagramConversationBusinessAccountId) conversationMetadataPatch.instagramBusinessAccountId = instagramConversationBusinessAccountId;
  if (instagramConversationSenderId) conversationMetadataPatch.instagramSenderId = instagramConversationSenderId;
  if (instagramConversationSenderUsername) conversationMetadataPatch.instagramSenderUsername = instagramConversationSenderUsername;
  if (instagramConversationRecipientId) conversationMetadataPatch.instagramRecipientId = instagramConversationRecipientId;
  if (Object.keys(conversationMetadataPatch).length) {
    await mergeConversationMetadata(conversation.id, conversationMetadataPatch);
    conversation.metadata = {
      ...(conversation.metadata ?? {}),
      ...conversationMetadataPatch,
    };
  }

  await savePreferences(contact.id, normalizedInput.preferences, normalizedInput.channelCode);

  const incoming = await appendMessage({
    conversationId: conversation.id,
    direction: "inbound",
    role: "customer",
    content: normalizedInput.message,
    payload: {
      channelCode: normalizedInput.channelCode,
      intent: normalizedInput.intent ?? inferIntentFromMessage(normalizedInput.message),
      partySize: normalizedInput.partySize ?? null,
      attachments: normalizedInput.attachments ?? [],
      metadata: normalizedInput.metadata ?? null,
    },
    externalMessageId: messageExternalId,
    realtimeSource: resolveRealtimeSource(normalizedInput.channelCode),
    publicSessionId,
  });

  if (normalizedInput.intent === "reservation" && typeof normalizedInput.partySize === "number" && normalizedInput.partySize > 10) {
    const metadata = normalizedInput.metadata ?? {};
    const houseKey = normalizeHouseKeyFromMetadata(metadata);
    const houseLabel = houseKey ? getHouseByKey(houseKey)?.label ?? houseKey : "Unidade não informada";
    const reservationDate =
      typeof metadata.reservationDate === "string" ? metadata.reservationDate :
      typeof metadata.date === "string" ? metadata.date :
      "Data não informada";
    const reservationTime =
      typeof metadata.reservationTime === "string" ? metadata.reservationTime :
      typeof metadata.time === "string" ? metadata.time :
      "Hora não informada";
    const customerPhone = normalizedInput.phone?.trim() || "Telefone não informado";
    await createTelegramAlertSafe({
      alertType: "large_reservation",
      severity: "warn",
      title: `Reserva grande recebida via ${normalizedInput.channelCode}`,
      message: [
        `Nome: ${normalizedInput.displayName}`,
        `Data: ${reservationDate}`,
        `Hora: ${reservationTime}`,
        `Telefone: ${customerPhone}`,
        `Unidade: ${houseLabel}`,
        `Pessoas: ${normalizedInput.partySize}`,
      ].join("\n"),
      deliveryChannel: "telegram",
      contactId: contact.id,
      conversationId: conversation.id,
      payload: {
        channelCode: normalizedInput.channelCode,
        partySize: normalizedInput.partySize,
        externalId,
        houseKey,
        reservationDate,
        reservationTime,
        customerPhone,
      },
    });
  }

  const bundle = await loadContactContext(contact.id);
  const replyResult = await buildReplyForPublicMessage(normalizedInput, bundle, conversation);

  const outgoing = replyResult.reply
    ? await recordPublicOutboundMessage({
        conversationId: conversation.id,
        content: replyResult.reply,
        payload: {
          channelCode: normalizedInput.channelCode,
          autoReply: true,
          handoffRequested: replyResult.handoffRequested ?? false,
          conversationStatus: replyResult.conversationStatus ?? conversation.status,
          publicSessionId,
          quickReplies: normalizeOutboundQuickReplies(normalizedInput.channelCode, replyResult.quickReplies ?? null),
        },
      })
    : null;

  const nextSummary =
    replyResult.conversationSummary ??
    (replyResult.reply ? conversation.summary ?? "Atendimento geral" : conversation.summary ?? null);

  await db
    .update(schema.messagingConversations)
    .set({
      summary: nextSummary,
      ...(replyResult.conversationStatus ? { status: replyResult.conversationStatus } : {}),
      updatedAt: new Date(),
    })
    .where(eq(schema.messagingConversations.id, conversation.id));

  await emitConversationSnapshot(conversation.id, "system");

  return {
    contact,
    conversation,
    incoming,
    outgoing,
    reply: replyResult.reply,
    quickReplies: normalizeOutboundQuickReplies(normalizedInput.channelCode, replyResult.quickReplies ?? null),
    handoffRequested: replyResult.handoffRequested ?? false,
    conversationStatus: replyResult.conversationStatus ?? conversation.status,
    alertId: replyResult.alertId ?? null,
  };
}

export async function recordPublicOutboundMessage(input: {
  conversationId: string;
  content: string;
  payload?: Record<string, unknown> | null;
  externalMessageId?: string | null;
}) {
  const externalMessageId = input.externalMessageId?.trim() ?? null;
  if (externalMessageId) {
    const existing = await loadMessageByExternalId(externalMessageId);
    if (existing) return existing;
  }

  const delivery = await resolveOutboundDeliveryState(input.conversationId);
  const syntheticTest = isSyntheticTestOutboundPayload(input.payload ?? null);
  const transport = syntheticTest
    ? {
        deliveryState: "sent" as const,
        deliveryProvider: "synthetic",
        deliveryReason: "synthetic_test_message",
        transportAck: null,
        providerError: null,
      }
    : await dispatchOutboundDelivery({
        channelCode: delivery.conversation.channelCode as PublicChannelCode,
        provider: delivery.channel?.provider ?? null,
        config: delivery.channelConfig,
        publicSessionId: delivery.publicSessionId,
        conversationId: delivery.conversation.id,
        contactId: delivery.conversation.contactId,
        recipientPhone: delivery.recipientPhone,
        recipientExternalId: delivery.recipientExternalId,
        content: input.content,
        payload: input.payload ?? null,
      });
  const payload = {
    ...(input.payload ?? {}),
    channelCode: delivery.conversation.channelCode,
    deliveryState: transport.deliveryState,
    deliveryProvider: transport.deliveryProvider,
    deliveryReason: transport.deliveryReason,
    deliveryAck: transport.transportAck,
    deliveryProviderError: transport.providerError,
    deliveryRetryCount: 0,
    ...buildRetryBackoffMetadata({
      deliveryState: transport.deliveryState,
      deliveryReason: transport.deliveryReason,
      retryCount: 1,
      now: new Date(),
    }),
  };

  const message = await appendMessage({
    conversationId: input.conversationId,
    direction: "outbound",
    role: "restaurant",
    content: input.content,
    payload,
    externalMessageId,
    status: transport.deliveryState,
    realtimeSource: "central",
    publicSessionId: delivery.publicSessionId,
  });

  const conversationRows = await db.select().from(schema.messagingConversations).where(eq(schema.messagingConversations.id, input.conversationId)).limit(1);
  const conversation = conversationRows[0] ?? null;
  if (conversation) {
    await emitDeliveryChangedEvent({
      conversationId: conversation.id,
      contactId: conversation.contactId,
      channelCode: conversation.channelCode as PublicChannelCode,
      messageId: message.id,
      deliveryState: transport.deliveryState,
      deliveryProvider: transport.deliveryProvider,
      deliveryReason: transport.deliveryReason,
      publicSessionId: getPublicSessionId(conversation.metadata ?? null),
    });
  }
  return message;
}

export async function sendPublicOutboundMessage(input: {
  channelCode: PublicChannelCode;
  displayName: string;
  phone?: string | null;
  email?: string | null;
  content: string;
  externalId?: string | null;
  intent?: PublicMessageInput["intent"];
  metadata?: Record<string, unknown> | null;
  preferences?: ContactPreferences | null;
  conversationId?: string | null;
  externalMessageId?: string | null;
}) {
  const content = input.content.trim();
  if (!content) throw new Error("outbound_message_empty");

  const channelCode = input.channelCode;
  const normalizedPhone = normalizePhone(input.phone);
  const resolvedExternalId =
    input.externalId?.trim() ||
    (normalizedPhone ? `${channelCode}:${normalizedPhone}` : `${channelCode}:${slugify(input.displayName)}:${Date.now().toString(36)}`);

  const payload = {
    channelCode,
    intent: input.intent ?? "other",
    metadata: input.metadata ?? null,
    source: "telegram_executive",
  };

  if (input.conversationId?.trim()) {
    const message = await recordPublicOutboundMessage({
      conversationId: input.conversationId.trim(),
      content,
      payload,
      externalMessageId: input.externalMessageId?.trim() ?? null,
    });

    return {
      contact: null,
      conversationId: input.conversationId.trim(),
      message,
    };
  }

  const contact = await ensureCustomerAndContact({
    channelCode,
    externalId: resolvedExternalId,
    displayName: input.displayName,
    phone: input.phone ?? null,
    email: input.email ?? null,
    message: content,
    intent: input.intent ?? "other",
    metadata: input.metadata ?? null,
    preferences: input.preferences ?? null,
  });
  const conversation = await findOrCreateConversation(contact.id, channelCode);
  const publicSessionId = getPublicSessionId(input.metadata ?? null);
  const instagramConversationMetadata = channelCode === "instagram" && input.metadata ? input.metadata : null;
  const instagramConversationInstanceKey =
    typeof instagramConversationMetadata?.instagramInstanceKey === "string" ? instagramConversationMetadata.instagramInstanceKey.trim() : "";
  const instagramConversationHouseKey =
    typeof instagramConversationMetadata?.instagramHouseKey === "string" ? instagramConversationMetadata.instagramHouseKey.trim() : "";
  const instagramConversationBusinessAccountId =
    typeof instagramConversationMetadata?.instagramBusinessAccountId === "string" ? instagramConversationMetadata.instagramBusinessAccountId.trim() : "";
  const instagramConversationSenderId =
    typeof instagramConversationMetadata?.instagramSenderId === "string" ? instagramConversationMetadata.instagramSenderId.trim() : "";
  const instagramConversationSenderUsername =
    typeof instagramConversationMetadata?.instagramSenderUsername === "string" ? instagramConversationMetadata.instagramSenderUsername.trim() : "";
  const instagramConversationRecipientId =
    typeof instagramConversationMetadata?.instagramRecipientId === "string" ? instagramConversationMetadata.instagramRecipientId.trim() : "";
  const conversationMetadataPatch: Record<string, unknown> = {
    publicChannelCode: channelCode,
    publicExternalId: resolvedExternalId,
  };
  if (publicSessionId) conversationMetadataPatch.publicSessionId = publicSessionId;
  if (instagramConversationInstanceKey) conversationMetadataPatch.instagramInstanceKey = instagramConversationInstanceKey;
  if (instagramConversationHouseKey) conversationMetadataPatch.instagramHouseKey = instagramConversationHouseKey;
  if (instagramConversationBusinessAccountId) conversationMetadataPatch.instagramBusinessAccountId = instagramConversationBusinessAccountId;
  if (instagramConversationSenderId) conversationMetadataPatch.instagramSenderId = instagramConversationSenderId;
  if (instagramConversationSenderUsername) conversationMetadataPatch.instagramSenderUsername = instagramConversationSenderUsername;
  if (instagramConversationRecipientId) conversationMetadataPatch.instagramRecipientId = instagramConversationRecipientId;
  if (Object.keys(conversationMetadataPatch).length) {
    await mergeConversationMetadata(conversation.id, conversationMetadataPatch);
    conversation.metadata = {
      ...(conversation.metadata ?? {}),
      ...conversationMetadataPatch,
    };
  }
  if (input.preferences) {
    await savePreferences(contact.id, input.preferences, channelCode);
  }

  const message = await recordPublicOutboundMessage({
    conversationId: conversation.id,
    content,
    payload: {
      ...payload,
      publicSessionId,
    },
    externalMessageId: input.externalMessageId?.trim() ?? null,
  });

  return {
    contact,
    conversation,
    message,
  };
}

export async function retryPublicOutboundMessage(input: { messageId: string }) {
  const existing = await loadMessageById(input.messageId);
  if (!existing) throw new Error("message_not_found");
  if (existing.direction !== "outbound" || existing.role !== "restaurant") {
    throw new Error("message_not_retryable");
  }
  if (!isRetryableOutboundStatus(existing.status)) {
    throw new Error("message_not_retryable");
  }

  const existingPayload = existing.payload as Record<string, unknown> | null;
  const retryCount = readDeliveryRetryCount(existingPayload);
  if (retryCount >= OUTBOUND_RETRY_MAX_ATTEMPTS) {
    throw new Error("message_retry_limit_reached");
  }

  const nextAvailableAtRaw = existingPayload?.deliveryRetryNextAvailableAt;
  const nextAvailableAt =
    typeof nextAvailableAtRaw === "string" && nextAvailableAtRaw.trim()
      ? new Date(nextAvailableAtRaw)
      : null;
  const now = new Date();
  if (nextAvailableAt && !Number.isNaN(nextAvailableAt.getTime()) && nextAvailableAt.getTime() > now.getTime()) {
    throw new Error("message_retry_backoff_active");
  }

  const delivery = await resolveOutboundDeliveryState(existing.conversationId);
  const transport = await dispatchOutboundDelivery({
    channelCode: delivery.conversation.channelCode as PublicChannelCode,
    provider: delivery.channel?.provider ?? null,
    config: delivery.channelConfig,
    publicSessionId: delivery.publicSessionId,
    conversationId: delivery.conversation.id,
    contactId: delivery.conversation.contactId,
    recipientPhone: delivery.recipientPhone,
    recipientExternalId: delivery.recipientExternalId,
    content: existing.content,
    payload: stripDeliveryMetadata(existing.payload) ?? null,
  });

  const payload = {
    ...(stripDeliveryMetadata(existing.payload) ?? {}),
    channelCode: delivery.conversation.channelCode,
    deliveryState: transport.deliveryState,
    deliveryProvider: transport.deliveryProvider,
    deliveryReason: transport.deliveryReason,
    deliveryAck: transport.transportAck,
    deliveryProviderError: transport.providerError,
    deliveryRetriedAt: now.toISOString(),
    deliveryRetryCount: retryCount + 1,
    retryOfMessageId: existing.id,
    ...buildRetryBackoffMetadata({
      deliveryState: transport.deliveryState,
      deliveryReason: transport.deliveryReason,
      retryCount: retryCount + 1,
      now,
    }),
  };

  await db
    .update(schema.messagingMessages)
    .set({
      status: transport.deliveryState,
      payload,
    })
    .where(eq(schema.messagingMessages.id, existing.id));

  const updated = await loadMessageById(existing.id);
  if (!updated) throw new Error("message_not_found");

  const conversationRows = await db.select().from(schema.messagingConversations).where(eq(schema.messagingConversations.id, updated.conversationId)).limit(1);
  const conversation = conversationRows[0] ?? null;
  if (conversation) {
    await emitDeliveryChangedEvent({
      conversationId: conversation.id,
      contactId: conversation.contactId,
      channelCode: conversation.channelCode as PublicChannelCode,
      messageId: updated.id,
      deliveryState: transport.deliveryState,
      deliveryProvider: transport.deliveryProvider,
      deliveryReason: transport.deliveryReason,
      publicSessionId: getPublicSessionId(conversation.metadata ?? null),
    });
  }

  return updated;
}

export async function createTelegramTask(input: ManagerTaskInput) {
  return createManagerTask(input);
}

export async function createTelegramDocument(input: ManagerDocumentInput) {
  return createManagerDocument(input);
}

export { createTelegramAlert, createTelegramAlertSafe };

export async function upsertManagerContact(input: NonNullable<ManagerTaskInput["contact"]>) {
  return createManagerContact(input);
}

export async function ingestTelegramEvent(input: {
  type: "alert" | "task" | "document" | "contact" | "note";
  title?: string;
  message?: string;
  taskType?: string;
  severity?: string;
  priority?: string;
  dueAt?: Date | string | null;
  contact?: ManagerTaskInput["contact"] | null;
  document?: ManagerDocumentInput | null;
  payload?: Record<string, unknown> | null;
}) {
  if (input.type === "alert") {
    return createTelegramAlert({
      alertType: input.taskType ?? "manager_alert",
      severity: input.severity ?? "info",
      title: input.title ?? "Aviso do Telegram",
      message: input.message ?? "Novo aviso do Telegram.",
      deliveryChannel: "telegram",
      payload: input.payload ?? null,
    });
  }

  if (input.type === "task" || input.type === "note") {
    return createTelegramTask({
      taskType: input.taskType ?? (input.type === "note" ? "note" : "task"),
      title: input.title ?? input.message ?? "Tarefa do Telegram",
      description: input.message ?? null,
      priority: input.priority ?? "normal",
      dueAt: input.dueAt ?? null,
      contact: input.contact ?? null,
      payload: input.payload ?? null,
    });
  }

  if (input.type === "document") {
    if (!input.document) return null;
    return createTelegramDocument({
      ...input.document,
      payload: input.payload ?? null,
    });
  }

  if (input.type === "contact") {
    if (!input.contact) return null;
    return upsertManagerContact(input.contact);
  }

  return null;
}






