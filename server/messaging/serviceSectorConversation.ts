import { db, schema } from "../db";
import { eq } from "drizzle-orm";
import { getHouseByKey } from "./houseDirectory";
import type { PublicAssistantAnalysis } from "./assistantBrain";
import type { PublicMessageInput } from "./service";
import { buildLatestPreferenceMap, isGenericDisplayName, isTruthlike, normalizeFlowText, normalizePhone, savePreferences } from "./conversationHelpers";
import { createTelegramAlertSafe } from "./managerAlerts";
import { updateCustomerServiceSnapshot } from "./serviceContext";
import { ensureServiceCaseRecord } from "./serviceCases";
import {
  buildServiceCapturePromptReply,
  buildHumanHandoffReply,
} from "./serviceCaptureReplies";
import {
  buildActiveServiceCaptureDraft,
  buildFreshServiceCaptureDraft,
  extractServiceCaptureDraft,
  getServiceCaptureMissingSteps,
  isServiceCaptureAnswerValid,
  parseReservationPhone,
  parseServiceCaptureCompany,
  parseServiceCaptureName,
  serializeServiceCaptureDraft,
  type ServiceCaptureDraftState,
} from "./serviceCaptureDraft";
import {
  serviceSectorLabel,
  serviceSectorRequiresCompany,
  serviceSectorRequiresHuman,
  type PublicServiceSector,
} from "./serviceTaxonomy";
import { buildTelegramExecutiveText, formatExecutiveChannelLabel } from "./telegramExecutiveFormat";

type PreferenceRow = { prefKey: string; prefValue: string };

type ServiceSectorContact = {
  id: string;
  displayName: string;
  phone?: string | null;
  customerId?: string | null;
};

type ServiceSectorCustomer = {
  id?: string | null;
  company?: string | null;
  phone?: string | null;
};

function normalizeServiceSectorFromMetadata(metadata?: Record<string, unknown> | null): PublicServiceSector | null {
  const candidate = metadata?.serviceSector;
  if (typeof candidate !== "string") return null;
  if (candidate === "reservation" || candidate === "complaint" || candidate === "suggestion" || candidate === "financial" || candidate === "purchases" || candidate === "commercial" || candidate === "human" || candidate === "general") {
    return candidate;
  }
  return null;
}

export async function maybeHandleServiceSectorConversation(params: {
  input: PublicMessageInput;
  contact: ServiceSectorContact;
  customer: ServiceSectorCustomer | null;
  conversationId: string;
  conversationMetadata: Record<string, unknown> | null;
  preferenceRows: PreferenceRow[];
  analysis: PublicAssistantAnalysis;
}) {
  const savedDraft = extractServiceCaptureDraft(buildLatestPreferenceMap(params.preferenceRows)[SERVICE_CAPTURE_DRAFT_KEY]);
  const conversationSector = normalizeServiceSectorFromMetadata(params.conversationMetadata);
  const currentMessageSector = detectServiceSectorFromMessage(params.input.message, params.input.intent ?? null);
  const serviceSector =
    savedDraft?.sector ??
    (params.analysis.serviceSector !== "general"
      ? params.analysis.serviceSector
      : currentMessageSector !== "general"
        ? conversationSector ?? currentMessageSector
        : conversationSector ?? "general");
  if (serviceSector === "general" || serviceSector === "reservation") return null;

  const nowIso = new Date().toISOString();
  const knownPhone = normalizePhone(params.input.phone) ?? normalizePhone(params.contact.phone) ?? normalizePhone(params.customer?.phone ?? null);
  const requiresCompany = serviceSectorRequiresCompany(serviceSector) || Boolean(params.analysis.customerCapture.needsCompany);
  const draft: ServiceCaptureDraftState = savedDraft && savedDraft.sector === serviceSector
    ? buildActiveServiceCaptureDraft(savedDraft, nowIso)
    : buildFreshServiceCaptureDraft(nowIso, serviceSector, requiresCompany);

  if (!draft.name && !isGenericDisplayName(params.contact.displayName)) {
    draft.name = params.contact.displayName;
  }
  if (!draft.phone && knownPhone && params.input.channelCode !== "whatsapp") {
    draft.phone = knownPhone;
  }
  if (!draft.company && params.customer?.company) {
    draft.company = params.customer.company;
  }

  if (!draft.name) {
    const parsedName = parseServiceCaptureName(params.input.message);
    if (parsedName) draft.name = parsedName;
  }
  if (!draft.phone) {
    const parsedPhone = parseReservationPhone(params.input.message);
    if (parsedPhone) draft.phone = parsedPhone;
    if (!draft.phone && params.input.channelCode === "whatsapp" && knownPhone && isTruthlike(params.input.message)) {
      draft.phone = knownPhone;
    }
  }
  if (!draft.company) {
    const parsedCompany = parseServiceCaptureCompany(params.input.message);
    if (parsedCompany) draft.company = parsedCompany;
  }

  if (serviceSector === "human") {
    draft.name = draft.name ?? (params.contact.displayName.trim() ? params.contact.displayName : null);
    if (!draft.phone && knownPhone) {
      draft.phone = knownPhone;
    }
  }

  await updateCustomerServiceSnapshot({
    customerId: params.contact.customerId ?? null,
    contactId: params.contact.id,
    channelCode: params.input.channelCode,
    sector: serviceSector,
    message: params.input.message,
    reply: null,
    name: draft.name,
    phone: draft.phone,
    company: draft.company,
  });

  await ensureServiceCaseRecord({
    input: params.input,
    contact: params.contact,
    customer: params.customer,
    conversationId: params.conversationId,
    analysis: params.analysis,
    sector: serviceSector,
  });

  const missingSteps = getServiceCaptureMissingSteps(draft);
  const nextStep: Exclude<import("./serviceCaptureDraft").ServiceCaptureStep, "completed"> | null = missingSteps[0] ?? null;
  if (savedDraft?.active && nextStep && savedDraft.step === nextStep && !isServiceCaptureAnswerValid(nextStep, params.input.message, params.input.channelCode, knownPhone)) {
    draft.active = true;
    draft.pausedAt = nowIso;
    draft.step = nextStep;
    draft.updatedAt = nowIso;
    await saveServiceCaptureDraft(params.contact.id, draft, params.input.channelCode);
    return {
      handled: true,
      reply: buildServiceCapturePromptReply(draft, nextStep, params.input.channelCode, knownPhone),
    } as const;
  }

  if (nextStep) {
    draft.active = true;
    draft.pausedAt = null;
    draft.step = nextStep;
    draft.updatedAt = nowIso;
    await saveServiceCaptureDraft(params.contact.id, draft, params.input.channelCode);
    return {
      handled: true,
      reply: buildServiceCapturePromptReply(draft, nextStep, params.input.channelCode, knownPhone),
    } as const;
  }

  const completedDraft: ServiceCaptureDraftState = {
    ...draft,
    active: false,
    step: "completed",
    updatedAt: nowIso,
  };
  await saveServiceCaptureDraft(params.contact.id, completedDraft, params.input.channelCode);

  const house = params.conversationMetadata?.selectedHouseKey ? getHouseByKey(String(params.conversationMetadata.selectedHouseKey)) : null;
  const houseLabel = house?.label ?? null;
  const replyTemplate = params.analysis.draftReply?.trim() || null;
  const serviceContactName = params.contact.displayName;
  const servicePhone = params.customer?.phone ?? params.contact.phone ?? params.input.phone ?? null;
  const serviceCompany = params.customer?.company ?? null;

  if (serviceSector === "complaint") {
    if (params.analysis.serviceUrgent) {
      const existingAlertId = typeof params.conversationMetadata?.serviceAlertId === "string" ? params.conversationMetadata.serviceAlertId : null;
      const alert = existingAlertId
        ? { id: existingAlertId }
        : await createTelegramAlertSafe({
            alertType: "complaint_urgent",
            severity: "high",
            title: `Reclamacao urgente via ${params.input.channelCode}`,
            message: buildTelegramExecutiveText("Reclamacao urgente", [
              ["Nome", serviceContactName],
              ["Telefone", servicePhone],
              ["Empresa", serviceCompany],
              ["Canal", formatExecutiveChannelLabel(params.input.channelCode)],
              ["Setor", serviceSectorLabel(serviceSector)],
              ["Resumo", params.input.message.slice(0, 220)],
            ]),
            deliveryChannel: "telegram",
            contactId: params.contact.id,
            conversationId: params.conversationId,
            payload: {
              channelCode: params.input.channelCode,
              sector: serviceSector,
              taskId: params.conversationMetadata?.serviceTaskId ?? null,
              contactName: serviceContactName,
              phone: servicePhone,
              company: serviceCompany,
            },
          });

      await db
        .update(schema.messagingConversations)
        .set({
          status: "needs_human",
          summary: "Reclamacao urgente encaminhada ao gerente",
          metadata: {
            ...(params.conversationMetadata ?? {}),
            handoffRequestedAt: new Date().toISOString(),
            handoffReason: "reclamacao urgente",
            handoffAlertId: alert?.id ?? null,
          },
          updatedAt: new Date(),
        })
        .where(eq(schema.messagingConversations.id, params.conversationId));

      return {
        handled: true,
        handoffRequested: true,
        conversationStatus: "needs_human",
        conversationSummary: "Reclamacao urgente encaminhada ao gerente",
        reply: replyTemplate || `Sinto muito por isso. Já registrei sua reclamação e vou chamar o gerente agora. Se surgir algo mais, me avise por aqui.`,
      } as const;
    }

    return {
      handled: true,
      conversationStatus: "open",
      conversationSummary: "Reclamacao formal registrada",
      reply: replyTemplate || `Sinto muito pela situação. Já registrei sua reclamação formalmente e nosso time responde em até 24h. Se quiser, posso seguir com mais algum detalhe.`,
    } as const;
  }

  if (serviceSector === "suggestion") {
    return {
      handled: true,
      conversationStatus: "open",
      conversationSummary: "Sugestao formal registrada",
      reply: replyTemplate || `Obrigado pela sugestão. Já registrei tudo por aqui e sua ideia vai entrar para análise com o time.`,
    } as const;
  }
  if (serviceSectorRequiresHuman(serviceSector)) {
    const alert = await createTelegramAlertSafe({
      alertType: `${serviceSector}_handoff`,
      severity: "warn",
      title: `Atendimento do setor ${serviceSectorLabel(serviceSector)} solicitado via ${params.input.channelCode}`,
      message: buildTelegramExecutiveText(`Atendimento ${serviceSectorLabel(serviceSector)} solicitado`, [
        ["Nome", serviceContactName],
        ["Telefone", servicePhone],
        ["Empresa", serviceCompany],
        ["Canal", formatExecutiveChannelLabel(params.input.channelCode)],
        ["Setor", serviceSectorLabel(serviceSector)],
        ["Resumo", params.input.message.slice(0, 220)],
      ]),
      deliveryChannel: "telegram",
      contactId: params.contact.id,
      conversationId: params.conversationId,
      payload: {
        channelCode: params.input.channelCode,
        sector: serviceSector,
        taskId: params.conversationMetadata?.serviceTaskId ?? null,
        contactName: serviceContactName,
        phone: servicePhone,
        company: serviceCompany,
      },
    });

    await db
      .update(schema.messagingConversations)
      .set({
        status: "needs_human",
        summary: `Encaminhado ao setor ${serviceSectorLabel(serviceSector)}`,
        metadata: {
          ...(params.conversationMetadata ?? {}),
          handoffRequestedAt: new Date().toISOString(),
          handoffReason: `setor ${serviceSector}`,
          handoffAlertId: alert?.id ?? null,
        },
        updatedAt: new Date(),
      })
      .where(eq(schema.messagingConversations.id, params.conversationId));

    return {
      handled: true,
      handoffRequested: true,
      conversationStatus: "needs_human",
      conversationSummary: `Atendimento encaminhado ao setor ${serviceSectorLabel(serviceSector)}`,
      reply: replyTemplate || buildHumanHandoffReply(params.contact.displayName, houseLabel),
    } as const;
  }

  return null;
}

const SERVICE_CAPTURE_DRAFT_KEY = "service_capture_draft";

async function saveServiceCaptureDraft(contactId: string, draft: ServiceCaptureDraftState, channelCode: PublicMessageInput["channelCode"]) {
  await savePreferences(contactId, { [SERVICE_CAPTURE_DRAFT_KEY]: serializeServiceCaptureDraft(draft) }, channelCode);
}

function detectServiceSectorFromMessage(message: string, intent?: PublicMessageInput["intent"] | null): PublicServiceSector {
  const normalized = normalizeFlowText(message);
  if (intent === "reservation") return "reservation";
  if (intent === "faq") return "general";
  if (normalized.includes("reclam")) return "complaint";
  if (normalized.includes("sugest")) return "suggestion";
  if (normalized.includes("finance") || normalized.includes("cobran")) return "financial";
  if (normalized.includes("compra") || normalized.includes("fornec")) return "purchases";
  if (normalized.includes("comercial") || normalized.includes("orcamento") || normalized.includes("orçamento")) return "commercial";
  if (normalized.includes("gerente") || normalized.includes("humano")) return "human";
  return "general";
}
