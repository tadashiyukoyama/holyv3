import {
  type ServiceCaseProtocolPrefix,
  type ServiceCaseSourceKind,
  type ServiceCaseType,
} from "./types";

export interface BuildDerivedProtocolCodeInput {
  sourceKind: ServiceCaseSourceKind;
  sourceId: string;
  type: ServiceCaseType;
  createdAt: string;
  reservationCode?: string | null;
  conversationId?: string | null;
  shortConversationId?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface BuildDerivedProtocolCodeResult {
  code: string | null;
  prefix: ServiceCaseProtocolPrefix | null;
  warning?: string | null;
  specGap?: true;
}

function normalizeDateKey(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10).replaceAll("-", "");
}

function normalizeConversationId(value?: string | null) {
  const normalized = `${value ?? ""}`.trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (!normalized) return null;
  return normalized.slice(0, 12);
}

function normalizeReservationCode(value?: string | null) {
  const normalized = `${value ?? ""}`.trim();
  return normalized || null;
}

function prefixForType(type: ServiceCaseType): ServiceCaseProtocolPrefix | null {
  switch (type) {
    case "reservation":
    case "reservation_change":
    case "reservation_cancel":
      return "RES";
    case "complaint":
      return "REC";
    case "praise":
      return "ELO";
    case "general_request":
      return "SOL";
    case "event_quote":
      return "EVT";
    case "job_application":
      return "JOB";
    case "technical_issue":
      return "TEC";
    case "manager_request":
      return "GER";
    default:
      return null;
  }
}

function hasConversationContext(input: BuildDerivedProtocolCodeInput) {
  return Boolean(input.conversationId || input.shortConversationId);
}

function buildWithPrefix(prefix: ServiceCaseProtocolPrefix, dateKey: string, shortConversationId: string) {
  return `${prefix}-${dateKey}-${shortConversationId}`;
}

export function buildDerivedProtocolCode(input: BuildDerivedProtocolCodeInput): BuildDerivedProtocolCodeResult {
  const createdAtKey = normalizeDateKey(input.createdAt);
  const conversationSeed = normalizeConversationId(input.shortConversationId ?? input.conversationId ?? input.sourceId);
  const reservationCode = normalizeReservationCode(input.reservationCode);
  const prefix = prefixForType(input.type);

  if (input.sourceKind === "reservation" || input.type === "reservation" || input.type === "reservation_change" || input.type === "reservation_cancel") {
    if (reservationCode) {
      return {
        code: `RES-${reservationCode}`,
        prefix: "RES",
      };
    }

    return {
      code: null,
      prefix: "RES",
      warning: "SPEC_GAP",
      specGap: true,
    };
  }

  if (input.sourceKind === "alert") {
    if (reservationCode) {
      return {
        code: `RES-${reservationCode}`,
        prefix: "RES",
      };
    }

    if (!hasConversationContext(input) || !createdAtKey || !conversationSeed || !prefix) {
      return {
        code: null,
        prefix,
        warning: "SPEC_GAP",
        specGap: true,
      };
    }

    return {
      code: buildWithPrefix(prefix, createdAtKey, conversationSeed),
      prefix,
    };
  }

  if (!createdAtKey || !conversationSeed || !prefix) {
    return {
      code: null,
      prefix,
      warning: "SPEC_GAP",
      specGap: true,
    };
  }

  return {
    code: buildWithPrefix(prefix, createdAtKey, conversationSeed),
    prefix,
  };
}

export function getDerivedProtocolHumanLabel(prefix: ServiceCaseProtocolPrefix) {
  switch (prefix) {
    case "RES":
      return "Reserva";
    case "REC":
      return "Reclamacao";
    case "ELO":
      return "Elogio";
    case "SOL":
      return "Solicitacao";
    case "EVT":
      return "Evento / orcamento";
    case "JOB":
      return "Trabalhe conosco";
    case "TEC":
      return "Problema tecnico";
    case "GER":
      return "Falar com gerente";
    default:
      return "Protocolo";
  }
}
