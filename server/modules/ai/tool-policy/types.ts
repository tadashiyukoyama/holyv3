export type AiToolPolicyCategory =
  | "informational"
  | "reservation"
  | "cancellation"
  | "handoff"
  | "administrative"
  | "unknown";

export type AiToolPolicyPermission = "suggest" | "confirm" | "handoff" | "approval" | "block";

export type AiToolPolicyRule = {
  category: AiToolPolicyCategory;
  permission: AiToolPolicyPermission;
  title: string;
  description: string;
  examples: readonly string[];
  requiresConfirmation: boolean;
  requiresHumanHandoff: boolean;
  requiresTelegramApproval: boolean;
  suggestionOnly: boolean;
  isWriteAction: boolean;
};

export type AiToolPolicyDecisionInput = {
  action?: string | null;
  tool?: string | null;
  intent?: string | null;
  confirmationGiven?: boolean;
  strongConfirmationGiven?: boolean;
  policyApproved?: boolean;
  humanHandoffAccepted?: boolean;
  telegramApprovalGiven?: boolean;
};

export type AiToolPolicyDecision = {
  subject: string;
  category: AiToolPolicyCategory;
  permission: AiToolPolicyPermission;
  suggestionOnly: boolean;
  requiresConfirmation: boolean;
  requiresHumanHandoff: boolean;
  requiresTelegramApproval: boolean;
  canProceed: boolean;
  isWriteAction: boolean;
};
