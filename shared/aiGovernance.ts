import { isSensitiveSettingKey } from "./settingsSecrets";

export const REDACTED_VALUE = "[redacted]" as const;

export type GovernanceStatus = "real" | "partial" | "mock" | "insecure";
export type GovernanceRisk = "read-only" | "suggestion" | "operational" | "critical";
export type GovernanceDecision = "real_now" | "approval" | "block" | "mock";

export type SupportToolId = "db_scan" | "run_checklist" | "fix_inconsistencies";

export type SupportToolGovernance = {
  id: SupportToolId;
  title: string;
  description: string;
  status: GovernanceStatus;
  risk: GovernanceRisk;
  decision: GovernanceDecision;
  permission: "support:read" | "support:execute";
  approvalRequired: boolean;
  audit: boolean;
};

export type TelegramActionKind =
  | "menu_upsert"
  | "menu_remove"
  | "notice_upsert"
  | "notice_remove"
  | "hours_upsert"
  | "hours_remove"
  | "event_upsert"
  | "event_remove"
  | "publish_draft"
  | "discard_draft"
  | "report"
  | "task"
  | "public_message";

export type TelegramActionGovernance = {
  kind: TelegramActionKind;
  status: GovernanceStatus;
  risk: GovernanceRisk;
  decision: GovernanceDecision;
  permission: "support:read" | "support:execute";
  approvalRequired: boolean;
  autoPublish: boolean;
  audit: boolean;
};

const SENSITIVE_FIELD_RE = /(?:api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|app[_-]?secret|webhook[_-]?secret|private[_-]?key|password|authorization|bearer|session|cookie|secret|token)/i;

const SECRET_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /-----BEGIN [^-]+-----[\s\S]*?-----END [^-]+-----/g, replacement: REDACTED_VALUE },
  { pattern: /\bBearer\s+[A-Za-z0-9._\-+/=]{8,}\b/gi, replacement: "Bearer [redacted]" },
  { pattern: /\b(sk-[A-Za-z0-9-]{10,}|ghp_[A-Za-z0-9]{10,}|xox[baprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z\-_]{10,}|EAAC[0-9A-Za-z]{10,})\b/g, replacement: REDACTED_VALUE },
  {
    pattern: /\b(access[_-]?token|refresh[_-]?token|client[_-]?secret|app[_-]?secret|webhook[_-]?secret|api[_-]?key|private[_-]?key|password|token|secret)\s*[:=]\s*([^\s,"']+)/gi,
    replacement: "$1=[redacted]",
  },
];

export const SUPPORT_TOOL_GOVERNANCE: SupportToolGovernance[] = [
  {
    id: "db_scan",
    title: "Varredura do banco",
    description: "Contagens e alertas rapidos (orfaos, status invalidos, etc.).",
    status: "real",
    risk: "read-only",
    decision: "real_now",
    permission: "support:read",
    approvalRequired: false,
    audit: true,
  },
  {
    id: "run_checklist",
    title: "Rodar checklist",
    description: "Checklist operacional (pre-abertura / fechamento).",
    status: "real",
    risk: "read-only",
    decision: "real_now",
    permission: "support:read",
    approvalRequired: false,
    audit: true,
  },
  {
    id: "fix_inconsistencies",
    title: "Corrigir inconsistencias",
    description: "Ajustes automáticos seguros (ex.: waitlist seated sem mesa).",
    status: "real",
    risk: "operational",
    decision: "approval",
    permission: "support:execute",
    approvalRequired: true,
    audit: true,
  },
];

export const TELEGRAM_ACTION_GOVERNANCE: Record<TelegramActionKind, TelegramActionGovernance> = {
  report: {
    kind: "report",
    status: "real",
    risk: "read-only",
    decision: "real_now",
    permission: "support:read",
    approvalRequired: false,
    autoPublish: false,
    audit: true,
  },
  task: {
    kind: "task",
    status: "real",
    risk: "operational",
    decision: "approval",
    permission: "support:execute",
    approvalRequired: false,
    autoPublish: false,
    audit: true,
  },
  publish_draft: {
    kind: "publish_draft",
    status: "real",
    risk: "operational",
    decision: "approval",
    permission: "support:execute",
    approvalRequired: false,
    autoPublish: false,
    audit: true,
  },
  discard_draft: {
    kind: "discard_draft",
    status: "real",
    risk: "critical",
    decision: "approval",
    permission: "support:execute",
    approvalRequired: true,
    autoPublish: false,
    audit: true,
  },
  public_message: {
    kind: "public_message",
    status: "real",
    risk: "critical",
    decision: "approval",
    permission: "support:execute",
    approvalRequired: true,
    autoPublish: false,
    audit: true,
  },
  menu_upsert: {
    kind: "menu_upsert",
    status: "real",
    risk: "operational",
    decision: "approval",
    permission: "support:execute",
    approvalRequired: false,
    autoPublish: true,
    audit: true,
  },
  menu_remove: {
    kind: "menu_remove",
    status: "real",
    risk: "critical",
    decision: "approval",
    permission: "support:execute",
    approvalRequired: true,
    autoPublish: true,
    audit: true,
  },
  notice_upsert: {
    kind: "notice_upsert",
    status: "real",
    risk: "operational",
    decision: "approval",
    permission: "support:execute",
    approvalRequired: false,
    autoPublish: true,
    audit: true,
  },
  notice_remove: {
    kind: "notice_remove",
    status: "real",
    risk: "critical",
    decision: "approval",
    permission: "support:execute",
    approvalRequired: true,
    autoPublish: true,
    audit: true,
  },
  hours_upsert: {
    kind: "hours_upsert",
    status: "real",
    risk: "operational",
    decision: "approval",
    permission: "support:execute",
    approvalRequired: false,
    autoPublish: true,
    audit: true,
  },
  hours_remove: {
    kind: "hours_remove",
    status: "real",
    risk: "critical",
    decision: "approval",
    permission: "support:execute",
    approvalRequired: true,
    autoPublish: true,
    audit: true,
  },
  event_upsert: {
    kind: "event_upsert",
    status: "real",
    risk: "operational",
    decision: "approval",
    permission: "support:execute",
    approvalRequired: false,
    autoPublish: true,
    audit: true,
  },
  event_remove: {
    kind: "event_remove",
    status: "real",
    risk: "critical",
    decision: "approval",
    permission: "support:execute",
    approvalRequired: true,
    autoPublish: true,
    audit: true,
  },
};

export function getSupportToolGovernance(id: SupportToolId) {
  return SUPPORT_TOOL_GOVERNANCE.find(tool => tool.id === id) ?? null;
}

export function listSupportTools() {
  return SUPPORT_TOOL_GOVERNANCE.map(tool => ({ ...tool }));
}

export function getTelegramActionGovernance(kind: TelegramActionKind) {
  return TELEGRAM_ACTION_GOVERNANCE[kind];
}

export function redactSensitiveText(input: string) {
  let next = input;
  for (const { pattern, replacement } of SECRET_PATTERNS) {
    next = next.replace(pattern, replacement);
  }
  return next;
}

function shouldRedactKey(key: string) {
  const normalized = key.trim();
  return Boolean(normalized) && (isSensitiveSettingKey(normalized) || SENSITIVE_FIELD_RE.test(normalized));
}

export function redactSensitiveValue<T>(value: T): T {
  if (typeof value === "string") {
    return redactSensitiveText(value) as T;
  }

  if (Array.isArray(value)) {
    return value.map(item => redactSensitiveValue(item)) as T;
  }

  if (value && typeof value === "object") {
    const next: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (shouldRedactKey(key)) {
        next[key] = REDACTED_VALUE;
        continue;
      }
      next[key] = redactSensitiveValue(item);
    }
    return next as T;
  }

  return value;
}
