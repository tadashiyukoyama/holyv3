import { getHouseByKey, type HouseKey } from "./houseDirectory";
import { extractReservationPhoneDigits, isTruthlike, normalizeFlowText, normalizePhone } from "./conversationHelpers";
import { normalizeReservationPartySizeValue, normalizeReservationTimeValue, normalizeReservationDraftValues } from "./reservationNormalization";
import { serviceSectorLabel, type PublicServiceSector } from "./serviceTaxonomy";
import type { PublicChannelCode } from "./service";

export type ServiceCaptureStep = "name" | "phone" | "company" | "completed";

export type ServiceCaptureDraftState = {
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

export function extractServiceCaptureDraft(raw?: string | null): ServiceCaptureDraftState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceCaptureDraftState>;
    if (!parsed || typeof parsed !== "object") return null;
    if (!parsed.flowId || !parsed.startedAt || !parsed.updatedAt || !parsed.sector) return null;
    const step =
      parsed.step === "name" || parsed.step === "phone" || parsed.step === "company" || parsed.step === "completed"
        ? parsed.step
        : "name";
    const sector =
      parsed.sector === "complaint" ||
      parsed.sector === "suggestion" ||
      parsed.sector === "financial" ||
      parsed.sector === "purchases" ||
      parsed.sector === "commercial" ||
      parsed.sector === "human" ||
      parsed.sector === "general"
        ? parsed.sector
        : null;
    if (!sector) return null;

    return {
      flowId: parsed.flowId,
      active: parsed.active !== false,
      pausedAt: typeof parsed.pausedAt === "string" ? parsed.pausedAt : null,
      step,
      sector,
      requiresCompany: Boolean(parsed.requiresCompany),
      name: typeof parsed.name === "string" ? parsed.name : null,
      phone: typeof parsed.phone === "string" ? parsed.phone : null,
      company: typeof parsed.company === "string" ? parsed.company : null,
      taskId: typeof parsed.taskId === "string" ? parsed.taskId : null,
      alertId: typeof parsed.alertId === "string" ? parsed.alertId : null,
      startedAt: parsed.startedAt,
      updatedAt: parsed.updatedAt,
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
    flowId: crypto.randomUUID(),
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
  };
}

export function buildActiveServiceCaptureDraft(draft: ServiceCaptureDraftState, nowIso: string) {
  return {
    ...draft,
    active: true,
    pausedAt: null,
    updatedAt: nowIso,
  };
}

export function getServiceCaptureMissingSteps(
  draft: Pick<ServiceCaptureDraftState, "name" | "phone" | "company" | "requiresCompany">
) {
  const missing: Array<Exclude<ServiceCaptureStep, "completed">> = [];
  if (!draft.name?.trim()) missing.push("name");
  if (!draft.phone?.trim()) missing.push("phone");
  if (draft.requiresCompany && !draft.company?.trim()) missing.push("company");
  return missing;
}

export function parseServiceCaptureCompany(message: string) {
  const trimmed = message.trim();
  if (!trimmed) return null;
  const patterns = [
    /(?:sou da|somos da|represento|trabalho na|trabalho com|empresa|companhia|da empresa)\s+(.+)/i,
    /(?:empresa|companhia|marca|grupo)\s*:\s*(.+)$/i,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) {
      const candidate = match[1].trim().replace(/[.,!?]+$/g, "");
      if (candidate.length >= 2 && candidate.length <= 80) return candidate;
    }
  }
  if (/^[A-Za-zÀ-ÿ0-9\s.'&/-]{2,80}$/.test(trimmed) && /\b(empresa|ltda|mei|me|s\/a|sa|grupo|holding|pinturas|comercial|servicos|serviços|marketing|studio|clube|store|shop|bar|restaurante|consultoria|advocacia|clinica|clínica|construtora|imobiliaria|imobiliária)\b/i.test(trimmed)) {
    return trimmed.replace(/[.,!?]+$/g, "");
  }
  return null;
}

export function parseServiceCaptureName(message: string) {
  const trimmed = message.trim();
  if (!trimmed) return null;
  if (trimmed.length > 80) return null;
  if (!/^[A-Za-zÀ-ÿ\s.'-]+$/.test(trimmed)) return null;
  if (/\b(empresa|ltda|mei|me|s\/a|sa|grupo|holding|pinturas|comercial|servicos|serviços|marketing|studio|clube|store|shop|bar|restaurante|consultoria|advocacia|clinica|clínica|construtora|imobiliaria|imobiliária)\b/i.test(trimmed)) {
    return null;
  }
  return trimmed.replace(/[.,!?]+$/g, "");
}

export function parseReservationPhone(message: string) {
  return normalizePhone(extractReservationPhoneDigits(message));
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
