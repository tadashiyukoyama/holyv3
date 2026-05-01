export type AiConciergeIntent =
  | "reservation"
  | "hours"
  | "location"
  | "menu"
  | "events"
  | "human_handoff"
  | "faq"
  | "other";

export type AiConciergeAction =
  | "reply"
  | "clarify"
  | "handoff"
  | "reservation_create"
  | "reservation_continue"
  | "reservation_cancel";

export type AiConciergeActionPermission = "allow" | "confirm" | "handoff";

export type AiConciergeRuntimeMode = "openai" | "deterministic";

export type AiConciergeGuardrailId =
  | "critical-action-confirmation"
  | "human-handoff-required"
  | "deterministic-fallback"
  | "no-secret-exposure";

export type AiConciergeGuardrail = {
  id: AiConciergeGuardrailId;
  title: string;
  description: string;
  mandatory: boolean;
};

export type AiConciergeDecision = {
  action: AiConciergeAction;
  permission: AiConciergeActionPermission;
  canProceed: boolean;
  requiresConfirmation: boolean;
  requiresHumanHandoff: boolean;
  runtimeMode: AiConciergeRuntimeMode;
};
