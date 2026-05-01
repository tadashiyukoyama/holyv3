import type {
  AiConciergeAction,
  AiConciergeActionPermission,
  AiConciergeDecision,
  AiConciergeRuntimeMode,
} from "./types";

const CONFIRMATION_REQUIRED_ACTIONS = new Set<AiConciergeAction>([
  "reservation_create",
  "reservation_continue",
  "reservation_cancel",
  "handoff",
]);

export function getAiConciergeActionPermission(action?: AiConciergeAction | null): AiConciergeActionPermission {
  if (!action) return "allow";
  if (action === "handoff") return "handoff";
  if (CONFIRMATION_REQUIRED_ACTIONS.has(action)) return "confirm";
  return "allow";
}

export function isAiConciergeCriticalAction(action?: AiConciergeAction | null) {
  return getAiConciergeActionPermission(action) !== "allow";
}

export function requiresAiConciergeConfirmation(action?: AiConciergeAction | null) {
  return getAiConciergeActionPermission(action) !== "allow";
}

export function requiresAiConciergeHumanHandoff(action?: AiConciergeAction | null) {
  return getAiConciergeActionPermission(action) === "handoff";
}

export function canAiConciergeExecuteAction(input: {
  action?: AiConciergeAction | null;
  confirmationGiven?: boolean;
  policyApproved?: boolean;
  humanHandoffAccepted?: boolean;
}) {
  if (!isAiConciergeCriticalAction(input.action)) return true;
  return Boolean(input.confirmationGiven || input.policyApproved || input.humanHandoffAccepted);
}

export function buildAiConciergeDecision(input: {
  action?: AiConciergeAction | null;
  runtimeMode?: AiConciergeRuntimeMode;
  confirmationGiven?: boolean;
  policyApproved?: boolean;
  humanHandoffAccepted?: boolean;
}): AiConciergeDecision {
  const action = input.action ?? "reply";
  const permission = getAiConciergeActionPermission(action);
  return {
    action,
    permission,
    canProceed: canAiConciergeExecuteAction(input),
    requiresConfirmation: permission !== "allow",
    requiresHumanHandoff: permission === "handoff",
    runtimeMode: input.runtimeMode ?? "deterministic",
  };
}
