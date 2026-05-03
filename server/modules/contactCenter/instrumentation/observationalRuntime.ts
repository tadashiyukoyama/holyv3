import type { CoverageId } from "../../../../shared/contactCenter";
import {
  redactDecisionTraceForLog,
  summarizeDecisionTrace,
  type DecisionTrace,
} from "../../../../shared/contactCenterTrace";
import {
  getServiceCasePriorityLabel,
  getServiceCaseTypeLabel,
  type ServiceCaseDraft,
  type ServiceCaseTimelineEvent,
} from "../../../../shared/contactCenterServiceCase";
import { buildLegacyInstrumentationResult } from "./legacyServiceCaseAdapter";
import type {
  LegacyInstrumentationInput,
  LegacyInstrumentationSignal,
} from "./legacyInstrumentationTypes";

export const OBSERVATION_DROPPED_REASONS = ["observation_disabled", "observation_error"] as const;
export type ObservationDroppedReason = (typeof OBSERVATION_DROPPED_REASONS)[number];

export const OBSERVATION_MODES = ["dry_run", "disabled"] as const;
export type ObservationMode = (typeof OBSERVATION_MODES)[number];

export interface ObservationalRuntimeInput {
  enabled?: boolean;
  legacySignal: LegacyInstrumentationSignal;
  sourceComponent: string;
  now: string | Date | number;
  coverageIds?: CoverageId[] | null;
  mode?: ObservationMode | null;
}

export interface ObservationalRuntimeOutput {
  enabled: boolean;
  decisionTrace?: DecisionTrace | null;
  serviceCaseDraft?: ServiceCaseDraft | null;
  timelineEvents?: ServiceCaseTimelineEvent[] | null;
  warnings: string[];
  legacyComponents: string[];
  droppedReason?: ObservationDroppedReason | null;
}

function normalizeString(value?: string | null) {
  const next = value?.trim() ?? "";
  return next.length ? next : null;
}

function normalizeCoverageIds(ids?: CoverageId[] | null) {
  if (!Array.isArray(ids)) return null;
  const next = ids.filter((id): id is CoverageId => typeof id === "string" && id.trim().length > 0);
  return next.length ? next : null;
}

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values.filter((value): value is string => typeof value === "string" && value.trim().length > 0)));
}

function isObservationEnabled(input?: Pick<ObservationalRuntimeInput, "enabled" | "mode"> | null) {
  if (!input) return false;
  if (input.mode === "disabled") return false;
  return input.enabled === true;
}

function extractSourceComponentLabel(sourceComponent: string) {
  return normalizeString(sourceComponent) ?? "contact_center_observation";
}

function mergeLegacyComponents(sourceComponent: string, legacyComponents: string[] | null | undefined) {
  return uniqueStrings([extractSourceComponentLabel(sourceComponent), ...(legacyComponents ?? [])]);
}

function normalizeLegacySignal(
  input: ObservationalRuntimeInput,
): LegacyInstrumentationInput {
  const coverageIds = normalizeCoverageIds(input.coverageIds);
  const legacySignal = {
    ...input.legacySignal,
    ...(coverageIds ? { coverageIds } : {}),
  } as LegacyInstrumentationSignal;

  return {
    signal: legacySignal,
    at: input.now,
  };
}

function redactedSafeText(value?: string | null) {
  if (!value) return null;
  let next = value;
  next = next.replace(/(?:\+?55\s*)?(?:\(?\d{2}\)?[\s-]*)?\d{4,5}[\s-]?\d{4}\b/g, "[redacted]");
  next = next.replace(/(bearer\s+[A-Za-z0-9._\-+/=]{8,}|(?:access[_-]?token|refresh[_-]?token|client[_-]?secret|app[_-]?secret|webhook[_-]?secret|api[_-]?key|private[_-]?key|password|secret|token)\s*[:=]\s*[^\s,;]+)/gi, "[redacted]");
  next = next.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[redacted]");
  next = next.replace(/\b\d{10,13}\b/g, "[redacted]");
  next = next.replace(/\b(?:provider_error|outside_business_hours|metadata|needs_human|internal_error|missing_token|unauthorized|forbidden|not_found)\b/gi, "[redacted]");
  return next;
}

function buildSafeSummaryParts(output: ObservationalRuntimeOutput) {
  const parts: string[] = [];
  if (!output.enabled) {
    parts.push("Observacao desligada");
    if (output.droppedReason === "observation_error") {
      parts.push("falha interna preservou o fluxo principal");
    }
    return parts;
  }

  parts.push("Observacao ativa");

  if (output.decisionTrace) {
    parts.push(summarizeDecisionTrace(redactDecisionTraceForLog(output.decisionTrace)));
  }

  if (output.serviceCaseDraft) {
    const typeLabel = getServiceCaseTypeLabel(output.serviceCaseDraft.type);
    const priorityLabel = getServiceCasePriorityLabel(output.serviceCaseDraft.priority);
    const draftSummary = output.serviceCaseDraft.summary ?? null;
    const humanDraftSummary = draftSummary ? `, ${draftSummary}` : "";
    parts.push(`Protocolo ${typeLabel.toLowerCase()}, prioridade ${priorityLabel.toLowerCase()}${humanDraftSummary}`);
  }

  if (!output.decisionTrace && !output.serviceCaseDraft) {
    parts.push("sem sinal observavel suficiente");
  }

  return parts;
}

export function isContactCenterObservationEnabled(input?: Pick<ObservationalRuntimeInput, "enabled" | "mode"> | null) {
  return isObservationEnabled(input);
}

export function runContactCenterObservation(input: ObservationalRuntimeInput): ObservationalRuntimeOutput {
  const enabled = isContactCenterObservationEnabled(input);
  const sourceComponent = extractSourceComponentLabel(input.sourceComponent);

  if (!enabled) {
    return {
      enabled: false,
      warnings: ["observation_disabled"],
      legacyComponents: [sourceComponent],
      droppedReason: "observation_disabled",
    };
  }

  try {
    const result = buildLegacyInstrumentationResult(normalizeLegacySignal(input));
    return {
      enabled: true,
      decisionTrace: result.decisionTrace,
      serviceCaseDraft: result.serviceCaseDraft ?? null,
      timelineEvents: result.timelineEvents ?? null,
      warnings: uniqueStrings(result.warnings),
      legacyComponents: mergeLegacyComponents(sourceComponent, result.legacyComponents),
      droppedReason: null,
    };
  } catch {
    return {
      enabled: true,
      warnings: ["observation_error"],
      legacyComponents: [sourceComponent],
      droppedReason: "observation_error",
    };
  }
}

export function safeRunContactCenterObservation(input: ObservationalRuntimeInput): ObservationalRuntimeOutput {
  try {
    return runContactCenterObservation(input);
  } catch {
    return {
      enabled: Boolean(input.enabled && input.mode !== "disabled"),
      warnings: ["observation_error"],
      legacyComponents: [extractSourceComponentLabel(input.sourceComponent)],
      droppedReason: "observation_error",
    };
  }
}

export function summarizeObservationForDebug(output: ObservationalRuntimeOutput) {
  const summary = buildSafeSummaryParts(output).join(". ");
  const redacted = redactedSafeText(summary) ?? "";
  return redacted || "Observacao sem detalhes.";
}
