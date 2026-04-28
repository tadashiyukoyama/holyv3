import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "../db";
import { buildLatestPreferenceMap, isGenericDisplayName, isTruthlike, normalizeFlowText, normalizePhone, savePreferences } from "./conversationHelpers";
import { createTelegramAlertSafe } from "./managerAlerts";
import { buildTelegramExecutiveText, formatExecutiveChannelLabel } from "./telegramExecutiveFormat";
import type { PublicChannelCode, PublicMessageInput } from "./service";

type PreferenceRow = { prefKey: string; prefValue: string | null };

type CareerApplicationStep = "name" | "phone" | "email" | "vacancy" | "age" | "completed";

export type CareerApplicationDraftState = {
  flowId: string;
  active: boolean;
  pausedAt?: string | null;
  step: CareerApplicationStep;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  vacancy?: string | null;
  age?: number | null;
  alertId?: string | null;
  startedAt: string;
  updatedAt: string;
};

type CareerContact = {
  id: string;
  displayName: string;
  phone?: string | null;
  email?: string | null;
  customerId?: string | null;
};

type CareerCustomer = {
  id?: string | null;
  phone?: string | null;
  historySummary?: string | null;
};

type CareerCaptureReply = {
  handled: true;
  reply: string;
  conversationStatus?: "open";
  conversationSummary?: string;
  quickReplies?: Array<{ id: string; title: string }> | null;
};

const CAREER_APPLICATION_DRAFT_KEY = "career_application_draft";

function buildCareerLeadSignals() {
  return [
    /\b(trabalhe conosco|trabalha conosco|vagas?|vaga|emprego|empregos|carreira|oportunidade(s)?|curriculo|recrutamento|selecao)\b/,
    /\b(quero (uma )?vaga|quero trabalhar|gostaria de trabalhar|me candidatar|enviar curriculo|mandar curriculo)\b/,
  ];
}

function buildCareerConflictSignals() {
  return [
    /\b(cardapio|menu|prato|bebida|cerveja|horario|horarios|endereco|localizacao|mapa|reserva|reservar|mesa|evento|eventos)\b/,
    /\b(financeiro|faturamento|cobranca|comercial|compras?|suporte|reclamacao|sugestao|gerente|humano)\b/,
  ];
}

function parseCareerName(message: string) {
  const trimmed = message.trim().replace(/\s+/g, " ");
  if (!trimmed || trimmed.length < 2 || trimmed.length > 80) return null;
  if (/[@\d]/.test(trimmed)) return null;
  if (/\b(vaga|emprego|curriculo|curriculum|trabalh|carreira|oportunidade|idade|telefone|celular|whatsapp|email)\b/i.test(trimmed)) {
    return null;
  }
  const folded = normalizeFlowText(trimmed);
  if (!/^[a-z' -]+$/.test(folded)) return null;
  return trimmed.replace(/[.,!?]+$/g, "");
}

function parseCareerPhone(message: string) {
  const digits = normalizePhone(message);
  if (!digits || digits.length < 10 || digits.length > 13) return null;
  return digits;
}

function parseCareerEmail(message: string) {
  const trimmed = message.trim();
  const match = trimmed.match(/\b([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})\b/i);
  return match?.[1]?.trim() ?? null;
}

function parseCareerVacancy(message: string) {
  const trimmed = message.trim().replace(/\s+/g, " ");
  if (!trimmed || trimmed.length < 2 || trimmed.length > 120) return null;
  const normalized = normalizeFlowText(trimmed);
  if (
    [
      "oi",
      "ola",
      "bom dia",
      "boa tarde",
      "boa noite",
      "tudo bem",
      "sim",
      "s",
      "ok",
      "okay",
      "beleza",
      "valeu",
      "obrigado",
      "obrigada",
      "continuar",
      "segue",
      "seguir",
      "depois",
      "quero trabalhar",
      "trabalhe conosco",
    ].includes(normalized)
  ) {
    return null;
  }

  const explicit = normalized.match(/(?:vaga|cargo|posicao|funcao)\s*[:\-]\s*(.+)$/i);
  const candidate = explicit?.[1]?.trim() || trimmed;
  if (/^\d+$/.test(candidate)) return null;
  if (parseCareerEmail(candidate) || parseCareerPhone(candidate)) return null;
  if (/\b(idade|anos|telefone|celular|email|mail|nome)\b/i.test(candidate)) return null;
  return candidate.replace(/[.,!?]+$/g, "");
}

function parseCareerAge(message: string) {
  const normalized = normalizeFlowText(message);
  const explicit = normalized.match(/\b(?:idade)\s*[:\-]?\s*(\d{1,3})\b/) ?? normalized.match(/\b(\d{1,3})\s*(?:anos?|anos de idade)\b/);
  const bare = /^\d{1,3}$/.test(normalized) ? normalized.match(/^\d{1,3}$/) : null;
  const candidate = explicit?.[1] ?? bare?.[0] ?? null;
  if (!candidate) return null;
  const age = Number(candidate);
  if (!Number.isFinite(age) || age < 14 || age > 100) return null;
  return age;
}

function isCareerLeadMessage(message: string) {
  const normalized = normalizeFlowText(message);
  if (!normalized) return false;
  return buildCareerLeadSignals().some(pattern => pattern.test(normalized));
}

function isCareerConflictMessage(message: string) {
  const normalized = normalizeFlowText(message);
  if (!normalized) return false;
  return buildCareerConflictSignals().some(pattern => pattern.test(normalized));
}

function isLikelyResumeMessage(message: string) {
  const normalized = normalizeFlowText(message);
  if (!normalized) return false;
  return [
    /\b(sim|s|ok|okay|claro|confirmo|continuar|retomar|seguir|prosseguir|manda|enviar|segue)\b/,
    /\b(onde paramos|onde ficamos)\b/,
  ].some(pattern => pattern.test(normalized));
}

function getCareerMissingSteps(draft: Pick<CareerApplicationDraftState, "name" | "phone" | "email" | "vacancy" | "age">) {
  const missing: Array<Exclude<CareerApplicationStep, "completed">> = [];
  if (!draft.name?.trim()) missing.push("name");
  if (!draft.phone?.trim()) missing.push("phone");
  if (!draft.email?.trim()) missing.push("email");
  if (!draft.vacancy?.trim()) missing.push("vacancy");
  if (typeof draft.age !== "number" || !Number.isFinite(draft.age)) missing.push("age");
  return missing;
}

export function extractCareerApplicationDraft(raw?: string | null): CareerApplicationDraftState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CareerApplicationDraftState>;
    if (!parsed || typeof parsed !== "object" || typeof parsed.flowId !== "string") return null;
    return {
      flowId: parsed.flowId,
      active: Boolean(parsed.active),
      pausedAt: typeof parsed.pausedAt === "string" ? parsed.pausedAt : null,
      step:
        parsed.step === "name" ||
        parsed.step === "phone" ||
        parsed.step === "email" ||
        parsed.step === "vacancy" ||
        parsed.step === "age" ||
        parsed.step === "completed"
          ? parsed.step
          : "name",
      name: typeof parsed.name === "string" ? parsed.name : null,
      phone: typeof parsed.phone === "string" ? parsed.phone : null,
      email: typeof parsed.email === "string" ? parsed.email : null,
      vacancy: typeof parsed.vacancy === "string" ? parsed.vacancy : null,
      age: typeof parsed.age === "number" && Number.isFinite(parsed.age) ? parsed.age : null,
      alertId: typeof parsed.alertId === "string" ? parsed.alertId : null,
      startedAt: typeof parsed.startedAt === "string" ? parsed.startedAt : new Date().toISOString(),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function serializeCareerApplicationDraft(draft: CareerApplicationDraftState) {
  return JSON.stringify(draft);
}

export function buildFreshCareerApplicationDraft(nowIso: string): CareerApplicationDraftState {
  return {
    flowId: randomUUID(),
    active: true,
    pausedAt: null,
    step: "name",
    name: null,
    phone: null,
    email: null,
    vacancy: null,
    age: null,
    alertId: null,
    startedAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildActiveCareerApplicationDraft(draft: CareerApplicationDraftState, nowIso: string) {
  return {
    ...draft,
    active: true,
    pausedAt: null,
    updatedAt: nowIso,
  };
}

export function buildPausedCareerApplicationDraft(draft: CareerApplicationDraftState, nowIso: string) {
  return {
    ...draft,
    active: false,
    pausedAt: nowIso,
    updatedAt: nowIso,
  };
}

export function isCareerApplicationLeadMessage(message: string) {
  return isCareerLeadMessage(message);
}

export function isCareerApplicationAnswerValid(
  step: Exclude<CareerApplicationStep, "completed">,
  message: string,
  channelCode: PublicChannelCode,
  knownPhone?: string | null
) {
  switch (step) {
    case "name":
      return parseCareerName(message) !== null;
    case "phone":
      return parseCareerPhone(message) !== null || (channelCode === "whatsapp" && Boolean(knownPhone) && isTruthlike(message));
    case "email":
      return parseCareerEmail(message) !== null;
    case "vacancy":
      return parseCareerVacancy(message) !== null;
    case "age":
      return parseCareerAge(message) !== null;
    default:
      return false;
  }
}

export function buildCareerApplicationPromptReply(step: Exclude<CareerApplicationStep, "completed">) {
  switch (step) {
    case "name":
      return "Perfeito. Qual nome completo devo registrar?";
    case "phone":
      return "Perfeito. Qual telefone eu devo usar para contato?";
    case "email":
      return "Perfeito. Qual e-mail eu devo usar para retorno?";
    case "vacancy":
      return "Perfeito. Para qual vaga voce quer se candidatar?";
    case "age":
      return "Perfeito. Qual sua idade?";
    default:
      return "Perfeito. Pode me passar os dados da candidatura?";
  }
}

function buildCareerApplicationSubmittedReply(contactName: string, vacancy: string | null) {
  const vacancyLabel = vacancy ? ` para a vaga de ${vacancy}` : "";
  return `${contactName}, obrigado. Recebi seu cadastro${vacancyLabel} e ja encaminhei para o gerente.`;
}

export function buildCareerApplicationTelegramMessage(input: {
  name: string | null;
  phone: string | null;
  email: string | null;
  vacancy: string | null;
  age: number | null;
  channelCode: PublicChannelCode;
  contactName: string;
}) {
  return buildTelegramExecutiveText("Nova candidatura", [
    ["Nome", input.name ?? input.contactName],
    ["Telefone", input.phone],
    ["E-mail", input.email],
    ["Vaga pretendida", input.vacancy],
    ["Idade", input.age !== null ? `${input.age}` : null],
    ["Canal", formatExecutiveChannelLabel(input.channelCode)],
  ]);
}

export async function maybeHandleCareerConversation(params: {
  input: PublicMessageInput;
  contact: CareerContact;
  customer: CareerCustomer | null;
  conversationId: string;
  preferenceRows: PreferenceRow[];
}) {
  const preferenceMap = buildLatestPreferenceMap(params.preferenceRows.map(row => ({ prefKey: row.prefKey, prefValue: row.prefValue ?? "" })));
  const savedDraft = extractCareerApplicationDraft(preferenceMap[CAREER_APPLICATION_DRAFT_KEY]);
  const nowIso = new Date().toISOString();
  const knownPhone = normalizePhone(params.input.phone) ?? normalizePhone(params.contact.phone) ?? normalizePhone(params.customer?.phone ?? null);
  const message = params.input.message.trim();

  const isLeadMessage = isCareerLeadMessage(message);
  const hasContinuationSignal =
    Boolean(savedDraft?.active) &&
    (isLikelyResumeMessage(message) ||
      Boolean(parseCareerName(message)) ||
      Boolean(parseCareerPhone(message)) ||
      Boolean(parseCareerEmail(message)) ||
      Boolean(parseCareerVacancy(message)) ||
      Boolean(parseCareerAge(message)));

  if (!savedDraft?.active && !isLeadMessage) return null;

  if (savedDraft?.active && isCareerConflictMessage(message)) {
    const pausedDraft = buildPausedCareerApplicationDraft(savedDraft, nowIso);
    await savePreferences(params.contact.id, { [CAREER_APPLICATION_DRAFT_KEY]: serializeCareerApplicationDraft(pausedDraft) }, params.input.channelCode);
    return null;
  }

  if (savedDraft?.active && !hasContinuationSignal && !isLeadMessage) {
    const pausedDraft = buildPausedCareerApplicationDraft(savedDraft, nowIso);
    await savePreferences(params.contact.id, { [CAREER_APPLICATION_DRAFT_KEY]: serializeCareerApplicationDraft(pausedDraft) }, params.input.channelCode);
    return null;
  }

  const draft: CareerApplicationDraftState = savedDraft ? buildActiveCareerApplicationDraft(savedDraft, nowIso) : buildFreshCareerApplicationDraft(nowIso);

  if (!draft.name && !isGenericDisplayName(params.contact.displayName)) {
    draft.name = params.contact.displayName;
  }
  if (!draft.phone && knownPhone && params.input.channelCode === "whatsapp" && isTruthlike(message)) {
    draft.phone = knownPhone;
  }
  if (!draft.email && params.contact.email) {
    draft.email = params.contact.email;
  }

  if (!draft.name) {
    const parsedName = parseCareerName(message);
    if (parsedName) draft.name = parsedName;
  }
  if (!draft.phone) {
    const parsedPhone = parseCareerPhone(message);
    if (parsedPhone) draft.phone = parsedPhone;
  }
  if (!draft.email) {
    const parsedEmail = parseCareerEmail(message);
    if (parsedEmail) draft.email = parsedEmail;
  }
  if (!draft.vacancy) {
    const parsedVacancy = parseCareerVacancy(message);
    if (parsedVacancy) draft.vacancy = parsedVacancy;
  }
  if (typeof draft.age !== "number") {
    const parsedAge = parseCareerAge(message);
    if (parsedAge !== null) draft.age = parsedAge;
  }

  const missingSteps = getCareerMissingSteps(draft);
  const nextStep: Exclude<CareerApplicationStep, "completed"> | null = missingSteps[0] ?? null;

  if (nextStep) {
    draft.active = true;
    draft.pausedAt = null;
    draft.step = nextStep;
    draft.updatedAt = nowIso;
    await savePreferences(params.contact.id, { [CAREER_APPLICATION_DRAFT_KEY]: serializeCareerApplicationDraft(draft) }, params.input.channelCode);
    return {
      handled: true,
      reply: buildCareerApplicationPromptReply(nextStep),
      conversationStatus: "open",
      conversationSummary: "Candidatura em andamento",
      quickReplies: null,
    } satisfies CareerCaptureReply;
  }

  const completedDraft: CareerApplicationDraftState = {
    ...draft,
    active: false,
    step: "completed",
    updatedAt: nowIso,
  };
  await savePreferences(params.contact.id, { [CAREER_APPLICATION_DRAFT_KEY]: serializeCareerApplicationDraft(completedDraft) }, params.input.channelCode);

  const telegramMessage = buildCareerApplicationTelegramMessage({
    name: completedDraft.name ?? params.contact.displayName,
    phone: completedDraft.phone ?? knownPhone ?? null,
    email: completedDraft.email ?? params.contact.email ?? null,
    vacancy: completedDraft.vacancy ?? null,
    age: completedDraft.age ?? null,
    channelCode: params.input.channelCode,
    contactName: params.contact.displayName,
  });

  const alert = await createTelegramAlertSafe({
    alertType: "career_application",
    severity: "info",
    title: `Nova candidatura via ${params.input.channelCode}`,
    message: telegramMessage,
    deliveryChannel: "telegram",
    contactId: params.contact.id,
    conversationId: params.conversationId,
    payload: {
      source: "public",
      flow: "career_application",
      channelCode: params.input.channelCode,
      name: completedDraft.name ?? params.contact.displayName,
      phone: completedDraft.phone ?? knownPhone ?? null,
      email: completedDraft.email ?? null,
      vacancy: completedDraft.vacancy ?? null,
      age: completedDraft.age ?? null,
    },
  });

  await db
    .update(schema.messagingConversations)
    .set({
      summary: `Candidatura recebida${completedDraft.vacancy ? ` - ${completedDraft.vacancy}` : ""}`,
      metadata: {
        careerApplicationAt: nowIso,
        careerApplicationAlertId: alert?.id ?? null,
        careerApplicationData: {
          name: completedDraft.name ?? params.contact.displayName,
          phone: completedDraft.phone ?? knownPhone ?? null,
          email: completedDraft.email ?? null,
          vacancy: completedDraft.vacancy ?? null,
          age: completedDraft.age ?? null,
          channelCode: params.input.channelCode,
        },
      },
      updatedAt: new Date(),
    })
    .where(eq(schema.messagingConversations.id, params.conversationId));

  return {
    handled: true,
    reply: buildCareerApplicationSubmittedReply(params.contact.displayName, completedDraft.vacancy ?? null),
    conversationStatus: "open",
    conversationSummary: `Candidatura recebida${completedDraft.vacancy ? ` - ${completedDraft.vacancy}` : ""}`,
    quickReplies: null,
  } satisfies CareerCaptureReply;
}
