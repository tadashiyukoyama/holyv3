import type {
  AiToolPolicyCategory,
  AiToolPolicyDecision,
  AiToolPolicyDecisionInput,
  AiToolPolicyPermission,
  AiToolPolicyRule,
} from "./types";

const TOOL_POLICY_RULES: readonly AiToolPolicyRule[] = [
  {
    category: "informational",
    permission: "suggest",
    title: "Informational actions",
    description: "Questions, summaries and response-only actions stay as suggestions and never require writes.",
    examples: ["reply", "faq", "summary", "classify"],
    requiresConfirmation: false,
    requiresHumanHandoff: false,
    requiresTelegramApproval: false,
    suggestionOnly: true,
    isWriteAction: false,
  },
  {
    category: "reservation",
    permission: "confirm",
    title: "Reservation actions",
    description: "Reservation creation and continuation need explicit confirmation, approved policy or a human handoff.",
    examples: ["reservation_create", "reservation_continue", "reserve", "booking"],
    requiresConfirmation: true,
    requiresHumanHandoff: false,
    requiresTelegramApproval: false,
    suggestionOnly: false,
    isWriteAction: true,
  },
  {
    category: "cancellation",
    permission: "confirm",
    title: "Cancellation actions",
    description: "Reservation cancellation needs strong confirmation, approved policy or a human handoff.",
    examples: ["reservation_cancel", "cancel_reservation", "delete_reservation", "void_reservation"],
    requiresConfirmation: true,
    requiresHumanHandoff: false,
    requiresTelegramApproval: false,
    suggestionOnly: false,
    isWriteAction: true,
  },
  {
    category: "handoff",
    permission: "handoff",
    title: "Human handoff actions",
    description: "Escalations and human handoff routes stay routed through a human approval path.",
    examples: ["handoff", "human_handoff", "escalate", "escalation"],
    requiresConfirmation: false,
    requiresHumanHandoff: true,
    requiresTelegramApproval: false,
    suggestionOnly: false,
    isWriteAction: false,
  },
  {
    category: "administrative",
    permission: "approval",
    title: "Administrative actions",
    description: "Managerial and approval-sensitive actions need Telegram approval, policy approval or human handoff.",
    examples: ["manager_task", "manager_alert", "manager_document", "telegram_approval"],
    requiresConfirmation: true,
    requiresHumanHandoff: false,
    requiresTelegramApproval: true,
    suggestionOnly: false,
    isWriteAction: true,
  },
  {
    category: "unknown",
    permission: "block",
    title: "Unknown actions",
    description: "Unknown or unmapped actions stay blocked until the policy is updated or a human reviews them.",
    examples: ["anything_else", "unmapped_tool"],
    requiresConfirmation: false,
    requiresHumanHandoff: false,
    requiresTelegramApproval: false,
    suggestionOnly: false,
    isWriteAction: false,
  },
] as const;

export function normalizeAiToolPolicySubject(value?: string | null) {
  return value?.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") ?? "";
}

function resolveAiToolPolicySubject(input: Pick<AiToolPolicyDecisionInput, "action" | "tool" | "intent">) {
  return (
    normalizeAiToolPolicySubject(input.action) ||
    normalizeAiToolPolicySubject(input.tool) ||
    normalizeAiToolPolicySubject(input.intent)
  );
}

function includesAny(subject: string, terms: readonly string[]) {
  return terms.some(term => subject.includes(term));
}

export function classifyAiToolPolicyCategory(
  input: Pick<AiToolPolicyDecisionInput, "action" | "tool" | "intent"> = {}
): AiToolPolicyCategory {
  const subject = resolveAiToolPolicySubject(input);
  if (!subject) return "unknown";

  if (includesAny(subject, ["reservation_cancel", "cancel_reservation", "delete_reservation", "void_reservation", "cancel"])) {
    return "cancellation";
  }

  if (includesAny(subject, ["handoff", "human_handoff", "escalate", "escalation", "human"])) {
    return "handoff";
  }

  if (includesAny(subject, ["manager_task", "manager_alert", "manager_document", "telegram_approval", "approval", "administrative", "admin", "ops", "review"])) {
    return "administrative";
  }

  if (includesAny(subject, ["reservation_create", "reservation_continue", "reservation", "reserve", "booking", "book_table", "table_booking", "table_reservation"])) {
    return "reservation";
  }

  if (includesAny(subject, ["reply", "suggest_reply", "informational", "inform", "information", "faq", "summary", "classify", "answer", "respond"])) {
    return "informational";
  }

  return "unknown";
}

export function getAiToolPolicyPermission(category?: AiToolPolicyCategory | null): AiToolPolicyPermission {
  switch (category ?? "unknown") {
    case "informational":
      return "suggest";
    case "reservation":
    case "cancellation":
      return "confirm";
    case "handoff":
      return "handoff";
    case "administrative":
      return "approval";
    default:
      return "block";
  }
}

export function isAiToolPolicySuggestionOnly(category?: AiToolPolicyCategory | null) {
  return (category ?? "unknown") === "informational";
}

export function requiresAiToolPolicyConfirmation(category?: AiToolPolicyCategory | null) {
  const value = category ?? "unknown";
  return value === "reservation" || value === "cancellation" || value === "administrative";
}

export function requiresAiToolPolicyHumanHandoff(category?: AiToolPolicyCategory | null) {
  return (category ?? "unknown") === "handoff";
}

export function requiresAiToolPolicyTelegramApproval(category?: AiToolPolicyCategory | null) {
  return (category ?? "unknown") === "administrative";
}

export function canAiToolPolicyProceed(input: AiToolPolicyDecisionInput) {
  const category = classifyAiToolPolicyCategory(input);
  if (category === "informational") return true;
  if (category === "reservation") return Boolean(input.confirmationGiven || input.policyApproved || input.humanHandoffAccepted);
  if (category === "cancellation") return Boolean(input.strongConfirmationGiven || input.policyApproved || input.humanHandoffAccepted);
  if (category === "handoff") return Boolean(input.humanHandoffAccepted || input.policyApproved);
  if (category === "administrative") return Boolean(input.telegramApprovalGiven || input.policyApproved || input.humanHandoffAccepted);
  return false;
}

export function buildAiToolPolicyDecision(input: AiToolPolicyDecisionInput): AiToolPolicyDecision {
  const subject = resolveAiToolPolicySubject(input);
  const category = classifyAiToolPolicyCategory(input);
  const permission = getAiToolPolicyPermission(category);
  const suggestionOnly = isAiToolPolicySuggestionOnly(category);
  const requiresConfirmation = requiresAiToolPolicyConfirmation(category);
  const requiresHumanHandoff = requiresAiToolPolicyHumanHandoff(category);
  const requiresTelegramApproval = requiresAiToolPolicyTelegramApproval(category);
  const canProceed = canAiToolPolicyProceed(input);
  const isWriteAction = category === "reservation" || category === "cancellation" || category === "administrative";

  return {
    subject,
    category,
    permission,
    suggestionOnly,
    requiresConfirmation,
    requiresHumanHandoff,
    requiresTelegramApproval,
    canProceed,
    isWriteAction,
  };
}

export function listAiToolPolicyRules() {
  return TOOL_POLICY_RULES.map(rule => ({ ...rule, examples: [...rule.examples] }));
}
