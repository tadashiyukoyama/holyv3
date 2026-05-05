import { randomUUID } from "node:crypto";
import { analyzePublicMessage, buildDeterministicPublicAssistantAnalysis, type PublicAssistantAnalysis, type PublicAssistantAnalysisInput } from "./assistantBrain";
import type { ConversationAction, ConversationRoute, ConversationRouteDecision, ConversationRouteGuardStatus, ConversationRouteHandler } from "./conversationRouter";
import type { PublicChannelCode } from "../modules/messaging/core";

export type ConciergePlannerSource = "openai" | "deterministic";

export type ConciergeProgressAckKind = "planning" | "checking" | "waiting_tool";

export type ConciergeProgressAck = {
  turnId: string;
  channelCode: PublicChannelCode;
  kind: ConciergeProgressAckKind;
  text: string;
  emittedAt: string;
};

export type ConciergeRuntimeConfig = {
  pipelineEnabled: boolean;
  progressAckEnabled: boolean;
  shadowAuditEnabled: boolean;
  progressAckThresholdMs: number;
  plannerTimeoutMs: number;
  actionTimeoutMs: number;
  composerTimeoutMs: number;
  totalTurnBudgetMs: number;
};

export type ConciergePlannerOutcome = {
  turnId: string;
  analysis: PublicAssistantAnalysis;
  plannerSource: ConciergePlannerSource;
  timedOut: boolean;
  staleDiscarded: boolean;
  progressAckEmitted: boolean;
  progressAck: ConciergeProgressAck | null;
  elapsedMs: number;
};

export type ConciergePolicyResult = {
  allowed: boolean;
  decision:
    | "allow"
    | "block"
    | "ask_clarification"
    | "require_human"
    | "require_manager_check"
    | "require_confirmation";
  reason: string;
  knowledgeGuard: ConversationRouteDecision["knowledgeGuard"]["status"];
  blockedBecause?: string;
};

export type ConciergeActionResult = {
  turnId: string;
  ok: boolean;
  action:
    | "none"
    | "reply_only"
    | "handoff"
    | "pause_flow"
    | "resume_flow"
    | "create_reservation"
    | "update_reservation_draft"
    | "create_service_case"
    | "manager_check";
  success: boolean;
  partial?: boolean;
  conversationStatus?: "open" | "needs_human" | "resolved";
  handoffRequested?: boolean;
  reservationCreated?: boolean;
  reservationCode?: string | null;
  serviceCaseCreated?: boolean;
  serviceCaseCode?: string | null;
  activeFlow?: string | null;
  activeFlowPaused?: boolean;
  errorCode?: string;
  safeFallbackAction?:
    | "ask_clarification"
    | "handoff"
    | "manager_check"
    | "retry_later"
    | "deterministic_reply";
  verifiedFacts: Array<{
    key: string;
    value: unknown;
    source: "database" | "policy" | "tool" | "static_knowledge" | "user";
  }>;
};

export type ConciergeComposerInput = {
  agentPlan: ConciergePlannerOutcome | null;
  policyResult: ConciergePolicyResult;
  actionResult: ConciergeActionResult;
  conversationState: {
    status: "open" | "needs_human" | "resolved";
    activeFlow: string | null;
    activeStep: string | null;
  };
  verifiedFacts: ConciergeActionResult["verifiedFacts"];
  language: "pt" | "en";
};

export type ConciergeConversationTurnOutcome = {
  ok: boolean;
  turnId: string;
  planner: ConciergePlannerOutcome;
  policyResult: ConciergePolicyResult;
  actionResult: ConciergeActionResult;
  composerResult: {
    ok: boolean;
    source: "ai" | "safe_deterministic";
    reply: string;
    errorCode?: string;
  };
  deliveryResult?: {
    ok: boolean;
    status: "sent" | "queued" | "failed" | "not_applicable";
    provider?: string;
    errorCode?: string;
  };
  finalReply: string;
  userVisibleStatus:
    | "answered"
    | "clarification_needed"
    | "handoff_requested"
    | "manager_check_requested"
    | "action_completed"
    | "action_failed_safe"
    | "queued_for_delivery";
  audit: {
    plannerSource: ConciergePlannerSource;
    actionExecuted: boolean;
    actionSuccess: boolean;
    fallbackUsed: boolean;
    fallbackReason: string | null;
    progressAckEmitted: boolean;
    progressAckKind: ConciergeProgressAckKind | null;
    staleDiscarded: boolean;
  };
};

function readBooleanEnv(value: string | undefined, fallback: boolean) {
  if (typeof value !== "string") return fallback;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return fallback;
  return ["1", "true", "yes", "on"].includes(normalized);
}

function readNumberEnv(value: string | undefined, fallback: number) {
  const candidate = Number(value?.trim() ?? "");
  return Number.isFinite(candidate) && candidate > 0 ? Math.floor(candidate) : fallback;
}

export function getConciergeRuntimeConfig(): ConciergeRuntimeConfig {
  return {
    pipelineEnabled: readBooleanEnv(process.env.CONCIERGE_PIPELINE_ENABLED, true),
    progressAckEnabled: readBooleanEnv(process.env.CONCIERGE_PROGRESS_ACK_ENABLED, true),
    shadowAuditEnabled: readBooleanEnv(process.env.CONCIERGE_SHADOW_AUDIT_ENABLED, false),
    progressAckThresholdMs: readNumberEnv(process.env.CONCIERGE_PROGRESS_ACK_THRESHOLD_MS, 1800),
    plannerTimeoutMs: readNumberEnv(process.env.CONCIERGE_PLANNER_TIMEOUT_MS, 12000),
    actionTimeoutMs: readNumberEnv(process.env.CONCIERGE_ACTION_TIMEOUT_MS, 10000),
    composerTimeoutMs: readNumberEnv(process.env.CONCIERGE_COMPOSER_TIMEOUT_MS, 10000),
    totalTurnBudgetMs: readNumberEnv(process.env.CONCIERGE_TOTAL_TURN_BUDGET_MS, 25000),
  };
}

export function buildConciergeTurnId(input: { conversationId: string; externalId: string; messageId?: string | null }) {
  const suffix = input.messageId?.trim() || input.externalId.trim() || randomUUID();
  return `turn:${input.conversationId}:${suffix}`;
}

function normalizeFlowText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\uFFFD/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function classifyProgressAckKind(message: string, analysis: PublicAssistantAnalysisInput["intentHint"] | null): ConciergeProgressAckKind {
  const normalized = normalizeFlowText(message);
  const reservationSignal =
    analysis === "reservation" ||
    /\b(reserva|reservar|mesa|agendar|agendamento|booking|confirmar|confirmacao|confirma)\b/.test(normalized);
  const careerSignal = /\b(vaga|vagas|emprego|trabalhar|carreira|curriculo|curriculum|recrutamento|selecao)\b/.test(normalized);
  const humanSignal = /\b(humano|atendente|gerente|suporte|pessoa)\b/.test(normalized);
  const financialSignal = /\b(financeiro|cobranca|cobrado|estorno|pagamento|duplicada)\b/.test(normalized);

  if (humanSignal && !reservationSignal) return "waiting_tool";
  if (financialSignal) return "waiting_tool";
  if (careerSignal) return "checking";
  if (reservationSignal) return "planning";
  return "planning";
}

export function buildConciergeProgressAck(input: {
  turnId: string;
  channelCode: PublicChannelCode;
  message: string;
  intentHint?: PublicAssistantAnalysisInput["intentHint"] | null;
}): ConciergeProgressAck {
  const kind = classifyProgressAckKind(input.message, input.intentHint ?? null);
  const languageText =
    input.channelCode === "site_chat"
      ? "Recebemos sua solicitacao, estou checando agora."
      : kind === "waiting_tool"
        ? "Recebi sua solicitacao, estou verificando com a equipe agora."
        : kind === "checking"
          ? "Recebi sua solicitacao, estou checando as informacoes agora."
          : kind === "planning"
            ? "Recebi sua solicitacao, estou checando agora."
            : "Recebi sua solicitacao, estou verificando agora.";

  return {
    turnId: input.turnId,
    channelCode: input.channelCode,
    kind,
    text: languageText,
    emittedAt: new Date().toISOString(),
  };
}

function buildTimeoutError() {
  const error = new Error("concierge_planner_timeout");
  error.name = "ConciergePlannerTimeoutError";
  return error;
}

export async function runConciergePlanner(
  input: PublicAssistantAnalysisInput,
  options: {
    turnId: string;
    config?: Partial<ConciergeRuntimeConfig>;
    onProgressAck?: (ack: ConciergeProgressAck) => Promise<void> | void;
  }
): Promise<ConciergePlannerOutcome> {
  const config = {
    ...getConciergeRuntimeConfig(),
    ...(options.config ?? {}),
  };

  const startedAt = Date.now();
  let progressAckEmitted = false;
  let progressAck: ConciergeProgressAck | null = null;
  let progressAckTimer: ReturnType<typeof setTimeout> | null = null;
  let plannerTimeoutTimer: ReturnType<typeof setTimeout> | null = null;

  const emitProgressAck = async () => {
    if (!config.progressAckEnabled || progressAckEmitted) return;
    progressAckEmitted = true;
    progressAck = buildConciergeProgressAck({
      turnId: options.turnId,
      channelCode: input.channelCode,
      message: input.message,
      intentHint: input.intentHint ?? null,
    });
    if (options.onProgressAck) {
      await Promise.resolve(options.onProgressAck(progressAck)).catch(error => {
        console.warn(
          "concierge_progress_ack_failed",
          JSON.stringify({
            turnId: options.turnId,
            channelCode: input.channelCode,
            error: error instanceof Error ? error.message : String(error),
          })
        );
      });
    }
  };

  if (config.progressAckEnabled && config.progressAckThresholdMs > 0) {
    progressAckTimer = setTimeout(() => {
      void emitProgressAck();
    }, config.progressAckThresholdMs);
  }

  const plannerPromise = analyzePublicMessage(input);
  const timeoutPromise = new Promise<never>((_, reject) => {
    plannerTimeoutTimer = setTimeout(() => reject(buildTimeoutError()), config.plannerTimeoutMs);
  });

  try {
    const analysis = await Promise.race([plannerPromise, timeoutPromise]);
    return {
      turnId: options.turnId,
      analysis,
      plannerSource: analysis.analysisSource,
      timedOut: false,
      staleDiscarded: false,
      progressAckEmitted,
      progressAck,
      elapsedMs: Date.now() - startedAt,
    };
  } catch (error) {
    const analysis = buildDeterministicPublicAssistantAnalysis(input);
    return {
      turnId: options.turnId,
      analysis,
      plannerSource: "deterministic",
      timedOut: true,
      staleDiscarded: true,
      progressAckEmitted,
      progressAck,
      elapsedMs: Date.now() - startedAt,
    };
  } finally {
    if (progressAckTimer) clearTimeout(progressAckTimer);
    if (plannerTimeoutTimer) clearTimeout(plannerTimeoutTimer);
  }
}

export function buildConciergeActionResult(input: {
  turnId: string;
  route: ConversationRoute | null;
  handler: ConversationRouteHandler | null;
  action?: ConciergeActionResult["action"] | null;
  success?: boolean;
  partial?: boolean;
  conversationStatus?: ConciergeActionResult["conversationStatus"];
  handoffRequested?: boolean;
  reservationCreated?: boolean;
  reservationCode?: string | null;
  serviceCaseCreated?: boolean;
  serviceCaseCode?: string | null;
  activeFlow?: string | null;
  activeFlowPaused?: boolean;
  errorCode?: string | null;
  safeFallbackAction?: ConciergeActionResult["safeFallbackAction"];
  verifiedFacts?: ConciergeActionResult["verifiedFacts"];
}): ConciergeActionResult {
  const handoffRequested = Boolean(input.handoffRequested || input.conversationStatus === "needs_human" || input.action === "handoff");
  const reservationCreated = Boolean(input.reservationCreated);
  const serviceCaseCreated = Boolean(input.serviceCaseCreated);
  const inferredAction: ConciergeActionResult["action"] =
    input.action ??
    (handoffRequested
      ? "handoff"
      : reservationCreated
        ? "create_reservation"
        : serviceCaseCreated
          ? "create_service_case"
          : input.route === "financial_issue" || input.route === "lost_found" || input.route === "large_group_event"
            ? "pause_flow"
            : "reply_only");

  return {
    turnId: input.turnId,
    ok: !input.errorCode,
    action: inferredAction,
    success: !input.errorCode,
    partial: input.partial,
    conversationStatus: input.conversationStatus,
    handoffRequested,
    reservationCreated,
    reservationCode: input.reservationCode ?? null,
    serviceCaseCreated,
    serviceCaseCode: input.serviceCaseCode ?? null,
    activeFlow: input.activeFlow ?? null,
    activeFlowPaused: input.activeFlowPaused ?? false,
    errorCode: input.errorCode ?? undefined,
    safeFallbackAction: input.safeFallbackAction,
    verifiedFacts: input.verifiedFacts ?? [],
  };
}
