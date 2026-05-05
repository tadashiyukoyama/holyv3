import { db, schema } from "../db";
import { eq } from "drizzle-orm";
import { getHouseByKey, type HouseKey } from "./houseDirectory";
import type { PublicAssistantAnalysis } from "./assistantBrain";
import type { PublicMessageInput } from "./service";
import {
  appendHistoryEntry,
  buildCustomerHistoryEntry,
  buildLatestPreferenceMap,
  clearPreferences,
  isTruthlike,
  normalizeFlowText,
  normalizePhone,
  savePreferences,
} from "./conversationHelpers";
import type { ReplyLanguage } from "./conversationHelpers";
import { resolveReservationRoomId } from "../reservations/rooms";
import { createWaitlistRecord } from "../waitlist/service";
import {
  buildReservationConfirmationReply,
  buildReservationExecutionConfirmationQuestion,
  buildReservationClarificationReply,
  buildReservationCancelReply,
  buildReservationSideQuestionResumeReply,
  buildReservationSoftPauseReply,
  buildReservationHandoffReply,
  buildReservationPromptReply,
  buildReservationRecoveryReply,
  buildWaitlistConfirmationReply,
} from "./reservationReplies";
import { createTelegramAlertSafe } from "./managerAlerts";
import { buildPublicGeneralHelpReply, buildPublicInformationReply, isInformationIntent } from "./publicResponseTools";
import type { AssistantEventSummary } from "./assistantKnowledge";
import type { ConversationRouteDecision } from "./conversationRouter";
import {
  applyReservationAnalysisToDraft,
  buildActiveReservationDraft,
  buildFreshReservationDraft,
  buildPausedReservationDraft,
  classifyWaitlistReply,
  createWaitlistFromReservationDraft,
  extractReservationDraft,
  getReservationMissingSteps,
  hasReservationDetailSignal,
  isGenericReservationReplyMessage,
  isLikelyReservationNameMessage,
  isReservationResumeIntent,
  isReservationSignal,
  isReservationStepAnswerValid,
  mergeConversationMetadata,
  normalizeHouseKeyFromMetadata,
  parseReservationDate,
  parseReservationName,
  parseReservationPartySize,
  parseReservationPhone,
  parseReservationTime,
  serializeReservationDraft,
} from "./service";
import { isExplicitHumanHandoffRequest } from "./serviceTaxonomy";

type PreferenceRow = { prefKey: string; prefValue: string | null };
type ReservationDraftStep = "house" | "name" | "phone" | "date" | "time" | "partySize" | "completed";
type ActiveReservationFlowOutcome =
  | "continue_contextual_clarification"
  | "answer_side_question_and_resume"
  | "soft_pause_with_resume_offer"
  | "confirm_cancel_flow"
  | "handoff_to_human";

type ActiveReservationFlowDecision = {
  outcome: ActiveReservationFlowOutcome;
  reply: string;
  reason: string;
  shouldPauseDraft: boolean;
  handoffRequested?: boolean;
  conversationStatus?: string;
  conversationSummary?: string;
};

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
  pendingChange?: {
    field: "date" | "time" | "partySize" | "name" | "phone";
    requestedAt: string;
    reason: "user_requested_change";
  } | null;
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

type ReservationContact = {
  id: string;
  displayName: string;
  phone?: string | null;
  customerId?: string | null;
};

type ReservationCustomer = {
  id?: string | null;
  phone?: string | null;
  historySummary?: string | null;
};

const RESERVATION_DRAFT_KEY = "reservation_draft";
const LARGE_RESERVATION_ALERT_THRESHOLD = 10;

function getHouseReservationBlockSettingKey(houseKey: "jundiai" | "scs" | null) {
  if (houseKey === "jundiai") return "jundiai_reservations_blocked";
  if (houseKey === "scs") return "scs_reservations_blocked";
  return null;
}

function buildPausedReservationChoiceReply(contactName: string, language: ReplyLanguage = "pt") {
  return language === "en"
    ? `${contactName}, you already have an open reservation request. Do you want to continue with it or cancel it?`
    : `${contactName}, tenho uma solicitacao de reserva em aberto. Deseja seguir com ela ou cancelar?`;
}

function isBareReservationTimeReply(message: string) {
  return /^\d{1,2}$/.test(normalizeFlowText(message).trim());
}

function isClearReservationCancelIntent(message: string) {
  const normalized = normalizeFlowText(message);
  return /\b(cancela(r)?|cancelar|nao quero mais reservar|não quero mais reservar|não quero reservar|nao quero reservar|desistir da reserva|desistir)\b/.test(normalized);
}

function isActiveReservationTopicShiftMessage(message: string, analysis?: PublicAssistantAnalysis | null) {
  const normalized = normalizeFlowText(message);

  if (/\b(trocar de assunto|mudar de assunto|outro assunto|agora quero falar|agora preciso falar|quero falar de|quero tratar de|vamos falar de|sair da reserva|depois falo da reserva)\b/.test(normalized)) {
    return true;
  }

  return false;
}

function isActiveReservationSideQuestionMessage(message: string, analysis?: PublicAssistantAnalysis | null) {
  const normalized = normalizeFlowText(message);
  if (isActiveReservationTopicShiftMessage(message, analysis)) return false;

  if (isInformationIntent(analysis?.intent)) return true;

  return /\b(cardapio|cardápio|menu|horario|horários|horario|onde fica|onde está|onde esta|endereco|endereço|localiza|evento|eventos|faq|como funciona)\b/.test(
    normalized
  );
}

function buildActiveReservationSideQuestionReply(params: {
  analysis?: PublicAssistantAnalysis | null;
  houseKey: HouseKey | null;
  events: AssistantEventSummary[];
  language: ReplyLanguage;
}) {
  const informationIntent = isInformationIntent(params.analysis?.intent) ? params.analysis.intent : null;
  const baseReply = informationIntent
    ? buildPublicInformationReply({
        intent: informationIntent,
        houseKey: params.houseKey,
        events: params.events,
        language: params.language,
      }) ?? buildPublicGeneralHelpReply(params.language)
    : buildPublicGeneralHelpReply(params.language);
  return buildReservationSideQuestionResumeReply(baseReply, params.language);
}

export function decideActiveReservationFlowHandling(params: {
  draft: ReservationDraftState;
  step: Exclude<ReservationDraftStep, "completed">;
  message: string;
  analysis?: PublicAssistantAnalysis | null;
  houseKey: HouseKey | null;
  events: AssistantEventSummary[];
  contactName: string;
  language: ReplyLanguage;
}): ActiveReservationFlowDecision | null {
  const { draft, step, message, analysis, houseKey, events, contactName, language } = params;
  if (!draft.active) return null;

  if (isExplicitHumanHandoffRequest(message) || analysis?.intent === "human_handoff" || analysis?.shouldHandoff) {
    return {
      outcome: "handoff_to_human",
      reply: buildReservationHandoffReply(contactName, language),
      reason: "human_handoff",
      shouldPauseDraft: true,
      handoffRequested: true,
      conversationStatus: "needs_human",
      conversationSummary: "Atendimento humano solicitado na reserva",
    };
  }

  if (isClearReservationCancelIntent(message)) {
    if (draft.reservationId) {
      return {
        outcome: "handoff_to_human",
        reply: buildReservationHandoffReply(contactName, language),
        reason: "cancel_existing_reservation",
        shouldPauseDraft: true,
        handoffRequested: true,
        conversationStatus: "needs_human",
        conversationSummary: "Cancelamento de reserva encaminhado para confirmacao humana",
      };
    }
    return {
      outcome: "confirm_cancel_flow",
      reply: buildReservationCancelReply(contactName, language),
      reason: "cancel_intent",
      shouldPauseDraft: true,
    };
  }

  if (isActiveReservationTopicShiftMessage(message, analysis)) {
    return {
      outcome: "soft_pause_with_resume_offer",
      reply: buildReservationSoftPauseReply(contactName, language),
      reason: "topic_shift",
      shouldPauseDraft: true,
    };
  }

  if (isActiveReservationSideQuestionMessage(message, analysis)) {
    return {
      outcome: "answer_side_question_and_resume",
      reply: buildActiveReservationSideQuestionReply({
        analysis,
        houseKey,
        events,
        language,
      }),
      reason: "side_question",
      shouldPauseDraft: false,
    };
  }

  if (step === "time" && isBareReservationTimeReply(message)) {
    return {
      outcome: "continue_contextual_clarification",
      reply: buildReservationClarificationReply(draft, step, language, { ambiguousTime: true }),
      reason: "ambiguous_time",
      shouldPauseDraft: false,
    };
  }

  if (!isReservationStepAnswerValid(step, message)) {
    return {
      outcome: "continue_contextual_clarification",
      reply: buildReservationClarificationReply(draft, step, language),
      reason: "invalid_step_answer",
      shouldPauseDraft: false,
    };
  }

  return null;
}

function isReservationFlowDeclineMessage(message: string) {
  const normalized = normalizeFlowText(message);
  if (!normalized) return false;
  return /^(nao|não|cancelar|cancela|cancelo|deixa pra depois|deixa para depois|depois|agora nao|agora não|desistir|desisto)$/.test(normalized);
}

export function buildLargeReservationTelegramMessage(input: {
  name: string;
  date: string | null;
  time: string | null;
  phone: string | null;
  unit: string | null;
  partySize: number;
  channelCode: PublicMessageInput["channelCode"];
}) {
  const channelLabel =
    input.channelCode === "whatsapp"
      ? "WhatsApp"
      : input.channelCode === "instagram"
        ? "Instagram"
        : input.channelCode === "site_chat"
          ? "Site"
          : input.channelCode;
  return [
    "🚨 Reserva grande confirmada",
    "",
    `Nome: ${input.name}`,
    `Telefone: ${input.phone ?? "Telefone nao informado"}`,
    `Data: ${input.date ?? "Data nao informada"}`,
    `Unidade: ${input.unit ?? "Unidade nao informada"}`,
    `Quantidade de pessoas: ${input.partySize}`,
    `Canal: ${channelLabel}`,
  ].join("\n");
}

async function notifyLargeReservationCreated(input: {
  draft: ReservationDraftState;
  contact: ReservationContact;
  conversationId: string;
  input: PublicMessageInput;
  reservationId: string;
  houseLabel: string | null;
}) {
  const partySize = input.draft.partySize ?? 0;
  if (partySize <= LARGE_RESERVATION_ALERT_THRESHOLD) return;

  await createTelegramAlertSafe({
    alertType: "large_reservation",
    severity: "warn",
    title: `Reserva grande confirmada via ${input.input.channelCode}`,
    message: buildLargeReservationTelegramMessage({
      name: input.draft.name ?? input.contact.displayName,
      date: input.draft.date ?? null,
      time: input.draft.time ?? null,
      phone: input.draft.phone ?? input.input.phone ?? input.contact.phone ?? null,
      unit: input.houseLabel,
      partySize,
      channelCode: input.input.channelCode,
    }),
    deliveryChannel: "telegram",
    contactId: input.contact.id,
    conversationId: input.conversationId,
    reservationId: input.reservationId,
    payload: {
      channelCode: input.input.channelCode,
      partySize,
      houseKey: input.draft.houseKey ?? null,
      reservationDate: input.draft.date ?? null,
      reservationTime: input.draft.time ?? null,
      customerPhone: input.draft.phone ?? input.input.phone ?? input.contact.phone ?? null,
    },
  });
}

export async function maybeHandleReservationConversation(params: {
  input: PublicMessageInput;
  contact: ReservationContact;
  conversationId: string;
  conversationHouseKey: HouseKey | null;
  settings: Record<string, string>;
  preferenceRows: PreferenceRow[];
  analysis?: PublicAssistantAnalysis | null;
  preferredLanguage?: ReplyLanguage | null;
  events?: AssistantEventSummary[];
  activeFlowDecision?: ActiveReservationFlowDecision | null;
  routeDecision?: ConversationRouteDecision | null;
}) {
  const { input, contact, conversationId, conversationHouseKey, settings, preferenceRows, analysis } = params;
  const preferredLanguage = params.preferredLanguage ?? "pt";
  const events = params.events ?? [];
  const normalizedRows = preferenceRows.map(row => ({ prefKey: row.prefKey, prefValue: row.prefValue ?? "" }));
  const preferenceMap = buildLatestPreferenceMap(normalizedRows);
  const savedDraft = extractReservationDraft(preferenceMap[RESERVATION_DRAFT_KEY]);
  const routeDecision = params.routeDecision ?? null;
  const wantsResume = isReservationResumeIntent(input.message);
  const savedDraftStep = savedDraft?.step && savedDraft.step !== "completed" ? (savedDraft.step as Exclude<ReservationDraftStep, "completed">) : null;
  const reservationRelatedMessage = input.intent === "reservation" || analysis?.intent === "reservation" || isReservationSignal(input.message) || wantsResume;
  const reservationContinuationSignal =
    Boolean(savedDraft?.active) &&
    ((savedDraftStep ? isReservationStepAnswerValid(savedDraftStep, input.message) : false) ||
      hasReservationDetailSignal(input.message) ||
      isReservationResumeIntent(input.message) ||
      isTruthlike(input.message) ||
      wantsResume);
  const routeAllowsReservationHandling =
    !routeDecision ||
    routeDecision.route === "reservation" ||
    routeDecision.route === "reservation_cancel" ||
    routeDecision.route === "human_handoff" ||
    routeDecision.activeFlowPolicy === "pause_for_service" ||
    routeDecision.activeFlowPolicy === "soft_pause";
  const reservationSignal = routeAllowsReservationHandling && (reservationRelatedMessage || reservationContinuationSignal || Boolean(savedDraft?.active));
  if (!reservationSignal) return null;

  const nowIso = new Date().toISOString();
  if (savedDraft && !savedDraft.active) {
    const pausedNextStep = getReservationMissingSteps(savedDraft)[0] ?? null;
    if (!pausedNextStep) return null;

    if (!isReservationStepAnswerValid(pausedNextStep, input.message)) {
      if (reservationRelatedMessage) {
        if (!wantsResume) {
          return {
            handled: true,
            reply: buildPausedReservationChoiceReply(contact.displayName, preferredLanguage),
            reservationCreated: false,
          } as const;
        }
        const resumedDraft = buildActiveReservationDraft(savedDraft, nowIso);
        resumedDraft.step = pausedNextStep;
        await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(resumedDraft) }, input.channelCode);
        return {
          handled: true,
          reply: buildReservationPromptReply(resumedDraft, pausedNextStep, preferredLanguage),
          reservationCreated: false,
        } as const;
      }
      return null;
    }
  }

  const draft: ReservationDraftState = savedDraft ? buildActiveReservationDraft(savedDraft, nowIso) : buildFreshReservationDraft(nowIso);
  const explicitHouseKey = normalizeHouseKeyFromMetadata(input.metadata ?? null) ?? conversationHouseKey;
  const explicitPhone = normalizePhone(input.phone);
  if (explicitPhone) {
    // The chat payload phone is the authoritative customer identity.
    // Message text may contain unrelated digit sequences (for example, smoke prefixes).
    draft.phone = explicitPhone;
  }
  const activeReservationTimeAmbiguity = Boolean(savedDraft?.active) && savedDraft?.step === "time" && isBareReservationTimeReply(input.message);
  applyReservationAnalysisToDraft(draft, analysis, explicitHouseKey, activeReservationTimeAmbiguity ? "" : input.message);
  const activeReservationMissingSteps = getReservationMissingSteps(draft);

  const reservationChange = analysis?.reservationChange ?? null;
  if (reservationChange?.action === "update_reservation_draft") {
    const changeTargetFields = reservationChange.targetFields.length ? reservationChange.targetFields : reservationChange.pendingChange ? [reservationChange.pendingChange.field] : [];
    const hasResolvedValue =
      reservationChange.values.date !== null ||
      reservationChange.values.time !== null ||
      reservationChange.values.partySize !== null ||
      reservationChange.values.name !== null ||
      reservationChange.values.phone !== null;

    if (!hasResolvedValue && reservationChange.pendingChange) {
      draft.pendingChange = reservationChange.pendingChange;
      draft.active = true;
      draft.pausedAt = null;
      draft.updatedAt = nowIso;
      await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
      await syncContactDetails();
      return {
        handled: true,
        reply: buildReservationClarificationReply(draft, reservationChange.pendingChange.field, preferredLanguage),
        reservationCreated: false,
      } as const;
    }

    if (reservationChange.values.date !== null) draft.date = reservationChange.values.date;
    if (reservationChange.values.time !== null) draft.time = reservationChange.values.time;
    if (reservationChange.values.partySize !== null) draft.partySize = reservationChange.values.partySize;
    if (reservationChange.values.name !== null) draft.name = reservationChange.values.name;
    if (reservationChange.values.phone !== null) draft.phone = reservationChange.values.phone;
    draft.pendingChange = null;
    draft.active = true;
    draft.pausedAt = null;
    draft.confirmationPending = true;
    draft.confirmationAskedAt = nowIso;
    draft.updatedAt = nowIso;
    await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
    await syncContactDetails();
    return {
      handled: true,
      reply: buildReservationExecutionConfirmationQuestion(draft, preferredLanguage),
      reservationCreated: false,
    } as const;
  }

  const providedFlowDecision = params.activeFlowDecision ?? null;
  const activeFlowDecision =
    providedFlowDecision &&
    savedDraft?.confirmationPending &&
    providedFlowDecision.outcome !== "handoff_to_human" &&
    providedFlowDecision.outcome !== "confirm_cancel_flow"
      ? null
      : providedFlowDecision ??
        (savedDraft?.active && !draft.confirmationPending && activeReservationMissingSteps.length > 0
          ? decideActiveReservationFlowHandling({
              draft,
              step: draft.step === "completed" ? "name" : draft.step,
              message: input.message,
              analysis,
              houseKey: conversationHouseKey,
              events,
              contactName: contact.displayName,
              language: preferredLanguage,
            })
          : null);

  const shouldPauseForRoute =
    Boolean(savedDraft?.active) &&
    Boolean(routeDecision) &&
    (() => {
      if (!routeDecision) return false;
      return (
        routeDecision.route !== "reservation" &&
        routeDecision.route !== "reservation_cancel" &&
        routeDecision.route !== "human_handoff" &&
        (routeDecision.activeFlowPolicy === "pause_for_service" || routeDecision.activeFlowPolicy === "soft_pause")
      );
    })();

  if (shouldPauseForRoute) {
    const pausedDraft = buildPausedReservationDraft(draft, nowIso);
    await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(pausedDraft) }, input.channelCode);
    await syncContactDetails();
    return null;
  }

  if (activeFlowDecision) {
    console.info(
      "reservation_flow_decision",
      JSON.stringify({
        conversationId,
        contactId: contact.id,
        outcome: activeFlowDecision.outcome,
        step: draft.step === "completed" ? "name" : draft.step,
        active: Boolean(savedDraft?.active),
        paused: Boolean(savedDraft?.pausedAt),
        reason: activeFlowDecision.reason,
      })
    );

    if (activeFlowDecision.outcome === "continue_contextual_clarification") {
      const activeStep = draft.step === "completed" ? "name" : draft.step;
      draft.stepAttempts = {
        ...(draft.stepAttempts ? draft.stepAttempts : {}),
        [activeStep]: (draft.stepAttempts?.[activeStep] ?? 0) + 1,
      };
      draft.active = true;
      draft.pausedAt = null;
      draft.updatedAt = nowIso;
      await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
      await syncContactDetails();
      return {
        handled: true,
        reply: activeFlowDecision.reply,
        reservationCreated: false,
        activeFlowOutcome: activeFlowDecision.outcome,
      } as const;
    }

    if (activeFlowDecision.outcome === "answer_side_question_and_resume") {
      draft.active = true;
      draft.pausedAt = null;
      draft.updatedAt = nowIso;
      await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
      await syncContactDetails();
      return {
        handled: true,
        reply: activeFlowDecision.reply,
        reservationCreated: false,
        activeFlowOutcome: activeFlowDecision.outcome,
      } as const;
    }

    if (activeFlowDecision.outcome === "soft_pause_with_resume_offer" || activeFlowDecision.outcome === "handoff_to_human") {
      const pausedDraft = buildPausedReservationDraft(draft, nowIso);
      await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(pausedDraft) }, input.channelCode);
      await syncContactDetails();
      return {
        handled: true,
        reply: activeFlowDecision.reply,
        reservationCreated: false,
        activeFlowOutcome: activeFlowDecision.outcome,
        ...(activeFlowDecision.handoffRequested
          ? {
              handoffRequested: true,
              conversationStatus: activeFlowDecision.conversationStatus ?? "needs_human",
              conversationSummary: activeFlowDecision.conversationSummary ?? "Atendimento humano solicitado na reserva",
            }
          : {}),
      } as const;
    }

    if (activeFlowDecision.outcome === "confirm_cancel_flow") {
      await clearPreferences(contact.id, [RESERVATION_DRAFT_KEY]);
      await syncContactDetails();
      return {
        handled: true,
        reply: activeFlowDecision.reply,
        reservationCreated: false,
        activeFlowOutcome: activeFlowDecision.outcome,
      } as const;
    }
  }

  const parsedName = !draft.name ? parseReservationName(input.message) : null;
  const parsedPhone = !draft.phone ? normalizePhone(input.phone) ?? parseReservationPhone(input.message) : null;
  const parsedDate = !draft.date ? parseReservationDate(input.message) : null;
  const parsedTime = !draft.time && !activeReservationTimeAmbiguity ? parseReservationTime(input.message, true) : null;
  const parsedPartySize = !draft.partySize && !activeReservationTimeAmbiguity ? parseReservationPartySize(input.message, true) : null;

  if (!draft.name && parsedName) {
    const candidateName = isLikelyReservationNameMessage(input.message) ? input.message.trim() : parsedName;
    if (!isGenericReservationReplyMessage(candidateName)) {
      draft.name = candidateName;
    }
  }
  if (!draft.phone && parsedPhone) {
    draft.phone = parsedPhone;
  }
  if (!draft.email && input.email) {
    draft.email = input.email.trim() || null;
  }
  if (!draft.date && parsedDate) {
    draft.date = parsedDate;
  }
  if (!draft.time && parsedTime) {
    draft.time = parsedTime;
  }
  if (!draft.partySize && parsedPartySize) {
    draft.partySize = parsedPartySize;
  }

  const confirmationReplyNormalized = normalizeFlowText(input.message);
  const rejectedConfirmation =
    Boolean(draft.confirmationPending) &&
    !isTruthlike(input.message) &&
    /^(nao|não|negativo|negativa|prefiro outro horario|prefiro outra hora|outro horario|outra hora|depois|agora nao|agora não)$/.test(confirmationReplyNormalized);
  const updatedReservationDetailsWhileConfirming =
    Boolean(draft.confirmationPending) &&
    (Boolean(parsedDate) || Boolean(parsedTime) || Boolean(parsedPartySize) || Boolean(parsedPhone) || Boolean(parsedName));

  if (updatedReservationDetailsWhileConfirming) {
    draft.confirmationPending = false;
    draft.confirmationAskedAt = null;
  }

  if (rejectedConfirmation) {
    draft.confirmationPending = false;
    draft.confirmationAskedAt = null;
    draft.step = "date";
    draft.active = true;
    draft.pausedAt = null;
    draft.updatedAt = nowIso;
    await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
    await syncContactDetails();
    return {
      handled: true,
      reply: `${contact.displayName}, sem problema. Me diga a nova data e o horario que voce prefere e eu ajusto por aqui.`,
      reservationCreated: false,
    } as const;
  }

  const reservableDraftHouseKey: "jundiai" | "scs" | null =
    draft.houseKey === "jundiai" || draft.houseKey === "scs" ? draft.houseKey : null;
  if (draft.houseKey && !reservableDraftHouseKey) {
    draft.houseKey = null;
  }

  if (reservableDraftHouseKey) {
    await mergeConversationMetadata(conversationId, { selectedHouseKey: reservableDraftHouseKey });
  }

  async function syncContactDetails() {
    if (!draft.name && !draft.phone) return;
    const contactUpdate: Record<string, unknown> = {
      lastSeenAt: new Date(),
      updatedAt: new Date(),
      sourceChannel: input.channelCode,
    };
    if (draft.name) contactUpdate.displayName = draft.name;
    if (draft.phone) contactUpdate.phone = draft.phone;
    await db.update(schema.messagingContacts).set(contactUpdate).where(eq(schema.messagingContacts.id, contact.id));

    if (contact.customerId) {
      const customerRows = await db.select().from(schema.customers).where(eq(schema.customers.id, contact.customerId)).limit(1);
      const customer = (customerRows[0] ?? null) as ReservationCustomer | null;
      const customerUpdate: Record<string, unknown> = {
        updatedAt: new Date(),
        lastContactAt: new Date(),
        lastChannel: input.channelCode,
        lastSector: "reservation",
      };
      if (draft.name) customerUpdate.name = draft.name;
      if (draft.phone) customerUpdate.phone = draft.phone;
      customerUpdate.historySummary = appendHistoryEntry(
        customer?.historySummary ?? null,
        buildCustomerHistoryEntry({
          channelCode: input.channelCode,
          sector: "reservation",
          message: input.message,
          reply: null,
        })
      );
      await db.update(schema.customers).set(customerUpdate).where(eq(schema.customers.id, contact.customerId));
    }
  }

  const houseLabel = draft.houseKey
    ? getHouseByKey(draft.houseKey)?.label ?? null
    : conversationHouseKey
      ? getHouseByKey(conversationHouseKey)?.label ?? null
      : null;
  const blockSettingKey = getHouseReservationBlockSettingKey(reservableDraftHouseKey);
  const houseReservationsBlocked = blockSettingKey ? isTruthlike(settings[blockSettingKey] ?? "") : false;
  if (reservableDraftHouseKey && houseReservationsBlocked) {
    draft.waitlistOfferPending = false;
    draft.waitlistEntryId = null;
    draft.waitlistRequestedAt = null;
    draft.waitlistRequestedDate = null;
    draft.waitlistRequestedTime = null;
    draft.waitlistAvailableSeats = null;
    draft.rescheduleOfferPending = false;
    draft.rescheduleMode = null;
    draft.rescheduleAskedAt = null;
    draft.confirmationPending = false;
    draft.confirmationAskedAt = null;
    draft.active = false;
    draft.pausedAt = nowIso;
    draft.updatedAt = nowIso;
    await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
    await syncContactDetails();
    return {
      handled: true,
      reply: buildReservationRecoveryReply(draft, "house_reservations_blocked", contact.displayName, null, preferredLanguage),
      reservationCreated: false,
    } as const;
  }
  const waitlistDecision = savedDraft?.waitlistOfferPending ? classifyWaitlistReply(input.message) : "unknown";
  const hasReservationDetails = hasReservationDetailSignal(input.message);

  if (savedDraft?.rescheduleOfferPending) {
    const acceptedReschedule = isTruthlike(input.message);
    const declinedReschedule = isReservationFlowDeclineMessage(input.message);
    const sentNewDetails =
      Boolean(parsedDate) ||
      Boolean(parsedTime) ||
      Boolean(parsedPartySize) ||
      Boolean(parsedPhone) ||
      Boolean(parsedName);

    if (sentNewDetails) {
      draft.rescheduleOfferPending = false;
      draft.rescheduleMode = null;
      draft.rescheduleAskedAt = null;
    } else if (acceptedReschedule) {
      draft.rescheduleOfferPending = false;
      draft.rescheduleAskedAt = null;
      if (draft.rescheduleMode === "date") {
        draft.date = null;
        draft.time = null;
        draft.step = "date";
      } else {
        draft.time = null;
        draft.step = "time";
      }
      draft.rescheduleMode = null;
      draft.active = true;
      draft.pausedAt = null;
      draft.updatedAt = nowIso;
      await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
      await syncContactDetails();
      return {
        handled: true,
        reply: buildReservationPromptReply(draft, draft.step, preferredLanguage),
        reservationCreated: false,
      } as const;
    } else if (declinedReschedule) {
      await savePreferences(
        contact.id,
        {
          [RESERVATION_DRAFT_KEY]: serializeReservationDraft({
            ...draft,
            active: false,
            pausedAt: nowIso,
            rescheduleOfferPending: false,
            rescheduleMode: null,
            rescheduleAskedAt: null,
            confirmationPending: false,
            confirmationAskedAt: null,
            updatedAt: nowIso,
          }),
        },
        input.channelCode
      );
      await syncContactDetails();
      return {
        handled: true,
        reply: `${contact.displayName}, sinto muito. Vou encerrar esta solicitacao por aqui, mas ficarei feliz em receber voce dentro do horario de funcionamento quando quiser retomar.`,
        reservationCreated: false,
      } as const;
    } else {
      draft.active = true;
      draft.pausedAt = null;
      draft.updatedAt = nowIso;
      await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
      await syncContactDetails();
      return {
        handled: true,
        reply: draft.rescheduleMode === "date"
          ? `${contact.displayName}, se quiser, responda sim para eu seguir com outra data dentro dos dias disponiveis ou me envie a nova data agora. Se preferir cancelar, me avise.`
          : `${contact.displayName}, se quiser, responda sim para eu seguir com outro horario dentro do funcionamento ou me envie o novo horario agora. Se preferir cancelar, me avise.`,
        reservationCreated: false,
      } as const;
    }
  }

  if (savedDraft?.waitlistOfferPending) {
    if (hasReservationDetails) {
      draft.waitlistOfferPending = false;
      draft.waitlistEntryId = null;
      draft.waitlistRequestedAt = null;
      draft.waitlistRequestedDate = null;
      draft.waitlistRequestedTime = null;
      draft.waitlistAvailableSeats = null;
    } else if (waitlistDecision === "accept") {
      try {
        const waitlistResult = await createWaitlistFromReservationDraft({
          draft,
          contact: contact as Parameters<typeof createWaitlistFromReservationDraft>[0]["contact"],
          input,
          houseLabel,
        });

        const requestedDate = draft.waitlistRequestedDate ?? draft.date ?? null;
        const requestedTime = draft.waitlistRequestedTime ?? draft.time ?? null;
        const completedDraft: ReservationDraftState = {
          ...draft,
          active: false,
          step: "completed",
          pausedAt: null,
          date: requestedDate,
          time: requestedTime,
          waitlistOfferPending: false,
          waitlistEntryId: waitlistResult.entry.id,
          waitlistRequestedAt: draft.waitlistRequestedAt ?? nowIso,
          waitlistRequestedDate: requestedDate,
          waitlistRequestedTime: requestedTime,
          updatedAt: nowIso,
        };

        await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(completedDraft) }, input.channelCode);
        await syncContactDetails();
        await mergeConversationMetadata(conversationId, {
          lastWaitlistEntryId: waitlistResult.entry.id,
          lastWaitlistCreatedAt: nowIso,
          lastWaitlistRoomId: waitlistResult.roomId,
          lastWaitlistHouseLabel: houseLabel,
          lastWaitlistRequestedDate: requestedDate,
          lastWaitlistRequestedTime: requestedTime,
        });
        await db
          .update(schema.messagingConversations)
          .set({
            summary: `Fila de espera registrada${houseLabel ? ` - ${houseLabel}` : ""}`,
            updatedAt: new Date(),
          })
          .where(eq(schema.messagingConversations.id, conversationId));

        return {
          handled: true,
          reply: buildWaitlistConfirmationReply({ draft: completedDraft, houseLabel, language: preferredLanguage }),
          conversationSummary: `Fila de espera registrada${houseLabel ? ` - ${houseLabel}` : ""}`,
        } as const;
      } catch (error) {
        console.error("waitlist_auto_create_failed", error);
        draft.waitlistOfferPending = true;
        draft.updatedAt = nowIso;
        await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
        await syncContactDetails();
        return {
          handled: true,
          reply: `${contact.displayName}, tive uma dificuldade para registrar a fila de espera agora. Se quiser, responda sim novamente ou me mande outro horario.`,
          reservationCreated: false,
        } as const;
      }
    } else if (waitlistDecision === "decline") {
      draft.waitlistOfferPending = false;
      draft.waitlistEntryId = null;
      draft.waitlistRequestedAt = null;
      draft.waitlistRequestedDate = null;
      draft.waitlistRequestedTime = null;
      draft.waitlistAvailableSeats = null;
      draft.step = "time";
      draft.active = true;
      draft.pausedAt = null;
      draft.updatedAt = nowIso;
      await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
      await syncContactDetails();
      return {
        handled: true,
        reply: `${contact.displayName}, sem problema. Me mande outro horario e eu continuo a reserva.`,
        reservationCreated: false,
      } as const;
    } else {
      draft.waitlistOfferPending = true;
      draft.waitlistEntryId = null;
      draft.updatedAt = nowIso;
      await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
      await syncContactDetails();
      return {
        handled: true,
        reply: `${contact.displayName}, se quiser, responda sim para eu te colocar na fila de espera ou me envie outro horario.`,
        reservationCreated: false,
      } as const;
    }
  }

  const missingSteps = getReservationMissingSteps(draft);
  const nextStep: Exclude<ReservationDraftStep, "completed"> | null = missingSteps[0] ?? null;

  if (nextStep) {
    draft.stepAttempts = {
      ...(draft.stepAttempts ? draft.stepAttempts : {}),
      [nextStep]: 0,
    };
  }

  if (nextStep) {
    draft.active = true;
    draft.pausedAt = null;
    draft.confirmationPending = false;
    draft.confirmationAskedAt = null;
    draft.step = nextStep;
    draft.updatedAt = nowIso;
    await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
    await syncContactDetails();
    return {
      handled: true,
      reply: buildReservationPromptReply(draft, nextStep, preferredLanguage),
      reservationCreated: false,
    } as const;
  }

  if (draft.confirmationPending && !isTruthlike(input.message)) {
    draft.active = true;
    draft.pausedAt = null;
    draft.updatedAt = nowIso;
    await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
    await syncContactDetails();
    return {
      handled: true,
      reply: `${contact.displayName}, eu ja deixei tudo pronto. Responda sim para confirmar a reserva ou me diga o que voce quer ajustar.`,
      reservationCreated: false,
    } as const;
  }

  if (!draft.confirmationPending) {
    draft.active = true;
    draft.pausedAt = null;
    draft.confirmationPending = true;
    draft.confirmationAskedAt = nowIso;
    draft.updatedAt = nowIso;
    await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
    await syncContactDetails();
    return {
      handled: true,
      reply: buildReservationExecutionConfirmationQuestion(draft, preferredLanguage),
      reservationCreated: false,
    } as const;
  }

  try {
    const { createReservationRecord } = await import("../reservations/service");
    const result = await createReservationRecord(
      {
        customerName: draft.name ?? contact.displayName,
        customerPhone: draft.phone ?? input.phone ?? null,
        houseKey: reservableDraftHouseKey,
        reservationDate: draft.date as string,
        reservationTime: draft.time as string,
        partySize: draft.partySize ?? 2,
        notes: input.metadata ? JSON.stringify(input.metadata) : null,
        source: input.channelCode,
      },
      { sourceFallback: input.channelCode }
    );

    await syncContactDetails();
    await db
      .update(schema.messagingConversations)
      .set({
        reservationId: result.reservation.id,
        updatedAt: new Date(),
      })
      .where(eq(schema.messagingConversations.id, conversationId));

    const completedDraft: ReservationDraftState = {
      ...draft,
      active: false,
      step: "completed",
      confirmationPending: false,
      confirmationAskedAt: draft.confirmationAskedAt ?? nowIso,
      reservationId: result.reservation.id,
      updatedAt: nowIso,
    };

    await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(completedDraft) }, input.channelCode);
    await notifyLargeReservationCreated({
      draft: completedDraft,
      contact,
      conversationId,
      input,
      reservationId: result.reservation.id,
      houseLabel,
    });

    return {
      handled: true,
      reply: buildReservationConfirmationReply(completedDraft, result, preferredLanguage),
      reservationCreated: true,
      reservationId: result.reservation.id,
      reservation: result.reservation,
      conversationStatus: "resolved",
      conversationSummary: preferredLanguage === "en"
        ? `Reservation confirmed${houseLabel ? ` - ${houseLabel}` : ""}`
        : `Reserva confirmada${houseLabel ? ` - ${houseLabel}` : ""}`,
    } as const;
  } catch (error) {
    const isReservationRouteError = error instanceof Error && error.constructor.name === "ReservationRouteError";
    const errorCode = error instanceof Error ? (error as Error & { code?: string }).code ?? null : null;
    const errorDetails = error instanceof Error ? (error as Error & { details?: Record<string, unknown> | null }).details ?? null : null;
    if (!isReservationRouteError) throw error;

    if (errorCode === "room_not_selected") {
      draft.houseKey = null;
      draft.step = "house";
      draft.active = true;
      draft.pausedAt = null;
    } else if (errorCode === "reservation_slot_busy" || errorCode === "outside_business_hours" || errorCode === "room_capacity_insufficient" || errorCode === "house_closed_day") {
      if (errorCode === "room_capacity_insufficient") {
        draft.roomId = typeof errorDetails?.roomId === "string" ? errorDetails.roomId : draft.roomId ?? null;
        draft.waitlistOfferPending = true;
        draft.waitlistRequestedAt = nowIso;
        draft.waitlistRequestedDate = draft.date ?? (typeof errorDetails?.reservationDate === "string" ? errorDetails.reservationDate : null);
        draft.waitlistRequestedTime = draft.time ?? (typeof errorDetails?.reservationTime === "string" ? errorDetails.reservationTime : null);
        draft.waitlistAvailableSeats = typeof errorDetails?.availableSeats === "number" ? errorDetails.availableSeats : null;
      } else {
        draft.waitlistOfferPending = false;
        draft.waitlistRequestedAt = null;
        draft.waitlistRequestedDate = null;
        draft.waitlistRequestedTime = null;
        draft.waitlistAvailableSeats = null;
      }
      draft.rescheduleOfferPending = errorCode === "outside_business_hours" || errorCode === "house_closed_day";
      draft.rescheduleMode = errorCode === "house_closed_day" ? "date" : errorCode === "outside_business_hours" ? "time" : null;
      draft.rescheduleAskedAt = draft.rescheduleOfferPending ? nowIso : null;
      if (errorCode === "house_closed_day") {
        draft.date = null;
        draft.time = null;
        draft.step = "date";
      } else {
        draft.time = null;
        draft.step = "time";
      }
      draft.active = true;
      draft.pausedAt = null;
    } else {
      draft.rescheduleOfferPending = false;
      draft.rescheduleMode = null;
      draft.rescheduleAskedAt = null;
      draft.active = false;
      draft.pausedAt = nowIso;
    }
    draft.confirmationPending = false;
    draft.confirmationAskedAt = null;
    draft.updatedAt = nowIso;
    await savePreferences(contact.id, { [RESERVATION_DRAFT_KEY]: serializeReservationDraft(draft) }, input.channelCode);
    await syncContactDetails();

    return {
      handled: true,
      reply: buildReservationRecoveryReply(draft, errorCode ?? "reservation_error", contact.displayName, errorDetails, preferredLanguage),
      reservationCreated: false,
    } as const;
  }
}
