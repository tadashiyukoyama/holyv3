import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, desc, eq, gte, like, lte, or } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "../db";
import {
  buildMenuItemPreviewCard,
  buildSiteContentSummary,
  clonePublishedSiteContent,
  discardDraftState,
  ensureDraftState,
  findHoursOverrideByDate,
  getPublishedBreweryCard,
  getPublishedHouseCategory,
  loadSiteContentState,
  publishDraftState,
  removeDraftBreweryCard,
  removeDraftHoursOverride,
  removeDraftMenuItem,
  removeDraftNotice,
  saveSiteContentState,
  upsertDraftBreweryCard,
  upsertDraftHoursOverride,
  upsertDraftMenuItem,
  upsertDraftNotice,
  upsertSiteHoursOverride,
  upsertSiteNotice,
} from "../content/siteContent";
import { buildMenuMediaAbsoluteUrl, saveMenuMediaFile } from "../content/menuMedia";
import type { PublishedSiteContent, SiteContentState, SiteHoursOverride } from "../../shared/siteContent";
import { listReservationRooms } from "../reservations/rooms";
import {
  getTelegramFile,
  type TelegramReplyMarkup,
  type TelegramRuntimeConfig,
  type TelegramWebhookMessage,
  sendTelegramMessage,
  sendTelegramPhoto,
} from "./telegram";
import { createTelegramTask, createTelegramAlertSafe, sendPublicOutboundMessage } from "./service";
import { createTelegramTrace, type TelegramTrace } from "./telegramTrace";
import { buildCurrentDateTimeLine, buildSharedPlannerContractGuidance } from "./chatContract";
import {
  getTelegramActionGovernance,
  redactSensitiveText,
  redactSensitiveValue,
} from "@shared/aiGovernance";

export type TelegramExecutiveAttachment = {
  kind: "photo" | "document" | "voice" | "audio" | "none";
  fileId?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  publicUrl?: string | null;
  caption?: string | null;
};

export type TelegramExecutiveReplyMessage =
  | {
      kind: "text";
      text: string;
      parseMode?: "HTML" | "Markdown" | "MarkdownV2" | null;
      replyToMessageId?: number | null;
      disableNotification?: boolean;
      replyMarkup?: TelegramReplyMarkup | null;
    }
  | {
      kind: "photo";
      photo: string;
      caption?: string | null;
      parseMode?: "HTML" | "Markdown" | "MarkdownV2" | null;
      replyToMessageId?: number | null;
      disableNotification?: boolean;
      replyMarkup?: TelegramReplyMarkup | null;
    };

export type TelegramExecutiveResult = {
  handled: boolean;
  actions: string[];
  replyMessages: TelegramExecutiveReplyMessage[];
  summary: string | null;
  memorySummary: string | null;
  contentChanged: boolean;
  published: boolean;
  traceId: string;
  planSource: "openai" | "fallback" | "rule";
  fallbackReason: string | null;
};

type TelegramAssistantAction =
  | {
      kind: "menu_upsert";
      data: Record<string, unknown>;
    }
  | {
      kind: "menu_remove";
      data: Record<string, unknown>;
    }
  | {
      kind: "notice_upsert";
      data: Record<string, unknown>;
    }
  | {
      kind: "notice_remove";
      data: Record<string, unknown>;
    }
  | {
      kind: "hours_upsert";
      data: Record<string, unknown>;
    }
  | {
      kind: "hours_remove";
      data: Record<string, unknown>;
    }
  | {
      kind: "event_upsert";
      data: Record<string, unknown>;
    }
  | {
      kind: "event_remove";
      data: Record<string, unknown>;
    }
  | {
      kind: "publish_draft";
      data: Record<string, unknown>;
    }
  | {
      kind: "discard_draft";
      data: Record<string, unknown>;
    }
  | {
      kind: "report";
      data: Record<string, unknown>;
    }
  | {
      kind: "task";
      data: Record<string, unknown>;
    }
  | {
      kind: "public_message";
      data: Record<string, unknown>;
    };

type TelegramExecutivePlan = {
  reply: string;
  replyFormat: "plain" | "html";
  needsClarification: boolean;
  clarificationQuestion: string | null;
  publishRequested: boolean;
  discardRequested: boolean;
  previewRequested: boolean;
  memorySummary: string;
  actions: TelegramAssistantAction[];
};

const TelegramAssistantPlanSchema = z.object({
  reply: z.string().min(1).nullable(),
  replyFormat: z.enum(["plain", "html"]),
  needsClarification: z.boolean(),
  clarificationQuestion: z.string().nullable(),
  publishRequested: z.boolean(),
  discardRequested: z.boolean(),
  previewRequested: z.boolean(),
  memorySummary: z.string().min(1).nullable(),
  actions: z.array(
    z.object({
      kind: z.enum([
        "menu_upsert",
        "menu_remove",
        "notice_upsert",
        "notice_remove",
        "hours_upsert",
        "hours_remove",
        "event_upsert",
        "event_remove",
        "publish_draft",
        "discard_draft",
        "report",
        "task",
        "public_message",
      ]),
      data: z.record(z.string(), z.unknown()),
    })
  ),
});

export function buildTelegramFallbackReply(messageText: string) {
  const normalized = normalizeTelegramText(messageText);
  if (normalized.includes("relatorio") || normalized.includes("resumo")) {
    return "Perfeito. Vou gerar o relatório agora.";
  }
  if (normalized.includes("publica")) {
    return "Perfeito. Vou preparar a publicação do rascunho.";
  }
  if (normalized.includes("descarta") || normalized.includes("desfaz")) {
    return "Perfeito. Vou descartar o rascunho.";
  }
  return "Entendi. Vou processar sua solicitação.";
}

function buildFallbackTelegramPlan(messageText: string): TelegramExecutivePlan {
  const normalized = normalizeTelegramText(messageText);
  const actions: TelegramAssistantAction[] = [];
  if (normalized.includes("publica")) actions.push({ kind: "publish_draft", data: {} });
  if (normalized.includes("descarta") || normalized.includes("desfaz")) actions.push({ kind: "discard_draft", data: {} });
  if (normalized.includes("relatorio")) actions.push({ kind: "report", data: { type: "daily" } });
  return {
    reply: buildTelegramFallbackReply(messageText),
    replyFormat: "plain",
    needsClarification: false,
    clarificationQuestion: null,
    publishRequested: normalized.includes("publica"),
    discardRequested: normalized.includes("descarta") || normalized.includes("desfaz"),
    previewRequested: true,
    memorySummary: redactSensitiveText(messageText).slice(0, 220),
    actions,
  };
}

type TelegramPlanResolution = {
  plan: TelegramExecutivePlan;
  source: "openai" | "fallback" | "rule";
  fallbackReason: string | null;
};

type TelegramPendingState = {
  version: 1;
  status: "active";
  reason: "clarification" | "confirmation" | "approval";
  draftId?: string | null;
  approvalTaskId?: string | null;
  createdAt: string;
  updatedAt: string;
  sourceMessage: string;
  sourceReply: string;
  memorySummary: string | null;
  plan: TelegramExecutivePlan;
  attachment: TelegramExecutiveAttachment | null;
  guidedContext?: TelegramGuidedContext | null;
};

type TelegramClearedState = {
  version: 1;
  status: "cleared";
  updatedAt: string;
  reason: string;
};

type TelegramOperatorMode = "full" | "direct";

type TelegramTaskDraftState = {
  version: 1;
  draftId: string;
  taskType: string;
  title: string;
  summary: string;
  status: "active" | "completed" | "cancelled";
  payload?: Record<string, unknown> | null;
  resultSummary?: string | null;
  createdAt: string;
  updatedAt: string;
};

type TelegramClearedTaskDraftState = {
  version: 1;
  draftId: string;
  taskType: string;
  status: "completed" | "cancelled";
  title: string;
  summary: string;
  resultSummary?: string | null;
  updatedAt: string;
};

type TelegramNavigationView =
  | "main"
  | "menu_root"
  | "menu_add_section"
  | "menu_add_capture"
  | "menu_edit_section"
  | "menu_edit_item"
  | "menu_edit_capture"
  | "menu_remove_section"
  | "menu_remove_item"
  | "events_root"
  | "event_add_capture"
  | "event_edit_select"
  | "event_edit_capture"
  | "event_remove_select"
  | "reservations_period"
  | "reservations_unit";

type TelegramWorkflowKind =
  | "menu_add"
  | "menu_edit"
  | "menu_remove"
  | "event_add"
  | "event_edit"
  | "event_remove"
  | "reservation_report"
  | "approval"
  | "idle";

type TelegramWorkflowStep =
  | "root"
  | "select_section"
  | "select_item"
  | "capture_payload"
  | "select_period"
  | "select_unit"
  | "confirm"
  | "approve"
  | "done";

type TelegramWorkflowState = {
  workflow: TelegramWorkflowKind;
  step: TelegramWorkflowStep;
};

type TelegramNavigationState = {
  version: 1;
  status: "active";
  view: TelegramNavigationView;
  workflow: TelegramWorkflowState;
  createdAt: string;
  updatedAt: string;
  data?: Record<string, unknown> | null;
};

type TelegramGuidedContext =
  | {
      kind: "menu_add";
      categoryId: string;
      categoryLabel: string;
    }
  | {
      kind: "menu_edit";
      categoryId: string;
      categoryLabel: string;
      itemName: string;
    }
  | {
      kind: "event_add";
    }
  | {
      kind: "event_edit";
      eventId: string;
      eventTitle: string;
    }
  | {
      kind: "event_remove";
      eventId: string;
      eventTitle: string;
    };

function buildTelegramDeterministicMenuRemovePlan(input: {
  categoryId: string;
  categoryLabel: string;
  itemId: string | null;
  itemName: string;
}): TelegramExecutivePlan {
  return {
    reply: "Perfeito. Separei a remocao e vou seguir assim que voce confirmar.",
    replyFormat: "plain",
    needsClarification: false,
    clarificationQuestion: null,
    publishRequested: false,
    discardRequested: false,
    previewRequested: false,
    memorySummary: `Fluxo guiado do Telegram: remocao de item ${input.itemName} na sessao ${input.categoryLabel}.`,
    actions: [{
      kind: "menu_remove",
      data: {
        menu: "house",
        categoryId: input.categoryId,
        categoryLabel: input.categoryLabel,
        itemId: input.itemId,
        itemName: input.itemName,
        matchBy: input.itemId || input.itemName,
      },
    }],
  };
}

function buildTelegramDeterministicEventRemovePlan(input: {
  eventId: string | null;
  eventTitle: string;
}): TelegramExecutivePlan {
  return {
    reply: "Perfeito. Separei a remocao do evento e vou seguir assim que voce confirmar.",
    replyFormat: "plain",
    needsClarification: false,
    clarificationQuestion: null,
    publishRequested: false,
    discardRequested: false,
    previewRequested: false,
    memorySummary: `Fluxo guiado do Telegram: remocao do evento ${input.eventTitle}.`,
    actions: [{
      kind: "event_remove",
      data: {
        id: input.eventId,
        title: input.eventTitle,
      },
    }],
  };
}

type TelegramClearedNavigationState = {
  version: 1;
  status: "cleared";
  updatedAt: string;
  reason: string;
};

type TelegramMemoryRow = {
  role?: string | null;
  content?: string | null;
  createdAt?: Date | string | null;
};

type TelegramMemoryTurn = {
  at: string | null;
  message: string | null;
  reply: string | null;
};

const TELEGRAM_MENU_MAIN = "📋 Menu principal";
const TELEGRAM_MENU_BACK = "⬅️ Voltar";
const TELEGRAM_MENU_CARDAPIO = "🍽️ Cardápio";
const TELEGRAM_MENU_EVENTOS = "📅 Eventos";
const TELEGRAM_MENU_RESERVAS = "📖 Reservas";
const TELEGRAM_MENU_RELATORIOS = "📊 Relatórios";
const TELEGRAM_MENU_CAIXA = "📥 Caixa executiva";
const TELEGRAM_MENU_ATALHOS = "⚡ Atalhos";
const TELEGRAM_MENU_ADD_ITEM = "➕ Adicionar item";
const TELEGRAM_MENU_EDIT_ITEM = "✏️ Editar item";
const TELEGRAM_MENU_REMOVE_ITEM = "🗑️ Remover item";
const TELEGRAM_MENU_ADD_EVENT = "➕ Adicionar evento";
const TELEGRAM_MENU_EDIT_EVENT = "✏️ Editar evento";
const TELEGRAM_MENU_REMOVE_EVENT = "🗑️ Remover evento";
const TELEGRAM_MENU_RESERVAS_DIA = "📅 Dia";
const TELEGRAM_MENU_RESERVAS_SEMANA = "🗓️ Semana";
const TELEGRAM_MENU_RESERVAS_MES = "📆 Mês";
const TELEGRAM_MENU_ALERTAS = "🔔 Alertas";
const TELEGRAM_MENU_UNDO = "↩️ Desfazer última";
const TELEGRAM_MENU_OPERATOR = "🧭 Modo operador";
const TELEGRAM_MENU_APPROVE = "✅ Aprovar";
const TELEGRAM_MENU_REJECT = "❌ Rejeitar";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}

function asMaybeString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function parseTelegramMemoryTurn(raw: string | null | undefined): TelegramMemoryTurn | null {
  if (!raw || !raw.trim()) return null;

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const message = asMaybeString(parsed.message);
    const reply = asMaybeString(parsed.reply);
    const at = asMaybeString(parsed.at);

    if (!message && !reply) return null;

    return {
      at,
      message: message ? redactSensitiveText(message) : null,
      reply: reply ? redactSensitiveText(reply) : null,
    };
  } catch {
    return null;
  }
}

function asBoolean(value: unknown, fallback = false) {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "sim", "on", "ativo", "ativa"].includes(normalized)) return true;
    if (["false", "0", "no", "nao", "não", "off", "desativado", "inativo"].includes(normalized)) return false;
  }
  return fallback;
}

function getTelegramChatMemoryKey(chatId: string) {
  return `telegram:${chatId}:turn`;
}

function getTelegramLongMemoryKey(chatId: string) {
  return `telegram:${chatId}:summary`;
}

function getTelegramPendingStateKey(chatId: string) {
  return `telegram:${chatId}:pending`;
}

function getTelegramNavigationStateKey(chatId: string) {
  return `telegram:${chatId}:nav`;
}

function getTelegramOperatorModeKey(chatId: string) {
  return `telegram:${chatId}:operator_mode`;
}

function getTelegramTaskDraftKey(chatId: string) {
  return `telegram:${chatId}:taskdraft`;
}

function getTelegramContentAuditAction(chatId: string) {
  return `telegram_content_execution:${chatId}`;
}

function normalizeTelegramText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\uFFFD/g, "")
    .toLowerCase()
    .trim();
}

function foldTelegramText(value: string) {
  return normalizeTelegramText(value).replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function collapseTelegramText(value: string) {
  return normalizeTelegramText(value).replace(/[^a-z0-9]+/g, "");
}

function computeLevenshteinDistance(left: string, right: string) {
  if (left === right) return 0;
  if (!left.length) return right.length;
  if (!right.length) return left.length;

  const rows = Array.from({ length: left.length + 1 }, () => new Array<number>(right.length + 1).fill(0));
  for (let i = 0; i <= left.length; i += 1) rows[i][0] = i;
  for (let j = 0; j <= right.length; j += 1) rows[0][j] = j;

  for (let i = 1; i <= left.length; i += 1) {
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + cost,
      );
    }
  }

  return rows[left.length][right.length];
}

export function telegramLabelsMatch(input: string, target: string) {
  const left = collapseTelegramText(input);
  const right = collapseTelegramText(target);
  if (!left || !right) return false;
  if (left === right) return true;
  if (left.includes(right) || right.includes(left)) return true;
  return computeLevenshteinDistance(left, right) <= 1;
}

function previewTelegramText(value: string, limit = 140) {
  return value.replace(/\s+/g, " ").trim().slice(0, limit);
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildReplyKeyboard(rows: string[][]): TelegramReplyMarkup {
  return {
    keyboard: rows.map(row => row.map(text => ({ text }))),
    resize_keyboard: true,
    one_time_keyboard: false,
  };
}

function buildTelegramConfirmationReplyMarkup(): TelegramReplyMarkup {
  return {
    keyboard: [[{ text: "Sim" }, { text: "Cancelar" }], [{ text: TELEGRAM_MENU_MAIN }]],
    resize_keyboard: true,
    one_time_keyboard: false,
  };
}

function buildTelegramApprovalReplyMarkup(): TelegramReplyMarkup {
  return {
    keyboard: [[{ text: TELEGRAM_MENU_APPROVE }, { text: TELEGRAM_MENU_REJECT }], [{ text: TELEGRAM_MENU_MAIN }]],
    resize_keyboard: true,
    one_time_keyboard: false,
  };
}

export function resolveTelegramNavigationWorkflow(view: TelegramNavigationView): TelegramWorkflowState {
  switch (view) {
    case "menu_root":
      return { workflow: "menu_add", step: "root" };
    case "menu_add_section":
      return { workflow: "menu_add", step: "select_section" };
    case "menu_add_capture":
      return { workflow: "menu_add", step: "capture_payload" };
    case "menu_edit_section":
      return { workflow: "menu_edit", step: "select_section" };
    case "menu_edit_item":
      return { workflow: "menu_edit", step: "select_item" };
    case "menu_edit_capture":
      return { workflow: "menu_edit", step: "capture_payload" };
    case "menu_remove_section":
      return { workflow: "menu_remove", step: "select_section" };
    case "menu_remove_item":
      return { workflow: "menu_remove", step: "select_item" };
    case "events_root":
      return { workflow: "event_add", step: "root" };
    case "event_add_capture":
      return { workflow: "event_add", step: "capture_payload" };
    case "event_edit_select":
      return { workflow: "event_edit", step: "select_item" };
    case "event_edit_capture":
      return { workflow: "event_edit", step: "capture_payload" };
    case "event_remove_select":
      return { workflow: "event_remove", step: "select_item" };
    case "reservations_period":
      return { workflow: "reservation_report", step: "select_period" };
    case "reservations_unit":
      return { workflow: "reservation_report", step: "select_unit" };
    default:
      return { workflow: "idle", step: "root" };
  }
}

function buildTelegramNavigationState(view: TelegramNavigationView, createdAt?: string, data?: Record<string, unknown> | null): TelegramNavigationState {
  const now = new Date().toISOString();
  return {
    version: 1,
    status: "active",
    view,
    workflow: resolveTelegramNavigationWorkflow(view),
    createdAt: createdAt || now,
    updatedAt: now,
    data: data ?? null,
  };
}

export function matchesTelegramMenuCommand(
  text: string,
  command:
    | "main"
    | "cardapio"
    | "eventos"
    | "reservas"
    | "relatorios"
    | "caixa"
    | "atalhos"
    | "alertas"
    | "undo"
    | "operator"
    | "approve"
    | "reject"
    | "back"
    | "add_item"
    | "edit_item"
    | "remove_item"
    | "add_event"
    | "edit_event"
    | "remove_event"
    | "day"
    | "week"
    | "month"
) {
  const folded = foldTelegramText(text);
  const variants: Record<typeof command, string[]> = {
    main: ["menu principal"],
    cardapio: ["cardapio", "cardpio", "card pio"],
    eventos: ["eventos"],
    reservas: ["reservas"],
    relatorios: ["relatorios", "relatorio", "relatórios", "relatório"],
    caixa: ["caixa executiva", "caixa", "pendencias", "pendências"],
    atalhos: ["atalhos", "atalho"],
    alertas: ["alertas", "alerta"],
    undo: ["desfazer ultima", "desfazer ultima alteracao", "desfazer", "voltar alteracao"],
    operator: ["modo operador", "modo direto", "modo completo"],
    approve: ["aprovar", "aprovar agora"],
    reject: ["rejeitar", "rejeitar agora", "cancelar aprovacao", "cancelar aprovação"],
    back: ["voltar"],
    add_item: ["adicionar item"],
    edit_item: ["editar item"],
    remove_item: ["remover item", "apagar item"],
    add_event: ["adicionar evento"],
    edit_event: ["editar evento"],
    remove_event: ["remover evento", "apagar evento"],
    day: ["dia"],
    week: ["semana"],
    month: ["mes", "mês", "ms"],
  };
  return variants[command].some(variant => telegramLabelsMatch(folded, variant));
}

export function buildTelegramMainMenuKeyboard() {
  return buildReplyKeyboard([
    [TELEGRAM_MENU_CARDAPIO, TELEGRAM_MENU_EVENTOS],
    [TELEGRAM_MENU_RESERVAS, TELEGRAM_MENU_RELATORIOS],
    [TELEGRAM_MENU_CAIXA, TELEGRAM_MENU_ATALHOS],
  ]);
}

function buildTelegramMainMenuReply() {
  return {
    kind: "text" as const,
    text:
      "📍 Menu principal da Holy Water\n\nEscolha uma função abaixo ou continue falando comigo normalmente.",
    replyMarkup: buildTelegramMainMenuKeyboard(),
  };
}

function buildTelegramExecutiveShortcutsKeyboard() {
  return buildReplyKeyboard([
    [TELEGRAM_MENU_CAIXA, TELEGRAM_MENU_ALERTAS],
    [TELEGRAM_MENU_UNDO, TELEGRAM_MENU_OPERATOR],
    [TELEGRAM_MENU_MAIN],
  ]);
}

function buildTelegramExecutiveShortcutsReply(operatorMode: TelegramOperatorMode) {
  const modeLabel = operatorMode === "direct" ? "Direto" : "Completo";
  return {
    kind: "text" as const,
    text:
      `⚡ Atalhos executivos\n\nModo atual: ${modeLabel}\n\nUse os atalhos abaixo para consultar pendencias, revisar alertas, desfazer a ultima alteracao segura ou alternar o estilo operacional.`,
    replyMarkup: buildTelegramExecutiveShortcutsKeyboard(),
  };
}

function getWorkingPublishedContent(state: SiteContentState): PublishedSiteContent {
  return state.draft ?? state.published;
}

function buildTelegramMenuSectionKeyboard(state: SiteContentState) {
  const categories = getWorkingPublishedContent(state).menus.houseCategories;
  const labels = categories.map(category => category.label);
  const rows: string[][] = [];
  for (let index = 0; index < labels.length; index += 2) {
    rows.push(labels.slice(index, index + 2));
  }
  rows.push([TELEGRAM_MENU_BACK, TELEGRAM_MENU_MAIN]);
  return buildReplyKeyboard(rows);
}

function buildTelegramItemKeyboard(itemNames: string[]) {
  const rows: string[][] = [];
  for (let index = 0; index < itemNames.length; index += 2) {
    rows.push(itemNames.slice(index, index + 2));
  }
  rows.push([TELEGRAM_MENU_BACK, TELEGRAM_MENU_MAIN]);
  return buildReplyKeyboard(rows);
}

function findCategoryByLabel(state: SiteContentState, label: string) {
  return getWorkingPublishedContent(state).menus.houseCategories.find(category => telegramLabelsMatch(label, category.label)) ?? null;
}

function findItemByName(state: SiteContentState, categoryId: string, itemName: string) {
  const category = getWorkingPublishedContent(state).menus.houseCategories.find(entry => entry.id === categoryId) ?? null;
  if (!category) return null;
  return category.items.find(item => telegramLabelsMatch(itemName, item.name)) ?? null;
}

function buildTelegramGuidedContextFromNavigationState(navigationState: TelegramNavigationState | null): TelegramGuidedContext | null {
  if (!navigationState || navigationState.status !== "active") return null;

  if (navigationState.view === "menu_add_capture") {
    const categoryId = asMaybeString(navigationState.data?.categoryId);
    const categoryLabel = asMaybeString(navigationState.data?.categoryLabel);
    if (!categoryId || !categoryLabel) return null;
    return {
      kind: "menu_add",
      categoryId,
      categoryLabel,
    };
  }

  if (navigationState.view === "menu_edit_capture") {
    const categoryId = asMaybeString(navigationState.data?.categoryId);
    const categoryLabel = asMaybeString(navigationState.data?.categoryLabel);
    const itemName = asMaybeString(navigationState.data?.itemName);
    if (!categoryId || !categoryLabel || !itemName) return null;
    return {
      kind: "menu_edit",
      categoryId,
      categoryLabel,
      itemName,
    };
  }

  if (navigationState.view === "event_add_capture") {
    return {
      kind: "event_add",
    };
  }

  if (navigationState.view === "event_edit_capture") {
    const eventId = asMaybeString(navigationState.data?.eventId);
    const eventTitle = asMaybeString(navigationState.data?.eventTitle);
    if (!eventId || !eventTitle) return null;
    return {
      kind: "event_edit",
      eventId,
      eventTitle,
    };
  }

  return null;
}

export function buildTelegramGuidedContextRewrite(guidedContext: TelegramGuidedContext, text: string) {
  const suffix = text.trim();
  if (guidedContext.kind === "menu_add") {
    return `Adicionar item na sessao ${guidedContext.categoryLabel} (${guidedContext.categoryId}). ${suffix}`.trim();
  }

  if (guidedContext.kind === "event_add") {
    return `Adicionar evento. ${suffix}`.trim();
  }

  if (guidedContext.kind === "event_edit") {
    return `Editar o evento ${guidedContext.eventTitle} (id ${guidedContext.eventId}). ${suffix}`.trim();
  }

  if (guidedContext.kind === "event_remove") {
    return `Remover o evento ${guidedContext.eventTitle} (id ${guidedContext.eventId}). ${suffix}`.trim();
  }

  return `Editar o item ${guidedContext.itemName} da sessao ${guidedContext.categoryLabel} (${guidedContext.categoryId}). ${suffix}`.trim();
}

function buildTelegramCardapioRootReply() {
  return {
    kind: "text" as const,
    text:
      "🍽️ Cardápio\n\nEscolha o que você quer fazer no cardápio. Se preferir, também pode me pedir isso em linguagem natural.",
    replyMarkup: buildReplyKeyboard([
      [TELEGRAM_MENU_ADD_ITEM, TELEGRAM_MENU_EDIT_ITEM],
      [TELEGRAM_MENU_REMOVE_ITEM, TELEGRAM_MENU_MAIN],
    ]),
  };
}

function buildTelegramEventosRootReply() {
  return {
    kind: "text" as const,
    text:
      "📅 Eventos\n\nEscolha a ação que você quer executar nos eventos cadastrados.",
    replyMarkup: buildReplyKeyboard([
      [TELEGRAM_MENU_ADD_EVENT, TELEGRAM_MENU_EDIT_EVENT],
      [TELEGRAM_MENU_REMOVE_EVENT, TELEGRAM_MENU_MAIN],
    ]),
  };
}

function buildTelegramReservasRootReply() {
  return {
    kind: "text" as const,
    text:
      "📖 Reservas\n\nEscolha o período que você quer consultar por unidade.",
    replyMarkup: buildReplyKeyboard([
      [TELEGRAM_MENU_RESERVAS_DIA, TELEGRAM_MENU_RESERVAS_SEMANA],
      [TELEGRAM_MENU_RESERVAS_MES, TELEGRAM_MENU_MAIN],
    ]),
  };
}

async function buildTelegramExecutiveInboxReport(chatId: string) {
  const [alerts, tasks, drafts, navigationState, pendingState] = await Promise.all([
    db.select().from(schema.messagingAlerts).where(eq(schema.messagingAlerts.status, "open")).orderBy(desc(schema.messagingAlerts.createdAt)).limit(6),
    db.select().from(schema.managerTasks).where(eq(schema.managerTasks.status, "open")).orderBy(desc(schema.managerTasks.createdAt)).limit(6),
    loadTelegramTaskDrafts(chatId),
    loadTelegramNavigationState(chatId),
    loadTelegramPendingState(chatId),
  ]);

  const activeDrafts = drafts.filter((entry): entry is TelegramTaskDraftState => entry.status === "active").slice(0, 5);
  const approvalTasks = tasks.filter(task => task.taskType === "approval");
  const openTasks = tasks.filter(task => task.taskType !== "approval");
  const activeWorkflow =
    pendingState?.status === "active"
      ? `Pendencia ${pendingState.reason}`
      : navigationState?.status === "active"
        ? `${navigationState.workflow.workflow} / ${navigationState.workflow.step}`
        : null;
  const lines = [
    "<b>📥 Caixa executiva</b>",
    "",
    "<b>Fluxo ativo</b>",
    activeWorkflow ? `• ${escapeHtml(activeWorkflow)}` : "• Nenhum fluxo ativo no momento",
    "",
    "<b>Rascunhos ativos</b>",
    activeDrafts.length
      ? activeDrafts.map(draft => `• ${escapeHtml(draft.title)}`).join("\n")
      : "• Nenhum rascunho operacional ativo",
    "",
    "<b>Aprovações abertas</b>",
    approvalTasks.length
      ? approvalTasks.map(task => `• ${escapeHtml(task.title)}`).join("\n")
      : "• Nenhuma aprovação aberta",
    "",
    "<b>Tarefas abertas</b>",
    openTasks.length
      ? openTasks.map(task => `• ${escapeHtml(task.title)}${task.priority ? ` | ${escapeHtml(task.priority)}` : ""}`).join("\n")
      : "• Nenhuma tarefa aberta",
    "",
    "<b>Alertas abertos</b>",
    alerts.length
      ? alerts.map(alert => `• ${escapeHtml(alert.title)}${alert.severity ? ` | ${escapeHtml(alert.severity)}` : ""}`).join("\n")
      : "• Nenhum alerta aberto",
  ];

  return lines.join("\n");
}

async function buildTelegramAlertsInboxReport() {
  const alerts = await db
    .select()
    .from(schema.messagingAlerts)
    .where(eq(schema.messagingAlerts.status, "open"))
    .orderBy(desc(schema.messagingAlerts.createdAt))
    .limit(8);

  const lines = [
    "<b>🔔 Alertas operacionais</b>",
    "",
    alerts.length
      ? alerts.map(alert => `• ${escapeHtml(alert.title)}\n  ${escapeHtml(alert.message)}${alert.severity ? `\n  Severidade: ${escapeHtml(alert.severity)}` : ""}`).join("\n\n")
      : "• Nenhum alerta aberto no momento",
  ];

  return lines.join("\n");
}

function addDays(dateIso: string, amount: number) {
  const base = new Date(`${dateIso}T12:00:00-03:00`);
  base.setDate(base.getDate() + amount);
  return base.toISOString().slice(0, 10);
}

function endOfMonth(dateIso: string) {
  const base = new Date(`${dateIso}T12:00:00-03:00`);
  return new Date(base.getFullYear(), base.getMonth() + 1, 0).toISOString().slice(0, 10);
}

async function buildTelegramReservationRangeReport(input: {
  roomId: string;
  unitLabel: string;
  fromDate: string;
  toDate: string;
  title: string;
}) {
  const rows = await db
    .select()
    .from(schema.reservations)
    .where(and(
      eq(schema.reservations.roomId, input.roomId),
      gte(schema.reservations.reservationDate, input.fromDate),
      lte(schema.reservations.reservationDate, input.toDate),
    ))
    .orderBy(schema.reservations.reservationDate, schema.reservations.reservationTime);

  const lines = [
    `<b>${escapeHtml(input.title)}</b>`,
    `Unidade: ${escapeHtml(input.unitLabel)}`,
    `Período: ${escapeHtml(input.fromDate)} até ${escapeHtml(input.toDate)}`,
    `Total de reservas: ${rows.length}`,
    "",
    rows.length
      ? rows
          .slice(0, 20)
          .map(row => `• ${escapeHtml(row.reservationDate)} | ${escapeHtml(row.reservationTime.slice(0, 5))} | ${escapeHtml(row.customerName)} | ${row.partySize}p | ${escapeHtml(row.status)}`)
          .join("\n")
      : "• Nenhuma reserva encontrada nesse período.",
  ];

  return lines.join("\n");
}

function formatTelegramReportTitle(title: string) {
  return `<b>${escapeHtml(title)}</b>`;
}

function hasOpenAiKey() {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

async function loadTelegramMemory(chatId: string) {
  const shortRows = await db
    .select()
    .from(schema.memoryShort)
    .where(eq(schema.memoryShort.key, getTelegramChatMemoryKey(chatId)))
    .orderBy(desc(schema.memoryShort.createdAt))
    .limit(14);
  const longRows = await db
    .select()
    .from(schema.memoryLong)
    .where(eq(schema.memoryLong.key, getTelegramLongMemoryKey(chatId)))
    .orderBy(desc(schema.memoryLong.createdAt))
    .limit(5);

  const recent = shortRows
    .slice()
    .reverse()
    .map(row => parseTelegramMemoryTurn(row.value))
    .filter((row): row is TelegramMemoryTurn => Boolean(row));

  return {
    recent,
    summary: longRows[0]?.value?.trim() ? redactSensitiveText(longRows[0]?.value.trim()) : null,
  };
}

export function buildTelegramRecentContextSummary(recent: TelegramMemoryTurn[], limit = 7) {
  const lines = recent
    .slice(-limit)
    .map(turn => {
      const message = turn.message ? previewTelegramText(turn.message, 120) : "";
      const reply = turn.reply ? previewTelegramText(turn.reply, 120) : "";

      if (!message && !reply) return null;

      const atLabel = turn.at ? ` (${turn.at.slice(11, 16)})` : "";
      return `- Usuario${atLabel}: ${message || "(sem texto)"} | Assistente: ${reply || "(sem resposta)"}`;
    })
    .filter((line): line is string => Boolean(line));

  return lines.length ? lines.join("\n") : null;
}

async function saveTelegramMemory(chatId: string, memorySummary: string, currentMessage: string, reply: string) {
  const now = new Date().toISOString();
  const sanitizedMessage = redactSensitiveText(currentMessage);
  const sanitizedReply = redactSensitiveText(reply);
  const sanitizedSummary = redactSensitiveText(memorySummary);
  await db.insert(schema.memoryShort).values({
    key: getTelegramChatMemoryKey(chatId),
    value: JSON.stringify({
      at: now,
      message: sanitizedMessage,
      reply: sanitizedReply,
    }),
  });
  await db.insert(schema.memoryLong).values({
    key: getTelegramLongMemoryKey(chatId),
    value: sanitizedSummary,
  });
}

async function loadTelegramOperatorMode(chatId: string): Promise<TelegramOperatorMode> {
  const rows = await db
    .select()
    .from(schema.memoryLong)
    .where(eq(schema.memoryLong.key, getTelegramOperatorModeKey(chatId)))
    .orderBy(desc(schema.memoryLong.createdAt))
    .limit(5);

  for (const row of rows) {
    const value = asString(row.value, "");
    if (value === "direct" || value === "full") return value;
  }

  return "full";
}

async function saveTelegramOperatorMode(chatId: string, mode: TelegramOperatorMode) {
  await db.insert(schema.memoryLong).values({
    key: getTelegramOperatorModeKey(chatId),
    value: mode,
  });
}

function buildTelegramTaskDraftTitle(plan: TelegramExecutivePlan) {
  const firstAction = plan.actions[0];
  if (!firstAction) {
    return plan.memorySummary.trim().slice(0, 120) || "Solicitacao executiva";
  }

  const described = describeTelegramPlanAction(firstAction);
  return described ? described.slice(0, 160) : plan.memorySummary.trim().slice(0, 120) || "Solicitacao executiva";
}

function resolveTelegramTaskDraftType(plan: TelegramExecutivePlan) {
  const firstAction = plan.actions[0];
  if (!firstAction) return "general";
  return firstAction.kind;
}

function parseTelegramTaskDraftState(raw: string | null | undefined): TelegramTaskDraftState | TelegramClearedTaskDraftState | null {
  if (!raw || !raw.trim()) return null;

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const draftId = asMaybeString(parsed.draftId);
    const taskType = asMaybeString(parsed.taskType);
    const status = asString(parsed.status, "");
    const title = asString(parsed.title, "");
    const summary = asString(parsed.summary, "");
    if (!draftId || !taskType || !status || !title || !summary) return null;

    if (status === "active") {
      return {
        version: 1,
        draftId,
        taskType,
        title: redactSensitiveText(title),
        summary: redactSensitiveText(summary),
        status: "active",
        payload: isRecord(parsed.payload) ? redactSensitiveValue(parsed.payload) : null,
        resultSummary: asMaybeString(parsed.resultSummary) ? redactSensitiveText(asMaybeString(parsed.resultSummary) || "") : null,
        createdAt: asMaybeString(parsed.createdAt) || new Date().toISOString(),
        updatedAt: asMaybeString(parsed.updatedAt) || new Date().toISOString(),
      };
    }

    if (status === "completed" || status === "cancelled") {
      return {
        version: 1,
        draftId,
        taskType,
        title: redactSensitiveText(title),
        summary: redactSensitiveText(summary),
        status,
        resultSummary: asMaybeString(parsed.resultSummary) ? redactSensitiveText(asMaybeString(parsed.resultSummary) || "") : null,
        updatedAt: asMaybeString(parsed.updatedAt) || new Date().toISOString(),
      };
    }

    return null;
  } catch {
    return null;
  }
}

async function loadTelegramTaskDrafts(chatId: string) {
  const rows = await db
    .select()
    .from(schema.memoryLong)
    .where(eq(schema.memoryLong.key, getTelegramTaskDraftKey(chatId)))
    .orderBy(desc(schema.memoryLong.createdAt))
    .limit(40);

  const deduped = new Map<string, TelegramTaskDraftState | TelegramClearedTaskDraftState>();
  for (const row of rows) {
    const parsed = parseTelegramTaskDraftState(row.value ?? null);
    if (!parsed || deduped.has(parsed.draftId)) continue;
    deduped.set(parsed.draftId, parsed);
  }

  return Array.from(deduped.values());
}

async function saveTelegramTaskDraft(chatId: string, draft: TelegramTaskDraftState | TelegramClearedTaskDraftState) {
  await db.insert(schema.memoryLong).values({
    key: getTelegramTaskDraftKey(chatId),
    value: JSON.stringify(redactSensitiveValue(draft)),
  });
}

async function upsertTelegramTaskDraft(input: {
  chatId: string;
  draftId?: string | null;
  plan: TelegramExecutivePlan;
  summary?: string | null;
  payload?: Record<string, unknown> | null;
}) {
  const draftId = input.draftId?.trim() || randomUUID();
  const now = new Date().toISOString();
  const draft: TelegramTaskDraftState = {
    version: 1,
    draftId,
    taskType: resolveTelegramTaskDraftType(input.plan),
    title: buildTelegramTaskDraftTitle(input.plan),
    summary: redactSensitiveText(input.summary?.trim() || input.plan.memorySummary.trim()),
    status: "active",
    payload: redactSensitiveValue(input.payload ?? null),
    resultSummary: null,
    createdAt: now,
    updatedAt: now,
  };
  await saveTelegramTaskDraft(input.chatId, draft);
  return draft;
}

async function finalizeTelegramTaskDraft(input: {
  chatId: string;
  draftId?: string | null;
  plan: TelegramExecutivePlan;
  status: "completed" | "cancelled";
  resultSummary?: string | null;
}) {
  if (!input.draftId?.trim()) return;
  const entry: TelegramClearedTaskDraftState = {
    version: 1,
    draftId: input.draftId,
    taskType: resolveTelegramTaskDraftType(input.plan),
    title: buildTelegramTaskDraftTitle(input.plan),
    summary: redactSensitiveText(input.plan.memorySummary.trim()),
    status: input.status,
    resultSummary: input.resultSummary?.trim() ? redactSensitiveText(input.resultSummary.trim()) : null,
    updatedAt: new Date().toISOString(),
  };
  await saveTelegramTaskDraft(input.chatId, entry);
}

function cloneSiteContentStateSnapshot(state: SiteContentState): SiteContentState {
  return {
    published: clonePublishedSiteContent(state.published),
    draft: state.draft ? clonePublishedSiteContent(state.draft) : null,
    hasDraft: state.hasDraft,
  };
}

async function saveTelegramContentAudit(input: {
  chatId: string;
  senderName: string;
  actions: string[];
  beforeState: SiteContentState;
  afterState: SiteContentState;
  published: boolean;
}) {
  await db.insert(schema.supportAudit).values({
    actor: "telegram",
    action: getTelegramContentAuditAction(input.chatId),
    payload: redactSensitiveValue({
      chatId: input.chatId,
      senderName: input.senderName,
      actions: input.actions,
      published: input.published,
      beforeState: cloneSiteContentStateSnapshot(input.beforeState),
      afterState: cloneSiteContentStateSnapshot(input.afterState),
      createdAt: new Date().toISOString(),
    }),
  });
}

async function loadLatestTelegramContentAudit(chatId: string) {
  const rows = await db
    .select()
    .from(schema.supportAudit)
    .where(eq(schema.supportAudit.action, getTelegramContentAuditAction(chatId)))
    .orderBy(desc(schema.supportAudit.createdAt))
    .limit(10);

  for (const row of rows) {
    if (!isRecord(row.payload)) continue;
    const beforeState = row.payload.beforeState;
    const afterState = row.payload.afterState;
    if (!isRecord(beforeState) || !isRecord(afterState)) continue;
    return row;
  }

  return null;
}

async function createTelegramApprovalTask(input: {
  chatId: string;
  senderName: string;
  senderUsername?: string | null;
  plan: TelegramExecutivePlan;
  attachment: TelegramExecutiveAttachment | null;
  operatorMode: TelegramOperatorMode;
}) {
  const task = await createTelegramTask({
    taskType: "approval",
    title: redactSensitiveText(`Aprovacao: ${buildTelegramTaskDraftTitle(input.plan)}`),
    description: redactSensitiveText(buildTelegramExecutionSummary(input.plan, [], input.operatorMode) || input.plan.reply),
    priority: "high",
    contact: {
      contactType: "telegram",
      name: input.senderName,
      role: "gerente",
      notes: redactSensitiveText(input.plan.memorySummary),
      metadata: {
        source: "telegram",
        chatId: input.chatId,
        senderUsername: input.senderUsername ?? null,
      },
    },
    payload: redactSensitiveValue({
      source: "telegram",
      sourceType: "telegram-executive-approval",
      chatId: input.chatId,
      senderName: input.senderName,
      senderUsername: input.senderUsername ?? null,
      plan: input.plan,
      attachment: input.attachment,
    }),
  });

  return task?.id ?? null;
}

async function updateTelegramApprovalTaskStatus(taskId: string | null | undefined, status: string, resultSummary?: string | null) {
  if (!taskId?.trim()) return;
  const rows = await db.select().from(schema.managerTasks).where(eq(schema.managerTasks.id, taskId.trim())).limit(1);
  const currentPayload = isRecord(rows[0]?.payload) ? rows[0]?.payload as Record<string, unknown> : null;
  await db
    .update(schema.managerTasks)
    .set({
      status,
      payload: redactSensitiveValue({
        ...(currentPayload ?? {}),
        status,
        resultSummary: resultSummary?.trim() ? redactSensitiveText(resultSummary.trim()) : null,
        updatedAt: new Date().toISOString(),
      }),
      updatedAt: new Date(),
    })
    .where(eq(schema.managerTasks.id, taskId.trim()));
}

function parseTelegramPendingState(raw: string | null | undefined): TelegramPendingState | TelegramClearedState | null {
  if (!raw || !raw.trim()) return null;

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const status = asString(parsed.status, "");

    if (status === "cleared") {
      return {
        version: 1,
        status: "cleared",
        updatedAt: asMaybeString(parsed.updatedAt) || new Date().toISOString(),
        reason: asMaybeString(parsed.reason) || "cleared",
      };
    }

    if (status !== "active") return null;

    const planCandidate = parsed.plan;
    let plan: TelegramExecutivePlan | null = null;
    if (isRecord(planCandidate)) {
      const parsedPlan = TelegramAssistantPlanSchema.safeParse(planCandidate);
      if (parsedPlan.success) {
        plan = redactSensitiveValue(parsedPlan.data) as TelegramExecutivePlan;
      }
    }
    if (!plan) return null;

    const attachmentCandidate = parsed.attachment;
    const attachment =
      isRecord(attachmentCandidate) && asString(attachmentCandidate.kind, "")
        ? {
            kind: asString(attachmentCandidate.kind, "none") as TelegramExecutiveAttachment["kind"],
            fileId: asMaybeString(attachmentCandidate.fileId) || null,
            fileName: asMaybeString(attachmentCandidate.fileName) || null,
            mimeType: asMaybeString(attachmentCandidate.mimeType) || null,
            publicUrl: asMaybeString(attachmentCandidate.publicUrl) || null,
            caption: asMaybeString(attachmentCandidate.caption) || null,
          }
        : null;

    const guidedContextCandidate = parsed.guidedContext;
    let guidedContext: TelegramGuidedContext | null = null;
    if (isRecord(guidedContextCandidate)) {
      const kind = asString(guidedContextCandidate.kind, "");
      const categoryId = asMaybeString(guidedContextCandidate.categoryId) || null;
      const categoryLabel = asMaybeString(guidedContextCandidate.categoryLabel) || null;
      const itemName = asMaybeString(guidedContextCandidate.itemName) || null;
      const eventId = asMaybeString(guidedContextCandidate.eventId) || null;
      const eventTitle = asMaybeString(guidedContextCandidate.eventTitle) || null;
      if (kind === "menu_add" && categoryId && categoryLabel) {
        guidedContext = {
          kind,
          categoryId,
          categoryLabel,
        };
      }
      if (kind === "menu_edit" && categoryId && categoryLabel && itemName) {
        guidedContext = {
          kind,
          categoryId,
          categoryLabel,
          itemName,
        };
      }
      if (kind === "event_add") {
        guidedContext = {
          kind,
        };
      }
      if (kind === "event_edit" && eventId && eventTitle) {
        guidedContext = {
          kind,
          eventId,
          eventTitle,
        };
      }
      if (kind === "event_remove" && eventId && eventTitle) {
        guidedContext = {
          kind,
          eventId,
          eventTitle,
        };
      }
    }

    return {
      version: 1,
      status: "active",
      reason: asString(parsed.reason, "clarification") as TelegramPendingState["reason"],
      draftId: asMaybeString(parsed.draftId),
      approvalTaskId: asMaybeString(parsed.approvalTaskId),
      createdAt: asMaybeString(parsed.createdAt) || new Date().toISOString(),
      updatedAt: asMaybeString(parsed.updatedAt) || new Date().toISOString(),
      sourceMessage: redactSensitiveText(asMaybeString(parsed.sourceMessage) || ""),
      sourceReply: redactSensitiveText(asMaybeString(parsed.sourceReply) || ""),
      memorySummary: asMaybeString(parsed.memorySummary) ? redactSensitiveText(asMaybeString(parsed.memorySummary) || "") : null,
      plan,
      attachment,
      guidedContext,
    };
  } catch {
    return null;
  }
}

function parseTelegramNavigationState(raw: string | null | undefined): TelegramNavigationState | TelegramClearedNavigationState | null {
  if (!raw || !raw.trim()) return null;

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const status = asString(parsed.status, "");
    if (status === "cleared") {
      return {
        version: 1,
        status: "cleared",
        updatedAt: asMaybeString(parsed.updatedAt) || new Date().toISOString(),
        reason: asMaybeString(parsed.reason) || "cleared",
      };
    }

    if (status !== "active") return null;
    const view = asString(parsed.view, "") as TelegramNavigationView;
    if (!view) return null;
    const workflowCandidate = isRecord(parsed.workflow) ? parsed.workflow : null;
    const workflow =
      workflowCandidate && asMaybeString(workflowCandidate.workflow) && asMaybeString(workflowCandidate.step)
        ? {
            workflow: asString(workflowCandidate.workflow, "idle") as TelegramWorkflowKind,
            step: asString(workflowCandidate.step, "root") as TelegramWorkflowStep,
          }
        : resolveTelegramNavigationWorkflow(view);

    return {
      version: 1,
      status: "active",
      view,
      workflow,
      createdAt: asMaybeString(parsed.createdAt) || new Date().toISOString(),
      updatedAt: asMaybeString(parsed.updatedAt) || new Date().toISOString(),
      data: isRecord(parsed.data) ? parsed.data : null,
    };
  } catch {
    return null;
  }
}

async function loadTelegramPendingState(chatId: string) {
  const rows = await db
    .select()
    .from(schema.memoryLong)
    .where(eq(schema.memoryLong.key, getTelegramPendingStateKey(chatId)))
    .orderBy(desc(schema.memoryLong.createdAt))
    .limit(10);

  const pending = rows
    .map(row => parseTelegramPendingState(row.value ?? null))
    .filter((state): state is TelegramPendingState | TelegramClearedState => Boolean(state))
    .sort((left, right) => {
      const leftAt = Date.parse(left.status === "active" ? left.updatedAt || left.createdAt : left.updatedAt);
      const rightAt = Date.parse(right.status === "active" ? right.updatedAt || right.createdAt : right.updatedAt);
      return rightAt - leftAt;
    })[0] ?? null;
  if (!pending || pending.status !== "active") return null;

  const createdAt = Date.parse(pending.createdAt);
  if (Number.isFinite(createdAt) && Date.now() - createdAt > 24 * 60 * 60 * 1000) {
    return null;
  }

  return pending;
}

async function saveTelegramPendingState(chatId: string, pending: TelegramPendingState) {
  await db.insert(schema.memoryLong).values({
    key: getTelegramPendingStateKey(chatId),
    value: JSON.stringify(redactSensitiveValue(pending)),
  });
}

async function clearTelegramPendingState(chatId: string, reason: string) {
  const cleared: TelegramClearedState = {
    version: 1,
    status: "cleared",
    updatedAt: new Date().toISOString(),
    reason,
  };

  await db.insert(schema.memoryLong).values({
    key: getTelegramPendingStateKey(chatId),
    value: JSON.stringify(cleared),
  });
}

async function clearTelegramInteractionState(chatId: string, reason: string) {
  await clearTelegramPendingState(chatId, reason);
  await clearTelegramNavigationState(chatId, reason);
}

async function loadTelegramNavigationState(chatId: string) {
  const rows = await db
    .select()
    .from(schema.memoryLong)
    .where(eq(schema.memoryLong.key, getTelegramNavigationStateKey(chatId)))
    .orderBy(desc(schema.memoryLong.createdAt))
    .limit(10);

  const state = rows
    .map(row => parseTelegramNavigationState(row.value ?? null))
    .filter((entry): entry is TelegramNavigationState | TelegramClearedNavigationState => Boolean(entry))
    .sort((left, right) => {
      const leftAt = Date.parse(left.status === "active" ? left.updatedAt || left.createdAt : left.updatedAt);
      const rightAt = Date.parse(right.status === "active" ? right.updatedAt || right.createdAt : right.updatedAt);
      return rightAt - leftAt;
    })[0] ?? null;
  if (!state || state.status !== "active") return null;

  const createdAt = Date.parse(state.createdAt);
  if (Number.isFinite(createdAt) && Date.now() - createdAt > 24 * 60 * 60 * 1000) {
    return null;
  }

  return state;
}

async function saveTelegramNavigationState(chatId: string, state: TelegramNavigationState) {
  await db.insert(schema.memoryLong).values({
    key: getTelegramNavigationStateKey(chatId),
    value: JSON.stringify(state),
  });
}

async function clearTelegramNavigationState(chatId: string, reason: string) {
  const cleared: TelegramClearedNavigationState = {
    version: 1,
    status: "cleared",
    updatedAt: new Date().toISOString(),
    reason,
  };

  await db.insert(schema.memoryLong).values({
    key: getTelegramNavigationStateKey(chatId),
    value: JSON.stringify(cleared),
  });
}

async function transcribeTelegramAudio(input: {
  botToken: string;
  fileId: string;
  prompt?: string | null;
}) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;

  const file = await getTelegramFile(input.botToken, input.fileId);
  if (!file.ok || !file.result?.buffer) return null;

  const blob = new Blob([new Uint8Array(file.result.buffer)], {
    type: file.result.mimeType || "audio/mpeg",
  });
  const formData = new FormData();
  formData.append("file", blob, file.result.fileName || "audio.m4a");
  formData.append("model", "whisper-1");
  formData.append("response_format", "json");
  if (input.prompt?.trim()) formData.append("prompt", input.prompt.trim());

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!response.ok) return null;
  const data = (await response.json().catch(() => null)) as { text?: string } | null;
  return data?.text?.trim() || null;
}

function buildContentSummary(state: SiteContentState) {
  const published = buildSiteContentSummary(state.published);
  const draft = state.draft ? buildSiteContentSummary(state.draft) : null;
  return {
    published,
    draft,
    hasDraft: state.hasDraft,
  };
}

function buildTelegramAssistantSystemPrompt(input: {
  senderName: string;
  hasAttachment: boolean;
  isConfirmationReply: boolean;
  pendingAttachmentPublicUrl: string | null;
  contentSummary: ReturnType<typeof buildContentSummary>;
  recentContextSummary: string | null;
  memorySummary: string | null;
  pendingStateSummary: string | null;
  currentDateTime: string;
}) {
  return [
    "Voce e o assistente executivo do chef da Holy Water.",
    "Responda sempre em portugues do Brasil, com tom humano, executivo e objetivo.",
    "Responda exclusivamente com um objeto JSON valido, sem markdown, sem bloco de codigo e sem texto extra.",
    buildSharedPlannerContractGuidance(),
    "O JSON deve conter exatamente estas chaves no nivel raiz: reply, replyFormat, needsClarification, clarificationQuestion, publishRequested, discardRequested, previewRequested, memorySummary, actions.",
    "Nunca omita essas chaves. Use null em clarificationQuestion quando nao houver pergunta de retorno e use um array vazio em actions quando nao houver acoes.",
    "Nunca repita a mensagem do usuario como resposta. Se precisar confirmar algo, faca uma pergunta objetiva sem ecoar o texto recebido.",
    "Voce pode administrar o cardapio publicado, criar rascunhos, publicar ou descartar rascunhos, ajustar horarios especiais, criar/remover avisos e criar/editar/remover eventos.",
    "Voce tambem pode enviar mensagens via WhatsApp ou Instagram para clientes, fornecedores e vendedores, desde que tenha os dados do destinatario e o texto da mensagem.",
    "Se houver um estado pendente, use-o como contexto da conversa anterior e deixe a IA decidir se a resposta atual continua, confirma, nega ou altera a acao, sem rotas rigidas.",
    "Antes de executar qualquer acao mutavel, confirme com o usuario em linguagem natural.",
    "Sempre que a resposta envolver criar, editar, publicar, remover ou enviar mensagens, primeiro faça uma pergunta de confirmacao objetiva do tipo 'Voce confirma a execucao de ... ?'.",
    "Voce deve trabalhar primeiro em rascunho. So publique quando o usuario pedir explicitamente publicar, confirmar a publicacao, ou quando a propria mensagem disser claramente para publicar.",
    "Perguntas sobre agenda, reservas, compromissos, resumo do dia, abertura do dia ou o que esta marcado normalmente pedem resposta operacional; deixe a IA escolher entre relatorio, consulta ou proxima acao.",
    "Se faltar informacao essencial, faca uma unica pergunta clara.",
    "Use o contexto curto recente para continuar a mesma conversa. Nao reinicie o assunto nem repita a mesma pergunta se a ultima troca ja trouxe a resposta ou a pendencia anterior.",
    "Se a mensagem for uma confirmacao curta como sim ou nao, retome o estado pendente correto antes de perguntar qualquer coisa nova. Nao reabra a mesma clarificacao se o dado ja estiver no contexto ou no anexo pendente.",
    "Se houver anexo pendente, trate esse anexo como a prova da ultima etapa e nao volte a pedir a foto, o documento ou a imagem novamente.",
    "Nunca invente itens, imagens, horarios ou eventos. Se nao souber, peça confirmacao.",
    buildCurrentDateTimeLine(input.currentDateTime),
    "Use essa referencia para interpretar hoje, amanha, depois de amanha, datas sem ano e qualquer evento futuro.",
    "Se o usuario citar apenas dia e mes em um evento, use a referencia atual de Sao Paulo para escolher o ano correto e nunca volte para um ano passado sem o usuario pedir explicitamente.",
    "Para itens de cardapio, foto, nome, descricao e sessao/categoria sao obrigatorios antes de criar ou editar o rascunho.",
    "A foto anexada serve apenas como imagem do item; nao tente extrair nome, descricao ou categoria a partir dela.",
    input.isConfirmationReply
      ? "A mensagem atual parece ser uma confirmacao curta. Se nao houver estado pendente, use o contexto curto recente e a memoria longa para identificar a ultima acao em aberto ou a ultima solicitacao discutida. Nao responda com uma negativa generica se o contexto permitir identificar a acao."
      : null,
    input.pendingAttachmentPublicUrl
      ? `Foto pendente ja recebida: ${input.pendingAttachmentPublicUrl}. Nao volte a pedir a foto se esse anexo estiver disponivel.`
      : "Nao ha foto pendente ja recebida no momento.",
    "Se a mensagem atual ja trouxer foto, trate essa imagem como recebida e pergunte apenas pelos dados faltantes; nao volte a pedir a foto na mesma etapa.",
    "Se faltar foto, nome, descricao ou sessao/categoria, faca uma unica pergunta objetiva antes de criar o rascunho.",
    "A pre-visualizacao do item deve seguir o padrao visual do cardapio existente e ficar dentro da sessao/categoria correta.",
    "Nunca publique um item de cardapio sem foto.",
    input.hasAttachment
      ? "Ha anexo disponivel. Se ele for uma foto, trate como imagem do item ou documento solicitado."
      : null,
    `Nome do contato: ${input.senderName}`,
    `Resumo publicado atual: ${input.contentSummary.published}`,
    input.contentSummary.draft ? `Resumo do rascunho atual: ${input.contentSummary.draft}` : "Nao ha rascunho ativo.",
    input.recentContextSummary ? `Contexto curto recente: ${input.recentContextSummary}` : "Sem contexto curto recente no momento.",
    input.memorySummary ? `Memoria longa relevante: ${input.memorySummary}` : "Sem memoria longa adicional no momento.",
    input.pendingStateSummary ? `Estado pendente: ${input.pendingStateSummary}` : "Sem estado pendente no momento.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

function getSaoPauloDateString(base = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(base);
}

function addDaysToIsoDate(date: string, days: number) {
  const parts = date.split("-").map(part => Number(part));
  if (parts.length !== 3 || parts.some(part => !Number.isFinite(part))) return date;

  const shifted = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

export function isTelegramConfirmationReply(messageText: string) {
  const normalized = foldTelegramText(messageText);
  if (!normalized) return false;

  if (["sim", "s", "ok", "claro", "pode", "pode sim", "manda", "segue", "faça", "faca", "faz", "vamos", "confirmo", "confirmado"].includes(normalized)) {
    return true;
  }

  return /\b(sim|ok|claro|pode|manda|segue|confirmo|confirmado|vamos|faca|faça|faz)\b/.test(normalized) && normalized.length <= 32;
}

export function isTelegramDeclineReply(messageText: string) {
  const normalized = foldTelegramText(messageText);
  if (!normalized) return false;

  if (["nao", "não", "n", "cancelar", "cancela", "cancelado", "depois", "deixa", "nao precisa", "não precisa", "sem", "volta"].includes(normalized)) {
    return true;
  }

  return /\b(nao|não|cancelar|cancela|cancelado|depois|deixa|precisa nao|precisa não)\b/.test(normalized);
}

export function isTelegramReportRequest(messageText: string) {
  const normalized = foldTelegramText(messageText);
  if (!normalized) return false;

  if (!/\b(agenda|reservas?|compromissos?|relatorio|resumo|abertura)\b/.test(normalized)) {
    return false;
  }

  if (/\b(criar|agendar|marcar|adicionar|cadastrar|novo|nova|editar|alterar)\b/.test(normalized) && !/\b(reserva|reservas|agenda|compromissos|relatorio|resumo)\b/.test(normalized)) {
    return false;
  }

  return true;
}

export function buildTelegramReportPlan(messageText: string, memorySummary: string | null, baseDate = new Date()): TelegramExecutivePlan | null {
  if (!isTelegramReportRequest(messageText)) return null;

  const normalized = foldTelegramText(messageText);
  const today = getSaoPauloDateString(baseDate);
  const reportDate = normalized.includes("depois de amanha")
    ? addDaysToIsoDate(today, 2)
    : normalized.includes("amanha")
      ? addDaysToIsoDate(today, 1)
      : today;
  const reportType = normalized.includes("reserv") ? "daily" : "agenda";
  const subject = normalized.includes("reserv") ? "as reservas" : "a agenda";

  return {
    reply:
      reportDate === today
        ? "Perfeito. Vou gerar a agenda de hoje."
        : `Perfeito. Vou gerar ${subject} de ${formatShortDate(reportDate)}.`,
    replyFormat: "plain",
    needsClarification: false,
    clarificationQuestion: null,
    publishRequested: false,
    discardRequested: false,
    previewRequested: true,
    memorySummary: memorySummary?.trim() || redactSensitiveText(messageText).slice(0, 220),
    actions: [
      {
        kind: "report",
        data: {
          type: reportType,
          date: reportDate,
        },
      },
    ],
  };
}

export function buildTelegramMenuClarificationQuestion(input: {
  plan: TelegramExecutivePlan;
  attachmentPublicUrl: string | null;
}) {
  for (const action of input.plan.actions) {
    if (action.kind !== "menu_upsert") continue;

    const menu = asString(action.data.menu, "house");
    const itemName = asString(action.data.itemName || action.data.title || action.data.name, "");
    const description = asString(action.data.description, "");
    const categoryLabel = asMaybeString(action.data.categoryLabel) || asMaybeString(action.data.categoryId);
    const imageUrl = asMaybeString(action.data.imageUrl) || input.attachmentPublicUrl;
    const missing: string[] = [];

    if (!imageUrl) missing.push("foto");
    if (!itemName) missing.push("nome");
    if (!description) missing.push("descrição");
    if (menu === "house" && !categoryLabel) missing.push("sessão");

    if (!missing.length) return null;

    const itemLabel = itemName ? ` do prato "${itemName}"` : " desse prato";
    const sessionLabel = menu === "house" && categoryLabel ? ` na sessão "${categoryLabel}"` : menu === "house" ? " na sessão correta" : "";

    if (missing.length === 1 && missing[0] === "foto") {
      return `Me envie a foto${itemLabel}${sessionLabel} para eu montar a prévia no card certo.`;
    }

    const missingLabel = missing
      .map(field => {
        if (field === "foto") return "a foto";
        if (field === "nome") return "o nome";
        if (field === "descrição") return "a descrição";
        return "a sessão";
      })
      .join(", ");

    return `Para continuar${itemLabel}${sessionLabel}, ainda preciso de ${missingLabel}. Pode me mandar tudo junto?`;
  }

  return null;
}

export function buildTelegramEventClarificationQuestion(input: {
  plan: TelegramExecutivePlan;
}) {
  for (const action of input.plan.actions) {
    if (action.kind === "event_upsert") {
      const title = asString(action.data.title, "");
      const eventDate = asString(action.data.eventDate || action.data.date, "");
      const houseLabel = asMaybeString(action.data.houseLabel) || asMaybeString(action.data.houseKey);
      const missing: string[] = [];

      if (!title) missing.push("título");
      if (!eventDate) missing.push("data");

      if (!missing.length) return null;

      const eventLabel = title ? ` do evento "${title}"` : " desse evento";
      const houseSuffix = houseLabel ? ` na casa "${houseLabel}"` : "";
      const missingLabel = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(", ")} e ${missing[missing.length - 1]}`;
      return `Para continuar com${eventLabel}${houseSuffix}, ainda preciso de ${missingLabel}. Pode me mandar tudo junto?`;
    }

    if (action.kind === "event_remove") {
      const id = asMaybeString(action.data.id);
      const title = asMaybeString(action.data.title);
      if (id || title) return null;
      return "Para remover um evento, me envie o título ou o id exato do evento.";
    }
  }

  return null;
}

function buildTelegramActionClarificationQuestion(input: {
  plan: TelegramExecutivePlan;
  attachmentPublicUrl: string | null;
}) {
  for (const action of input.plan.actions) {
    if (action.kind === "menu_upsert") {
      const question = buildTelegramMenuClarificationQuestion({ plan: { ...input.plan, actions: [action] }, attachmentPublicUrl: input.attachmentPublicUrl });
      if (question) return question;
    }

    if (action.kind === "menu_remove") {
      const menu = asString(action.data.menu, "house");
      const target = asMaybeString(action.data.matchBy) || asMaybeString(action.data.title) || asMaybeString(action.data.itemName);
      if (target) continue;
      return menu === "brewery"
        ? "Para remover um rótulo, me envie o nome ou o id exato do rótulo."
        : "Para remover um item do cardápio, me envie o nome ou o id exato do item.";
    }

    if (action.kind === "notice_upsert") {
      const title = asString(action.data.title, "");
      const message = asString(action.data.message, "");
      const missing: string[] = [];
      if (!title) missing.push("título");
      if (!message) missing.push("mensagem");
      if (missing.length) {
        return `Para continuar com o aviso, ainda preciso de ${missing.join(" e ")}. Pode me mandar tudo junto?`;
      }
    }

    if (action.kind === "notice_remove") {
      const id = asMaybeString(action.data.id) || asMaybeString(action.data.noticeId) || asMaybeString(action.data.matchBy);
      if (!id) {
        return "Para remover um aviso, me envie o título ou o id exato do aviso.";
      }
    }

    if (action.kind === "event_upsert") {
      const question = buildTelegramEventClarificationQuestion({ plan: { ...input.plan, actions: [action] } });
      if (question) return question;
    }

    if (action.kind === "event_remove") {
      const question = buildTelegramEventClarificationQuestion({ plan: { ...input.plan, actions: [action] } });
      if (question) return question;
    }

    if (action.kind === "public_message") {
      const channelCode = asString(action.data.channelCode || action.data.channel || "", "");
      const content = asString(action.data.content || action.data.message, "");
      const missing: string[] = [];
      if (!["whatsapp", "instagram", "site_chat"].includes(channelCode)) missing.push("canal");
      if (!content) missing.push("mensagem");
      if (missing.length) {
        return `Para enviar essa mensagem, ainda preciso de ${missing.join(" e ")}. Pode me mandar tudo junto?`;
      }
    }
  }

  return buildTelegramEventClarificationQuestion({ plan: input.plan });
}

function describeTelegramPlanAction(action: TelegramAssistantAction) {
  const data = isRecord(action.data) ? action.data : {};

  if (action.kind === "menu_upsert") {
    const menu = asString(data.menu, "house");
    const itemName = asString(data.itemName || data.title || data.name, "item");
    const categoryLabel = asMaybeString(data.categoryLabel) || asMaybeString(data.categoryId);
    if (menu === "brewery") {
      return `adicionar o rótulo "${itemName}" na cervejaria`;
    }
    const sessionLabel = categoryLabel ? ` na sessão "${categoryLabel}"` : "";
    return `adicionar o prato "${itemName}"${sessionLabel}`;
  }

  if (action.kind === "menu_remove") {
    const menu = asString(data.menu, "house");
    const target = asString(data.matchBy || data.title || data.itemName || "item", "item");
    return menu === "brewery" ? `remover o rótulo "${target}"` : `remover o item "${target}" do cardápio`;
  }

  if (action.kind === "notice_upsert") {
    return `criar ou atualizar o aviso "${asString(data.title, "aviso")}"`;
  }

  if (action.kind === "notice_remove") {
    return `remover o aviso "${asString(data.id || data.noticeId || data.matchBy, "aviso")}"`;
  }

  if (action.kind === "hours_upsert") {
    const date = asString(data.date, "data especial");
    const openTime = asMaybeString(data.openTime);
    const closeTime = asMaybeString(data.closeTime);
    if (asBoolean(data.closed, false)) {
      return `marcar como fechado em ${date}`;
    }
    return `ajustar o horário especial de ${date}${openTime && closeTime ? ` para ${openTime} até ${closeTime}` : ""}`;
  }

  if (action.kind === "hours_remove") {
    return `remover o horário especial de "${asString(data.id || data.overrideId || data.date, "data especial")}"`;
  }

  if (action.kind === "event_upsert") {
    return `criar ou atualizar o evento "${asString(data.title, "evento")}"`;
  }

  if (action.kind === "event_remove") {
    return `remover o evento "${asString(data.id || data.title, "evento")}"`;
  }

  if (action.kind === "publish_draft") {
    return "publicar o rascunho atual";
  }

  if (action.kind === "discard_draft") {
    return "descartar o rascunho atual";
  }

  if (action.kind === "task") {
    return `criar a tarefa "${asString(data.title, "tarefa")}"`;
  }

  if (action.kind === "public_message") {
    const channelCode = asString(data.channelCode || data.channel || "whatsapp", "whatsapp");
    const channelLabel = channelCode === "instagram" ? "Instagram" : channelCode === "site_chat" ? "site chat" : "WhatsApp";
    const displayName = asString(data.displayName || data.name, "contato");
    return `enviar a mensagem via ${channelLabel} para ${displayName}`;
  }

  return null;
}

export function buildTelegramConfirmationQuestion(plan: TelegramExecutivePlan, operatorMode: TelegramOperatorMode = "full") {
  const actionable = plan.actions.filter(action => action.kind !== "report");
  if (!actionable.length) return null;

  const summary = actionable
    .map(describeTelegramPlanAction)
    .filter((value): value is string => Boolean(value))
    .slice(0, 3);

  if (operatorMode === "direct") {
    const lines = [
      "📌 Pronto para executar.",
      "",
      ...summary.map(item => `• ${item}`),
      "",
      "Toque em Sim para seguir ou Cancelar para abortar.",
    ];
    return lines.join("\n");
  }

  if (!summary.length) {
    return "📌 Entendi o pedido.\n\nVocê confirma essa solicitação?\n\nSe estiver tudo certo, toque em Sim. Se quiser ajustar algo, me diga o que mudar.";
  }

  const prefix = summary.length === 1 ? summary[0] : summary.length === 2 ? `${summary[0]} e ${summary[1]}` : `${summary[0]}, ${summary[1]} e ${summary[2]}`;
  return `📌 Entendi o pedido.\n\nVocê confirma que eu posso seguir com ${prefix}?\n\nSe estiver tudo certo, toque em Sim. Se quiser ajustar algo, me diga o que mudar.`;
}

export function buildTelegramConfirmationReplyMessages(plan: TelegramExecutivePlan, attachmentPublicUrl: string | null, operatorMode: TelegramOperatorMode = "full") {
  const confirmationQuestion = buildTelegramConfirmationQuestion(plan, operatorMode);
  if (!confirmationQuestion) return [];

  const replyMessages: TelegramExecutiveReplyMessage[] = [];
  const confirmationReplyMarkup = buildTelegramConfirmationReplyMarkup();
  const requiresPhotoPreview = plan.actions.some(action => action.kind === "menu_upsert") && Boolean(attachmentPublicUrl);
  if (requiresPhotoPreview && attachmentPublicUrl) {
    replyMessages.push({
      kind: "photo",
      photo: buildMenuMediaAbsoluteUrl(attachmentPublicUrl),
      caption: "🍽️ Previa do item antes da confirmacao.",
      parseMode: null,
      replyMarkup: confirmationReplyMarkup,
    });
  }

  replyMessages.push({
    kind: "text",
    text: confirmationQuestion,
    parseMode: null,
    replyMarkup: confirmationReplyMarkup,
  });

  return replyMessages;
}

export function buildTelegramNoPendingConfirmationReply() {
  return "No momento nao ha nenhuma acao pendente para confirmar.\n\nMe diga o que voce quer fazer e eu sigo daqui.";
}

export function buildTelegramPublishSuccessReply(operatorMode: TelegramOperatorMode = "full", executionSummary?: string | null) {
  if (operatorMode === "direct") {
    return executionSummary?.trim() ? `✅ Executado.\n${executionSummary.trim()}` : "✅ Executado.";
  }

  return executionSummary?.trim()
    ? `✅ Rascunho publicado com sucesso.\n\nResumo: ${executionSummary.trim()}`
    : "✅ Rascunho publicado com sucesso.\n\nSe quiser, eu tambem posso revisar o proximo ajuste.";
}

export function buildTelegramPhotoIntakeQuestion() {
  return "📷 Foto recebida.\n\nAgora me envie:\n• nome do prato\n• descricao\n• categoria ou sessao\n\nCom isso eu monto a previa antes da publicacao.";
}

function buildTelegramPendingStateSummary(state: TelegramPendingState) {
  const actionSummary = state.plan.actions
    .map(action => action.kind)
    .slice(0, 4)
    .join(", ");
  const attachmentSummary = state.attachment?.publicUrl ? `, anexo=${state.attachment.publicUrl}` : "";
  const guidedSummary =
    state.guidedContext?.kind === "menu_edit"
      ? `, alvo=item:${state.guidedContext.itemName} sessao:${state.guidedContext.categoryLabel}`
      : state.guidedContext?.kind === "menu_add"
        ? `, alvo=sessao:${state.guidedContext.categoryLabel}`
        : state.guidedContext?.kind === "event_edit"
          ? `, alvo=evento:${state.guidedContext.eventTitle}`
          : state.guidedContext?.kind === "event_remove"
            ? `, alvo=evento:${state.guidedContext.eventTitle}`
        : "";
  const approvalSummary = state.approvalTaskId ? `, aprovacao=${state.approvalTaskId}` : "";

  return `status=${state.status}, motivo=${state.reason}, pergunta=${state.sourceReply || "n/a"}, acoes=${actionSummary || "nenhuma"}${guidedSummary}${attachmentSummary}${approvalSummary}`;
}

export function requiresTelegramApproval(plan: TelegramExecutivePlan) {
  return plan.actions.some(action => getTelegramActionGovernance(action.kind).approvalRequired);
}

function buildTelegramApprovalQuestion(plan: TelegramExecutivePlan, operatorMode: TelegramOperatorMode) {
  const summary = buildTelegramExecutionSummary(plan, [], operatorMode);
  if (operatorMode === "direct") {
    return summary?.trim()
      ? `✅ Aprovacao pendente.\n${summary}\n\nToque em Aprovar para executar agora ou Rejeitar para cancelar.`
      : "✅ Aprovacao pendente.\n\nToque em Aprovar para executar agora ou Rejeitar para cancelar.";
  }

  return summary?.trim()
    ? `✅ Solicitação sensível separada para aprovação final.\n\n${summary}\n\nToque em Aprovar para executar agora ou Rejeitar para cancelar com segurança.`
    : "✅ Solicitação sensível separada para aprovação final.\n\nToque em Aprovar para executar agora ou Rejeitar para cancelar com segurança.";
}

export function shouldAutoPublishTelegramPlan(plan: TelegramExecutivePlan) {
  return plan.actions.some(action => getTelegramActionGovernance(action.kind).autoPublish);
}

function extractTelegramUpdatedName(messageText: string) {
  const match = messageText.match(/\bnome\s*[:\-]\s*(.+)$/i);
  return match?.[1]?.trim() || null;
}

function extractTelegramUpdatedDescription(messageText: string) {
  const match = messageText.match(/\bdescri(?:cao|ção)\s*[:\-]\s*(.+)$/i);
  return match?.[1]?.trim() || null;
}

function isTelegramPhotoOnlyEdit(messageText: string) {
  const folded = foldTelegramText(messageText);
  return [
    "so a foto",
    "só a foto",
    "somente a foto",
    "apenas a foto",
    "trocar a foto",
    "mudar a foto",
    "alterar a foto",
  ].some(variant => folded.includes(foldTelegramText(variant)));
}

export function applyTelegramGuidedContextToPlan(input: {
  plan: TelegramExecutivePlan;
  guidedContext: TelegramGuidedContext | null;
  currentState: SiteContentState;
  attachmentPublicUrl: string | null;
  messageText: string;
}) {
  if (!input.guidedContext) return input.plan;
  const guidedContext = input.guidedContext;

  if (guidedContext.kind === "menu_add") {
    const nextActions = input.plan.actions.map(action => {
      if (action.kind !== "menu_upsert") return action;
      return {
        ...action,
        data: {
          ...action.data,
          menu: asMaybeString(action.data.menu) || "house",
          categoryId: asMaybeString(action.data.categoryId) || guidedContext.categoryId,
          categoryLabel: asMaybeString(action.data.categoryLabel) || guidedContext.categoryLabel,
          imageUrl: asMaybeString(action.data.imageUrl) || input.attachmentPublicUrl,
          sourceImageUrl: asMaybeString(action.data.sourceImageUrl) || input.attachmentPublicUrl,
        },
      };
    });
    const nextPlan = {
      ...input.plan,
      actions: nextActions,
    };
    const menuClarification = buildTelegramMenuClarificationQuestion({
      plan: nextPlan,
      attachmentPublicUrl: input.attachmentPublicUrl,
    });
    if (!menuClarification) {
      return {
        ...nextPlan,
        needsClarification: false,
        clarificationQuestion: null,
      };
    }
    return nextPlan;
  }

  if (guidedContext.kind === "event_add") {
    const nextActions = input.plan.actions.map(action => {
      if (action.kind !== "event_upsert") return action;
      return {
        ...action,
        data: {
          ...action.data,
        },
      };
    });

    return {
      ...input.plan,
      actions: nextActions,
    };
  }

  if (guidedContext.kind === "event_edit") {
    const nextActions = input.plan.actions.map(action => {
      if (action.kind !== "event_upsert") return action;
      return {
        ...action,
        data: {
          ...action.data,
          id: asMaybeString(action.data.id) || guidedContext.eventId,
          title: asMaybeString(action.data.title) || guidedContext.eventTitle,
        },
      };
    });

    return {
      ...input.plan,
      actions: nextActions,
    };
  }

  if (guidedContext.kind === "event_remove") {
    const nextActions = input.plan.actions.map(action => {
      if (action.kind !== "event_remove") return action;
      return {
        ...action,
        data: {
          ...action.data,
          id: asMaybeString(action.data.id) || guidedContext.eventId,
          title: asMaybeString(action.data.title) || guidedContext.eventTitle,
        },
      };
    });

    return {
      ...input.plan,
      needsClarification: false,
      clarificationQuestion: null,
      actions: nextActions,
    };
  }

  const currentItem = findItemByName(input.currentState, guidedContext.categoryId, guidedContext.itemName);
  if (!currentItem) return input.plan;

  const existingAction = input.plan.actions.find(action => action.kind === "menu_upsert") ?? null;
  const updatedName = extractTelegramUpdatedName(input.messageText);
  const updatedDescription = extractTelegramUpdatedDescription(input.messageText);
  const wantsPhotoOnly = isTelegramPhotoOnlyEdit(input.messageText);
  const hasAttachmentUpdate = Boolean(input.attachmentPublicUrl);
  const hasSignals = Boolean(existingAction || updatedName || updatedDescription || wantsPhotoOnly || hasAttachmentUpdate);
  if (!hasSignals) return input.plan;

  const baseData = existingAction?.data ?? {};
  const nextAction: TelegramAssistantAction = {
    kind: "menu_upsert",
    data: {
      ...baseData,
      menu: "house",
      categoryId: guidedContext.categoryId,
      categoryLabel: guidedContext.categoryLabel,
      itemName: updatedName || asMaybeString(baseData.itemName || baseData.title || baseData.name) || currentItem.name,
      description: updatedDescription || asMaybeString(baseData.description) || currentItem.desc,
      imageUrl: input.attachmentPublicUrl || asMaybeString(baseData.imageUrl) || currentItem.image || currentItem.sourceImage,
      sourceImageUrl: input.attachmentPublicUrl || asMaybeString(baseData.sourceImageUrl) || currentItem.sourceImage || currentItem.image,
      matchBy: asMaybeString(baseData.matchBy) || currentItem.id || currentItem.name,
      itemId: asMaybeString(baseData.itemId) || currentItem.id || null,
    },
  };

  const remainingActions = input.plan.actions.filter(action => action.kind !== "menu_upsert");
  return {
    ...input.plan,
    needsClarification: false,
    clarificationQuestion: null,
    actions: [nextAction, ...remainingActions],
  };
}

export function applyTelegramPendingClarificationToPlan(input: {
  plan: TelegramExecutivePlan;
  pendingState: TelegramPendingState | null;
  messageText: string;
}) {
  const pendingState = input.pendingState;
  if (!pendingState || pendingState.reason !== "clarification") return input.plan;

  const pendingPublicMessage = pendingState.plan.actions.find(action => action.kind === "public_message");
  if (!pendingPublicMessage) return input.plan;

  const currentPublicMessage = input.plan.actions.find(action => action.kind === "public_message") ?? null;
  const currentData = isRecord(currentPublicMessage?.data) ? currentPublicMessage.data : {};
  const pendingData = isRecord(pendingPublicMessage.data) ? pendingPublicMessage.data : {};
  const channelCode =
    asMaybeString(currentData.channelCode) ||
    asMaybeString(currentData.channel) ||
    asMaybeString(pendingData.channelCode) ||
    asMaybeString(pendingData.channel) ||
    null;
  const freeTextContent =
    !isTelegramConfirmationReply(input.messageText) && !isTelegramDeclineReply(input.messageText)
      ? asMaybeString(input.messageText)
      : null;
  const content =
    asMaybeString(currentData.content) ||
    asMaybeString(currentData.message) ||
    freeTextContent ||
    asMaybeString(pendingData.content) ||
    asMaybeString(pendingData.message) ||
    null;

  if (!channelCode || !content) return input.plan;

  const mergedAction: TelegramAssistantAction = {
    kind: "public_message",
    data: {
      ...pendingData,
      ...currentData,
      channelCode,
      channel: asMaybeString(currentData.channel) || asMaybeString(pendingData.channel) || channelCode,
      content,
      message: content,
      displayName:
        asMaybeString(currentData.displayName) ||
        asMaybeString(currentData.name) ||
        asMaybeString(pendingData.displayName) ||
        asMaybeString(pendingData.name),
      name:
        asMaybeString(currentData.name) ||
        asMaybeString(currentData.displayName) ||
        asMaybeString(pendingData.name) ||
        asMaybeString(pendingData.displayName),
      phone: asMaybeString(currentData.phone) || asMaybeString(pendingData.phone),
      email: asMaybeString(currentData.email) || asMaybeString(pendingData.email),
      externalId: asMaybeString(currentData.externalId) || asMaybeString(pendingData.externalId),
      conversationId: asMaybeString(currentData.conversationId) || asMaybeString(pendingData.conversationId),
      externalMessageId: asMaybeString(currentData.externalMessageId) || asMaybeString(pendingData.externalMessageId),
      intent: asMaybeString(currentData.intent) || asMaybeString(pendingData.intent),
    },
  };

  const remainingActions = input.plan.actions.filter(action => action.kind !== "public_message");
  return {
    ...input.plan,
    needsClarification: false,
    clarificationQuestion: null,
    actions: [mergedAction, ...remainingActions],
  };
}

function hasTelegramPlanResolution(plan: TelegramExecutivePlan) {
  return Boolean(plan.actions.length || plan.publishRequested || plan.discardRequested);
}

function buildTelegramExecutionSummary(plan: TelegramExecutivePlan, actions: string[], operatorMode: TelegramOperatorMode) {
  const described = plan.actions
    .map(describeTelegramPlanAction)
    .filter((value): value is string => Boolean(value))
    .slice(0, 4);

  if (!described.length) {
    if (actions.length) {
      return operatorMode === "direct"
        ? actions.slice(0, 3).join(" | ")
        : `Acoes concluídas: ${actions.slice(0, 3).join(", ")}.`;
    }
    return null;
  }

  if (operatorMode === "direct") {
    return described.map(item => `• ${item}`).join("\n");
  }

  return described.length === 1
    ? described[0]
    : described.map(item => `• ${item}`).join("\n");
}

async function planTelegramExecutiveMessage(
  input: {
    senderName: string;
    messageText: string;
    hasAttachment: boolean;
    isConfirmationReply: boolean;
    pendingAttachmentPublicUrl: string | null;
    contentSummary: ReturnType<typeof buildContentSummary>;
    recentContextSummary: string | null;
    memorySummary: string | null;
    pendingStateSummary: string | null;
  },
  trace?: TelegramTrace
): Promise<TelegramPlanResolution> {
  const safeMessageText = redactSensitiveText(input.messageText);
  const safeContentSummary = redactSensitiveValue(input.contentSummary);
  const safeRecentContextSummary = input.recentContextSummary ? redactSensitiveText(input.recentContextSummary) : null;
  const safeMemorySummary = input.memorySummary ? redactSensitiveText(input.memorySummary) : null;
  const safePendingStateSummary = input.pendingStateSummary ? redactSensitiveText(input.pendingStateSummary) : null;

  if (!hasOpenAiKey()) {
    trace?.warn("telegram_plan_fallback", {
      reason: "missing_openai_key",
      messagePreview: previewTelegramText(safeMessageText),
    });
    return {
      plan: buildFallbackTelegramPlan(safeMessageText),
      source: "fallback",
      fallbackReason: "missing_openai_key",
    };
  }

  const apiKey = process.env.OPENAI_API_KEY!.trim();
  const nullableStringSchema = { type: ["string", "null"] } as const;
  const nullableBooleanSchema = { type: ["boolean", "null"] } as const;
  const telegramActionDataSchema = {
    type: "object",
    additionalProperties: false,
    properties: {
      id: nullableStringSchema,
      overrideId: nullableStringSchema,
      noticeId: nullableStringSchema,
      title: nullableStringSchema,
      message: nullableStringSchema,
      description: nullableStringSchema,
      priority: nullableStringSchema,
      dueAt: nullableStringSchema,
      menu: nullableStringSchema,
      categoryId: nullableStringSchema,
      categoryLabel: nullableStringSchema,
      itemId: nullableStringSchema,
      itemName: nullableStringSchema,
      name: nullableStringSchema,
      matchBy: nullableStringSchema,
      matchByIdOrName: nullableStringSchema,
      matchByIdOrTitle: nullableStringSchema,
      imageUrl: nullableStringSchema,
      sourceImageUrl: nullableStringSchema,
      abv: nullableStringSchema,
      productUrl: nullableStringSchema,
      level: nullableStringSchema,
      active: nullableBooleanSchema,
      date: nullableStringSchema,
      openTime: nullableStringSchema,
      closeTime: nullableStringSchema,
      closed: nullableBooleanSchema,
      label: nullableStringSchema,
      notes: nullableStringSchema,
      eventDate: nullableStringSchema,
      houseKey: nullableStringSchema,
      type: nullableStringSchema,
      channelCode: nullableStringSchema,
      channel: nullableStringSchema,
      content: nullableStringSchema,
      displayName: nullableStringSchema,
      phone: nullableStringSchema,
      email: nullableStringSchema,
      externalId: nullableStringSchema,
      intent: nullableStringSchema,
      conversationId: nullableStringSchema,
      externalMessageId: nullableStringSchema,
      taskType: nullableStringSchema,
    },
    required: [
      "id",
      "overrideId",
      "noticeId",
      "title",
      "message",
      "description",
      "priority",
      "dueAt",
      "menu",
      "categoryId",
      "categoryLabel",
      "itemId",
      "itemName",
      "name",
      "matchBy",
      "matchByIdOrName",
      "matchByIdOrTitle",
      "imageUrl",
      "sourceImageUrl",
      "abv",
      "productUrl",
      "level",
      "active",
      "date",
      "openTime",
      "closeTime",
      "closed",
      "label",
      "notes",
      "eventDate",
      "houseKey",
      "type",
      "channelCode",
      "channel",
      "content",
      "displayName",
      "phone",
      "email",
      "externalId",
      "intent",
      "conversationId",
      "externalMessageId",
      "taskType",
    ],
  } as const;
  const schema = {
    name: "telegram_executive_plan",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        reply: nullableStringSchema,
        replyFormat: { type: "string", enum: ["plain", "html"] },
        needsClarification: { type: "boolean" },
        clarificationQuestion: nullableStringSchema,
        publishRequested: { type: "boolean" },
        discardRequested: { type: "boolean" },
        previewRequested: { type: "boolean" },
        memorySummary: nullableStringSchema,
        actions: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              kind: {
                type: "string",
                enum: [
                  "menu_upsert",
                  "menu_remove",
                  "notice_upsert",
                  "notice_remove",
                  "hours_upsert",
                  "hours_remove",
                  "event_upsert",
                  "event_remove",
                  "publish_draft",
                  "discard_draft",
                  "report",
                  "task",
                  "public_message",
                ],
              },
              data: telegramActionDataSchema,
            },
            required: ["kind", "data"],
          },
        },
      },
      required: [
        "reply",
        "replyFormat",
        "needsClarification",
        "clarificationQuestion",
        "publishRequested",
        "discardRequested",
        "previewRequested",
        "memorySummary",
        "actions",
      ],
    },
  } as const;

  const prompt = buildTelegramAssistantSystemPrompt({
    senderName: input.senderName,
    hasAttachment: input.hasAttachment,
    isConfirmationReply: input.isConfirmationReply,
    pendingAttachmentPublicUrl: input.pendingAttachmentPublicUrl,
    contentSummary: safeContentSummary,
    recentContextSummary: safeRecentContextSummary,
    memorySummary: safeMemorySummary,
    pendingStateSummary: safePendingStateSummary,
    currentDateTime: buildCurrentDateTimeLine(),
  });

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.2,
      response_format: {
        type: "json_schema",
        json_schema: schema,
      },
      messages: [
        { role: "system", content: prompt },
        {
          role: "user",
          content: JSON.stringify(
            {
              messageText: safeMessageText,
              senderName: input.senderName,
              hasAttachment: input.hasAttachment,
              isConfirmationReply: input.isConfirmationReply,
              pendingAttachmentPublicUrl: input.pendingAttachmentPublicUrl,
              contentSummary: safeContentSummary,
              memorySummary: safeMemorySummary,
            },
            null,
            2
          ),
        },
      ],
    }),
  });

  const responseText = await response.text().catch(() => "");
  let responsePayload: Record<string, unknown> | null = null;
  if (responseText.trim()) {
    try {
      responsePayload = JSON.parse(responseText) as Record<string, unknown>;
    } catch {
      responsePayload = null;
    }
  }

  if (!response.ok) {
      trace?.warn("telegram_plan_fallback", {
        reason: "openai_http_error",
        status: response.status,
        errorMessage:
          typeof responsePayload?.error === "object" && responsePayload.error && typeof (responsePayload.error as Record<string, unknown>).message === "string"
            ? String((responsePayload.error as Record<string, unknown>).message)
            : responseText.trim() || null,
        errorType:
          typeof responsePayload?.error === "object" && responsePayload.error && typeof (responsePayload.error as Record<string, unknown>).type === "string"
            ? String((responsePayload.error as Record<string, unknown>).type)
            : null,
        messagePreview: previewTelegramText(safeMessageText),
      });
      return {
      plan: buildFallbackTelegramPlan(safeMessageText),
      source: "fallback",
      fallbackReason: `openai_http_${response.status}`,
    };
  }

  const payload = responsePayload as { choices?: Array<{ message?: { content?: string } }> } | null;
  const rawContent = payload?.choices?.[0]?.message?.content;
  if (!rawContent) {
    trace?.warn("telegram_plan_fallback", {
      reason: "openai_empty_content",
      messagePreview: previewTelegramText(safeMessageText),
    });
    return {
      plan: buildFallbackTelegramPlan(safeMessageText),
      source: "fallback",
      fallbackReason: "openai_empty_content",
    };
  }

  let parsedContent: unknown = null;
  try {
    parsedContent = JSON.parse(rawContent);
  } catch {
    parsedContent = null;
  }

  const parsed = TelegramAssistantPlanSchema.safeParse(parsedContent);
  if (!parsed.success) {
    trace?.warn("telegram_plan_fallback", {
      reason: "openai_schema_validation_failed",
      issues: parsed.error.issues.slice(0, 8).map(issue => ({
        path: issue.path.join("."),
        code: issue.code,
        message: issue.message,
      })),
      rawContentPreview: typeof rawContent === "string" ? redactSensitiveText(rawContent.slice(0, 500)) : null,
      messagePreview: previewTelegramText(safeMessageText),
    });
    return {
      plan: buildFallbackTelegramPlan(safeMessageText),
      source: "fallback",
      fallbackReason: "openai_schema_validation_failed",
    };
  }

  trace?.info("telegram_plan_ready", {
    source: "openai",
    actionCount: parsed.data.actions.length,
    needsClarification: parsed.data.needsClarification,
    replyFormat: parsed.data.replyFormat,
  });

  const reply = (parsed.data.reply ?? "").trim() || buildTelegramFallbackReply(safeMessageText);
  const memorySummary = (parsed.data.memorySummary ?? "").trim() || safeMemorySummary?.trim() || safeMessageText.slice(0, 220);
  const actions = parsed.data.actions.map(action => {
    if (action.kind !== "event_upsert") return action;

    const rawEventDate = asMaybeString(action.data.eventDate || action.data.date);
    if (!rawEventDate) return action;

    const normalizedEventDate = normalizeTelegramEventDate(rawEventDate, safeMessageText);
    if (normalizedEventDate === rawEventDate) return action;

    return {
      ...action,
      data: {
        ...action.data,
        eventDate: normalizedEventDate,
        date: asMaybeString(action.data.date) ? normalizedEventDate : action.data.date,
      },
    };
  });

  return {
    plan: {
      ...parsed.data,
      actions,
      reply,
      memorySummary,
    } as TelegramExecutivePlan,
    source: "openai",
    fallbackReason: null,
  };
}

function normalizeActionData(action: TelegramAssistantAction) {
  return action.data;
}

function isSupportedMenuScope(value: unknown): value is "house" | "brewery" {
  return value === "house" || value === "brewery";
}

function buildNoticeId(title: string) {
  return `${slugify(title) || "notice"}-${Date.now().toString(36)}`;
}

function buildHoursOverrideId(date: string, label?: string | null) {
  return `${date}-${slugify(label || "horario-especial") || "horario-especial"}`;
}

function formatShortDate(date: string) {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

export function normalizeTelegramEventDate(dateText: string, messageText: string, baseDate = new Date()) {
  const raw = dateText.trim();
  if (!raw) return raw;

  const today = getSaoPauloDateString(baseDate);
  const currentYear = Number(today.slice(0, 4));
  const messageHasExplicitYear = /\b\d{4}\b/.test(foldTelegramText(messageText));

  const applyFutureYear = (month: string, day: string, year: number) => {
    const candidate = `${year.toString().padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    return candidate < today ? `${(year + 1).toString().padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}` : candidate;
  };

  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    if (!messageHasExplicitYear && Number(year) < currentYear) {
      return applyFutureYear(month, day, currentYear);
    }
    return raw;
  }

  const shortMatch = raw.match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?$/);
  if (shortMatch) {
    const [, day, month, yearPart] = shortMatch;
    if (yearPart) {
      const year = yearPart.length === 2 ? Number(`20${yearPart}`) : Number(yearPart);
      if (!messageHasExplicitYear && year < currentYear) {
        return applyFutureYear(month, day, currentYear);
      }
      return `${String(year).padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }
    return applyFutureYear(month, day, currentYear);
  }

  return raw;
}

async function loadRecentEvents(limit = 5, houseKey?: string | null) {
  const rows = await db
    .select()
    .from(schema.restaurantEvents)
    .orderBy(desc(schema.restaurantEvents.eventDate), desc(schema.restaurantEvents.updatedAt))
    .limit(limit * 2);

  const normalizedHouseKey = houseKey?.trim() || null;
  const filtered = normalizedHouseKey ? rows.filter(event => event.houseKey == null || event.houseKey === normalizedHouseKey) : rows;
  return filtered.slice(0, limit);
}

async function buildDailyReport(chatId: string, reportDate?: string | null) {
  const today = reportDate?.trim() || getSaoPauloDateString();

  const [reservations, waitlist, events, alerts, siteContent] = await Promise.all([
    db.select().from(schema.reservations).where(eq(schema.reservations.reservationDate, today)).orderBy(schema.reservations.reservationTime),
    db.select().from(schema.waitlist).where(eq(schema.waitlist.status, "waiting")).orderBy(schema.waitlist.createdAt),
    loadRecentEvents(6, null),
    db.select().from(schema.messagingAlerts).where(eq(schema.messagingAlerts.status, "open")).orderBy(desc(schema.messagingAlerts.createdAt)).limit(8),
    loadSiteContentState(),
  ]);

  const openMenus = siteContent.published.menus.houseCategories.reduce((total, category) => total + category.items.length, 0);
  const breweryCards = siteContent.published.menus.brewery.items.length;
  const activeNotices = siteContent.published.notices.filter(notice => notice.active);
  const hoursOverride = findHoursOverrideByDate(siteContent.published, today);

  const lines = [
    formatTelegramReportTitle(`Holy Water | Abertura do dia | ${formatShortDate(today)}`),
    "",
    `<b>📊 Visao geral</b>`,
    `• Reservas do dia: ${reservations.length}`,
    `• Fila de espera: ${waitlist.length}`,
    `• Eventos proximos: ${events.length}`,
    `• Avisos ativos: ${activeNotices.length}`,
    `• Cardapio publicado: ${openMenus} itens`,
    `• Cervejaria publicada: ${breweryCards} rotulos`,
    "",
    `<b>🍽️ Compromissos do dia</b>`,
    reservations.length
      ? reservations
          .slice(0, 10)
          .map(reservation => `• ${reservation.reservationTime.slice(0, 5)} | ${reservation.customerName} | ${reservation.partySize}p | ${reservation.status}`)
          .join("\n")
      : "• Nenhuma reserva cadastrada",
    "",
    `<b>📅 Eventos e horarios</b>`,
    events.length
      ? events.slice(0, 5).map(event => `• ${event.eventDate} | ${event.title}`).join("\n")
      : "• Nenhum evento cadastrado",
    hoursOverride
      ? `• Horario especial: ${hoursOverride.date} ${hoursOverride.closed ? "fechado" : `${hoursOverride.openTime}-${hoursOverride.closeTime}`}${hoursOverride.label ? ` | ${hoursOverride.label}` : ""}`
      : "• Nenhum horario especial ativo",
    "",
    `<b>🚨 Alertas abertos</b>`,
    alerts.length
      ? alerts
          .slice(0, 6)
          .map(alert => `• ${alert.title} | ${alert.severity}`)
          .join("\n")
      : "• Nenhum alerta aberto",
    "",
    `<b>🪑 Fila de espera</b>`,
    waitlist.length
      ? waitlist
          .slice(0, 8)
          .map(entry => `• ${entry.customerName} | ${entry.partySize}p${entry.roomId ? ` | sala ${entry.roomId}` : ""}`)
          .join("\n")
      : "• Nenhuma pessoa aguardando no momento",
  ];

  return lines.join("\n");
}

type TelegramNavigationOutcome =
  | {
      handled: false;
      rewrittenText?: string | null;
    }
  | {
      handled: true;
      replyMessages: TelegramExecutiveReplyMessage[];
      summary?: string | null;
    };

async function handleTelegramNavigation(input: {
  chatId: string;
  messageId: number;
  text: string;
  currentState: SiteContentState;
  navigationState: TelegramNavigationState | null;
  operatorMode: TelegramOperatorMode;
}) : Promise<TelegramNavigationOutcome> {
  const folded = foldTelegramText(input.text);

  if (matchesTelegramMenuCommand(input.text, "main")) {
    await clearTelegramNavigationState(input.chatId, "main_menu");
    await clearTelegramPendingState(input.chatId, "menu_navigation");
    return {
      handled: true,
      replyMessages: [{ ...buildTelegramMainMenuReply(), replyToMessageId: input.messageId }],
      summary: "menu principal telegram",
    };
  }

  if (matchesTelegramMenuCommand(input.text, "cardapio")) {
    await saveTelegramNavigationState(input.chatId, buildTelegramNavigationState("menu_root"));
    return {
      handled: true,
      replyMessages: [{ ...buildTelegramCardapioRootReply(), replyToMessageId: input.messageId }],
      summary: "menu cardapio telegram",
    };
  }

  if (matchesTelegramMenuCommand(input.text, "eventos")) {
    await saveTelegramNavigationState(input.chatId, buildTelegramNavigationState("events_root"));
    return {
      handled: true,
      replyMessages: [{ ...buildTelegramEventosRootReply(), replyToMessageId: input.messageId }],
      summary: "menu eventos telegram",
    };
  }

  if (matchesTelegramMenuCommand(input.text, "reservas") || matchesTelegramMenuCommand(input.text, "relatorios")) {
    await saveTelegramNavigationState(input.chatId, buildTelegramNavigationState("reservations_period"));
    return {
      handled: true,
      replyMessages: [{ ...buildTelegramReservasRootReply(), replyToMessageId: input.messageId }],
      summary: "menu reservas telegram",
    };
  }

  if (matchesTelegramMenuCommand(input.text, "caixa")) {
    await clearTelegramNavigationState(input.chatId, "executive_inbox");
    return {
      handled: true,
      replyMessages: [{
        kind: "text",
        text: await buildTelegramExecutiveInboxReport(input.chatId),
        parseMode: "HTML",
        replyToMessageId: input.messageId,
        replyMarkup: buildTelegramExecutiveShortcutsKeyboard(),
      }],
      summary: "caixa executiva telegram",
    };
  }

  if (matchesTelegramMenuCommand(input.text, "alertas")) {
    return {
      handled: true,
      replyMessages: [{
        kind: "text",
        text: await buildTelegramAlertsInboxReport(),
        parseMode: "HTML",
        replyToMessageId: input.messageId,
        replyMarkup: buildTelegramExecutiveShortcutsKeyboard(),
      }],
      summary: "alertas telegram",
    };
  }

  if (matchesTelegramMenuCommand(input.text, "atalhos")) {
    return {
      handled: true,
      replyMessages: [{ ...buildTelegramExecutiveShortcutsReply(input.operatorMode), replyToMessageId: input.messageId }],
      summary: "atalhos telegram",
    };
  }

  if (matchesTelegramMenuCommand(input.text, "operator")) {
    const nextMode: TelegramOperatorMode = input.operatorMode === "direct" ? "full" : "direct";
    await saveTelegramOperatorMode(input.chatId, nextMode);
    const modeLabel = nextMode === "direct" ? "Direto" : "Completo";
    return {
      handled: true,
      replyMessages: [{
        kind: "text",
        text: `🧭 Modo operador ajustado para ${modeLabel}.\n\n${nextMode === "direct" ? "Vou responder de forma mais curta nas confirmações e nos resumos operacionais." : "Vou responder com mais contexto, mantendo o padrão executivo premium."}`,
        replyToMessageId: input.messageId,
        replyMarkup: buildTelegramExecutiveShortcutsKeyboard(),
      }],
      summary: `modo operador ${nextMode}`,
    };
  }

  if (matchesTelegramMenuCommand(input.text, "undo")) {
    const latestAudit = await loadLatestTelegramContentAudit(input.chatId);
    const beforeState =
      latestAudit && isRecord(latestAudit.payload) && isRecord(latestAudit.payload.beforeState)
        ? latestAudit.payload.beforeState as unknown as SiteContentState
        : null;

    if (!latestAudit || !beforeState) {
      return {
        handled: true,
        replyMessages: [{
          kind: "text",
          text: "Nao encontrei uma alteracao recente e segura para desfazer agora.",
          replyToMessageId: input.messageId,
          replyMarkup: buildTelegramExecutiveShortcutsKeyboard(),
        }],
        summary: "undo indisponivel",
      };
    }

    await saveSiteContentState(beforeState);
    await db.insert(schema.supportAudit).values({
      actor: "telegram",
      action: `telegram_content_undo:${input.chatId}`,
      payload: {
        chatId: input.chatId,
        sourceAuditId: latestAudit.id,
        restoredAt: new Date().toISOString(),
      },
    });
    return {
      handled: true,
      replyMessages: [{
        kind: "text",
        text: "↩️ Última alteração de conteúdo restaurada com segurança.",
        replyToMessageId: input.messageId,
        replyMarkup: buildTelegramExecutiveShortcutsKeyboard(),
      }],
      summary: "undo telegram",
    };
  }

  if (!input.navigationState) {
    return { handled: false };
  }

  if (matchesTelegramMenuCommand(input.text, "back")) {
    if (
      input.navigationState.view === "menu_add_section" ||
      input.navigationState.view === "menu_edit_section" ||
      input.navigationState.view === "menu_remove_section" ||
      input.navigationState.view === "menu_edit_item" ||
      input.navigationState.view === "menu_remove_item" ||
      input.navigationState.view === "menu_add_capture" ||
      input.navigationState.view === "menu_edit_capture"
    ) {
      await saveTelegramNavigationState(input.chatId, {
        ...buildTelegramNavigationState("menu_root", input.navigationState.createdAt),
      });
      return {
        handled: true,
        replyMessages: [{ ...buildTelegramCardapioRootReply(), replyToMessageId: input.messageId }],
      };
    }

    if (
      input.navigationState.view === "event_add_capture" ||
      input.navigationState.view === "event_edit_select" ||
      input.navigationState.view === "event_edit_capture" ||
      input.navigationState.view === "event_remove_select"
    ) {
      await saveTelegramNavigationState(input.chatId, {
        ...buildTelegramNavigationState("events_root", input.navigationState.createdAt),
      });
      return {
        handled: true,
        replyMessages: [{ ...buildTelegramEventosRootReply(), replyToMessageId: input.messageId }],
      };
    }

    if (input.navigationState.view === "reservations_unit") {
      await saveTelegramNavigationState(input.chatId, {
        ...buildTelegramNavigationState("reservations_period", input.navigationState.createdAt),
      });
      return {
        handled: true,
        replyMessages: [{ ...buildTelegramReservasRootReply(), replyToMessageId: input.messageId }],
      };
    }
  }

  if (input.navigationState.view === "menu_root") {
    if (matchesTelegramMenuCommand(input.text, "add_item")) {
      await saveTelegramNavigationState(input.chatId, {
        ...buildTelegramNavigationState("menu_add_section", input.navigationState.createdAt),
      });
      return {
        handled: true,
        replyMessages: [{
          kind: "text",
          text: "➕ Adicionar item\n\nEscolha a sessão do cardápio em que você quer adicionar o novo item.",
          replyToMessageId: input.messageId,
          replyMarkup: buildTelegramMenuSectionKeyboard(input.currentState),
        }],
      };
    }

    if (matchesTelegramMenuCommand(input.text, "edit_item")) {
      await saveTelegramNavigationState(input.chatId, {
        ...buildTelegramNavigationState("menu_edit_section", input.navigationState.createdAt),
      });
      return {
        handled: true,
        replyMessages: [{
          kind: "text",
          text: "✏️ Editar item\n\nEscolha a sessão do cardápio em que está o item que você quer editar.",
          replyToMessageId: input.messageId,
          replyMarkup: buildTelegramMenuSectionKeyboard(input.currentState),
        }],
      };
    }

    if (matchesTelegramMenuCommand(input.text, "remove_item")) {
      await saveTelegramNavigationState(input.chatId, {
        ...buildTelegramNavigationState("menu_remove_section", input.navigationState.createdAt),
      });
      return {
        handled: true,
        replyMessages: [{
          kind: "text",
          text: "🗑️ Remover item\n\nEscolha a sessão do cardápio em que está o item que você quer apagar.",
          replyToMessageId: input.messageId,
          replyMarkup: buildTelegramMenuSectionKeyboard(input.currentState),
        }],
      };
    }
  }

  if (input.navigationState.view === "menu_add_section") {
    const category = findCategoryByLabel(input.currentState, input.text);
    if (!category) return { handled: false };
    await saveTelegramNavigationState(input.chatId, {
      ...buildTelegramNavigationState("menu_add_capture", input.navigationState.createdAt, { categoryId: category.id, categoryLabel: category.label }),
    });
    return {
      handled: true,
      replyMessages: [{
        kind: "text",
        text:
          `🍽️ Sessão escolhida: ${category.label}\n\nAgora me envie a foto, o nome e a descrição do item.\n\nEu vou montar a prévia já nessa sessão.`,
        replyToMessageId: input.messageId,
        replyMarkup: buildReplyKeyboard([[TELEGRAM_MENU_BACK, TELEGRAM_MENU_MAIN]]),
      }],
    };
  }

  if (input.navigationState.view === "menu_add_capture") {
    const guidedContext = buildTelegramGuidedContextFromNavigationState(input.navigationState);
    return {
      handled: false,
      rewrittenText: guidedContext ? buildTelegramGuidedContextRewrite(guidedContext, input.text) : input.text,
    };
  }

  if (false) {
    const categoryLabel = asMaybeString(input.navigationState?.data?.categoryLabel) || "categoria";
    const categoryId = asMaybeString(input.navigationState?.data?.categoryId) || slugify(categoryLabel);
    await clearTelegramNavigationState(input.chatId, "menu_add_capture_sent");
    return {
      handled: false,
      rewrittenText: `Adicionar item na sessão ${categoryLabel} (${categoryId}). ${input.text}`.trim(),
    };
  }

  if (input.navigationState.view === "menu_edit_section" || input.navigationState.view === "menu_remove_section") {
    const category = findCategoryByLabel(input.currentState, input.text);
    if (!category) return { handled: false };
    const nextView = input.navigationState.view === "menu_edit_section" ? "menu_edit_item" : "menu_remove_item";
    await saveTelegramNavigationState(input.chatId, {
      ...buildTelegramNavigationState(nextView, input.navigationState.createdAt, { categoryId: category.id, categoryLabel: category.label }),
    });
    return {
      handled: true,
      replyMessages: [{
        kind: "text",
        text:
          `${nextView === "menu_edit_item" ? "✏️" : "🗑️"} Sessão escolhida: ${category.label}\n\nAgora escolha o item.`,
        replyToMessageId: input.messageId,
        replyMarkup: buildTelegramItemKeyboard(category.items.map(item => item.name)),
      }],
    };
  }

  if (input.navigationState.view === "menu_edit_item") {
    const categoryId = asMaybeString(input.navigationState.data?.categoryId);
    const categoryLabel = asMaybeString(input.navigationState.data?.categoryLabel) || "categoria";
    if (!categoryId) return { handled: false };
    const item = findItemByName(input.currentState, categoryId, input.text);
    if (!item) return { handled: false };
    await saveTelegramNavigationState(input.chatId, {
      ...buildTelegramNavigationState("menu_edit_capture", input.navigationState.createdAt, { categoryId, categoryLabel, itemName: item.name }),
    });
    return {
      handled: true,
      replyMessages: [{
        kind: "text",
        text:
          `✏️ Item escolhido: ${item.name}\n\nAgora me envie a foto nova, o nome novo ou a descrição nova.\nSe quiser manter algum campo, basta não mencionar esse campo.`,
        replyToMessageId: input.messageId,
        replyMarkup: buildReplyKeyboard([[TELEGRAM_MENU_BACK, TELEGRAM_MENU_MAIN]]),
      }],
    };
  }

  if (input.navigationState.view === "menu_edit_capture") {
    const guidedContext = buildTelegramGuidedContextFromNavigationState(input.navigationState);
    return {
      handled: false,
      rewrittenText: guidedContext ? buildTelegramGuidedContextRewrite(guidedContext, input.text) : input.text,
    };
  }

  if (false) {
    const categoryLabel = asMaybeString(input.navigationState?.data?.categoryLabel) || "categoria";
    const categoryId = asMaybeString(input.navigationState?.data?.categoryId) || slugify(categoryLabel);
    const itemName = asMaybeString(input.navigationState?.data?.itemName) || "item";
    await clearTelegramNavigationState(input.chatId, "menu_edit_capture_sent");
    return {
      handled: false,
      rewrittenText: `Editar o item ${itemName} da sessão ${categoryLabel} (${categoryId}). ${input.text}`.trim(),
    };
  }

  if (input.navigationState.view === "menu_remove_item") {
    const categoryId = asMaybeString(input.navigationState.data?.categoryId);
    const categoryLabel = asMaybeString(input.navigationState.data?.categoryLabel) || "categoria";
    if (!categoryId) return { handled: false };
    const item = findItemByName(input.currentState, categoryId, input.text);
    if (!item) return { handled: false };
    await clearTelegramNavigationState(input.chatId, "menu_remove_selected");
    const plan = buildTelegramDeterministicMenuRemovePlan({
      categoryId,
      categoryLabel,
      itemId: item.id || null,
      itemName: item.name,
    });
    const draft = await upsertTelegramTaskDraft({
      chatId: input.chatId,
      plan,
      summary: plan.memorySummary,
      payload: {
        categoryId,
        categoryLabel,
        itemId: item.id || null,
        itemName: item.name,
      },
    });
    const confirmationQuestion = buildTelegramConfirmationQuestion(plan, input.operatorMode) || "Voce confirma essa remocao?";
    await saveTelegramPendingState(input.chatId, {
      version: 1,
      status: "active",
      reason: "confirmation",
      draftId: draft.draftId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sourceMessage: input.text,
      sourceReply: confirmationQuestion,
      memorySummary: plan.memorySummary,
      plan,
      attachment: null,
      guidedContext: null,
    });
    return {
      handled: true,
      replyMessages: buildTelegramConfirmationReplyMessages(plan, null, input.operatorMode).map(message => ({
        ...message,
        replyToMessageId: input.messageId,
      })),
      summary: plan.memorySummary,
    };
  }

  if (input.navigationState.view === "events_root") {
    if (matchesTelegramMenuCommand(input.text, "add_event")) {
      await saveTelegramNavigationState(input.chatId, {
        ...buildTelegramNavigationState("event_add_capture", input.navigationState.createdAt),
      });
      return {
        handled: true,
        replyMessages: [{
          kind: "text",
          text: "➕ Adicionar evento\n\nMe envie o título, a data e, se quiser, a unidade e as observações do evento.",
          replyToMessageId: input.messageId,
          replyMarkup: buildReplyKeyboard([[TELEGRAM_MENU_BACK, TELEGRAM_MENU_MAIN]]),
        }],
      };
    }

    const events = await loadRecentEvents(20, null);

    if (matchesTelegramMenuCommand(input.text, "edit_event")) {
      await saveTelegramNavigationState(input.chatId, {
        ...buildTelegramNavigationState("event_edit_select", input.navigationState.createdAt),
      });
      return {
        handled: true,
        replyMessages: [{
          kind: "text",
          text: "✏️ Editar evento\n\nEscolha o evento que você quer editar.",
          replyToMessageId: input.messageId,
          replyMarkup: buildTelegramItemKeyboard(events.map(event => event.title)),
        }],
      };
    }

    if (matchesTelegramMenuCommand(input.text, "remove_event")) {
      await saveTelegramNavigationState(input.chatId, {
        ...buildTelegramNavigationState("event_remove_select", input.navigationState.createdAt),
      });
      return {
        handled: true,
        replyMessages: [{
          kind: "text",
          text: "🗑️ Remover evento\n\nEscolha o evento que você quer apagar.",
          replyToMessageId: input.messageId,
          replyMarkup: buildTelegramItemKeyboard(events.map(event => event.title)),
        }],
      };
    }
  }

  if (input.navigationState.view === "event_add_capture") {
    const guidedContext = buildTelegramGuidedContextFromNavigationState(input.navigationState);
    return {
      handled: false,
      rewrittenText: guidedContext ? buildTelegramGuidedContextRewrite(guidedContext, input.text) : `Adicionar evento. ${input.text}`.trim(),
    };
  }

  if (input.navigationState.view === "event_edit_select") {
    const events = await loadRecentEvents(20, null);
    const event = events.find(entry => telegramLabelsMatch(input.text, entry.title)) ?? null;
    if (!event) return { handled: false };
    await saveTelegramNavigationState(input.chatId, {
      ...buildTelegramNavigationState("event_edit_capture", input.navigationState.createdAt, { eventId: event.id, eventTitle: event.title }),
    });
    return {
      handled: true,
      replyMessages: [{
        kind: "text",
        text: `✏️ Evento escolhido: ${event.title}\n\nAgora me envie o que você quer alterar: título, data, unidade ou observações.`,
        replyToMessageId: input.messageId,
        replyMarkup: buildReplyKeyboard([[TELEGRAM_MENU_BACK, TELEGRAM_MENU_MAIN]]),
      }],
    };
  }

  if (input.navigationState.view === "event_edit_capture") {
    const guidedContext = buildTelegramGuidedContextFromNavigationState(input.navigationState);
    return {
      handled: false,
      rewrittenText: guidedContext ? buildTelegramGuidedContextRewrite(guidedContext, input.text) : input.text,
    };
  }

  if (input.navigationState.view === "event_remove_select") {
    const events = await loadRecentEvents(20, null);
    const event = events.find(entry => telegramLabelsMatch(input.text, entry.title)) ?? null;
    if (!event) return { handled: false };
    await clearTelegramNavigationState(input.chatId, "event_remove_selected");
    const plan = buildTelegramDeterministicEventRemovePlan({
      eventId: event.id || null,
      eventTitle: event.title,
    });
    const draft = await upsertTelegramTaskDraft({
      chatId: input.chatId,
      plan,
      summary: plan.memorySummary,
      payload: {
        eventId: event.id || null,
        eventTitle: event.title,
      },
    });
    const confirmationQuestion = buildTelegramConfirmationQuestion(plan, input.operatorMode) || "Voce confirma essa remocao do evento?";
    await saveTelegramPendingState(input.chatId, {
      version: 1,
      status: "active",
      reason: "confirmation",
      draftId: draft.draftId,
      approvalTaskId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sourceMessage: input.text,
      sourceReply: confirmationQuestion,
      memorySummary: plan.memorySummary,
      plan,
      attachment: null,
      guidedContext: {
        kind: "event_remove",
        eventId: event.id,
        eventTitle: event.title,
      },
    });
    return {
      handled: true,
      replyMessages: buildTelegramConfirmationReplyMessages(plan, null, input.operatorMode).map(message => ({
        ...message,
        replyToMessageId: input.messageId,
      })),
      summary: plan.memorySummary,
    };
  }

  if (input.navigationState.view === "reservations_period") {
    const period =
      matchesTelegramMenuCommand(input.text, "day") ? "day" :
      matchesTelegramMenuCommand(input.text, "week") ? "week" :
      matchesTelegramMenuCommand(input.text, "month") ? "month" :
      null;
    if (!period) return { handled: false };

    const rooms = await listReservationRooms();
    await saveTelegramNavigationState(input.chatId, {
      ...buildTelegramNavigationState("reservations_unit", input.navigationState.createdAt, { period }),
    });
    return {
      handled: true,
      replyMessages: [{
        kind: "text",
        text: "📖 Agora escolha a unidade que você quer consultar.",
        replyToMessageId: input.messageId,
        replyMarkup: buildReplyKeyboard([
          rooms.map(room => room.label),
          [TELEGRAM_MENU_BACK, TELEGRAM_MENU_MAIN],
        ]),
      }],
    };
  }

  if (input.navigationState.view === "reservations_unit") {
    const rooms = await listReservationRooms();
    const room = rooms.find(entry => telegramLabelsMatch(input.text, entry.label)) ?? null;
    if (!room) return { handled: false };

    const period = asMaybeString(input.navigationState.data?.period) || "day";
    const today = getSaoPauloDateString();
    const fromDate = today;
    const toDate =
      period === "week" ? addDays(today, 6) :
      period === "month" ? endOfMonth(today) :
      today;
    const title =
      period === "week" ? "📖 Reservas da semana" :
      period === "month" ? "📖 Reservas do mês" :
      "📖 Reservas do dia";

    const report = await buildTelegramReservationRangeReport({
      roomId: room.roomId,
      unitLabel: room.label,
      fromDate,
      toDate,
      title,
    });

    await clearTelegramNavigationState(input.chatId, "reservation_report_completed");
    return {
      handled: true,
      replyMessages: [{
        kind: "text",
        text: report,
        parseMode: "HTML",
        replyToMessageId: input.messageId,
        replyMarkup: buildTelegramMainMenuKeyboard(),
      }],
      summary: `reservas ${period} ${room.houseKey}`,
    };
  }

  return { handled: false };
}

type TelegramPlanExecutionContext = {
  currentState: SiteContentState;
  plan: TelegramExecutivePlan;
  attachment: TelegramExecutiveAttachment | null;
  senderName: string;
  senderUsername: string | null;
  chatId: string;
};

type TelegramPlanExecutionOutcome = {
  workingState: SiteContentState;
  actions: string[];
  replyMessages: TelegramExecutiveReplyMessage[];
  contentChanged: boolean;
  published: boolean;
};

async function executeTelegramPlan(context: TelegramPlanExecutionContext): Promise<TelegramPlanExecutionOutcome> {
  let workingState = context.currentState;
  const actions: string[] = [];
  const replyMessages: TelegramExecutiveReplyMessage[] = [];
  let contentChanged = false;
  let published = false;

  for (const action of context.plan.actions) {
    const result = await executeTelegramAction(action, {
      current: workingState,
      attachment: context.attachment,
      senderName: context.senderName,
      senderUsername: context.senderUsername,
      chatId: context.chatId,
    });

    workingState = result.next;

    if (action.kind === "report" && "reportHtml" in result && typeof result.reportHtml === "string" && result.reportHtml.trim()) {
      replyMessages.push({
        kind: "text",
        text: result.reportHtml,
        parseMode: "HTML",
      });
      actions.push("report");
      continue;
    }

    if (action.kind === "publish_draft") {
      contentChanged = true;
      published = true;
      actions.push("publish_draft");
      continue;
    }

    if (action.kind === "discard_draft") {
      contentChanged = true;
      actions.push("discard_draft");
      continue;
    }

    if (action.kind === "task") {
      actions.push(`task:${asString(action.data.title, "Tarefa do Telegram")}`);
      continue;
    }

    if (action.kind === "public_message") {
      if (result.notes[0]) {
        replyMessages.push({
          kind: "text",
          text: result.notes[0],
        });
      }
      actions.push(`public_message:${asString(action.data.channelCode || action.data.channel || "whatsapp", "whatsapp")}:${asString(action.data.displayName || action.data.name, context.senderName || "Contato")}`);
      continue;
    }

    if (action.kind === "event_upsert") {
      actions.push(`event:${asString(action.data.title, "")}`);
      continue;
    }

    if (action.kind === "event_remove") {
      actions.push("event_remove");
      continue;
    }

    if (action.kind === "menu_upsert") {
      contentChanged = true;
      const menu = asString(action.data.menu, "house");
      const itemName = asString(action.data.itemName || action.data.title || action.data.name, "");
      const categoryId = asMaybeString(action.data.categoryId) || slugify(asString(action.data.categoryLabel, "categoria"));
      actions.push(menu === "brewery" ? `brewery:${itemName}` : `house:${categoryId}:${itemName}`);
      continue;
    }

    if (action.kind === "menu_remove") {
      contentChanged = true;
      const menu = asString(action.data.menu, "house");
      actions.push(menu === "brewery" ? "remove:brewery" : "remove:house");
      continue;
    }

    if (action.kind === "notice_upsert") {
      contentChanged = true;
      actions.push(`notice:${asString(action.data.title, "")}`);
      continue;
    }

    if (action.kind === "notice_remove") {
      contentChanged = true;
      actions.push("notice_remove");
      continue;
    }

    if (action.kind === "hours_upsert") {
      contentChanged = true;
      actions.push(`hours:${asString(action.data.date, "")}`);
      continue;
    }

    if (action.kind === "hours_remove") {
      contentChanged = true;
      actions.push("hours_remove");
      continue;
    }

    const previewResult = result as { previewPhoto?: string | null; previewCaption?: string | null };
    if (previewResult.previewPhoto) {
      replyMessages.push({
        kind: "photo",
        photo: previewResult.previewPhoto,
        caption: previewResult.previewCaption ?? undefined,
        parseMode: previewResult.previewCaption ? "HTML" : null,
      });
    }
  }

  if (context.plan.publishRequested) {
    workingState = publishDraftState(workingState, context.senderName, "telegram");
    contentChanged = true;
    published = true;
    actions.push("publish");
  }

  if (context.plan.discardRequested) {
    workingState = discardDraftState(workingState);
    contentChanged = true;
    actions.push("discard");
  }

  if (contentChanged) {
    await saveSiteContentState(workingState);
  }

  return {
    workingState,
    actions,
    replyMessages,
    contentChanged,
    published,
  };
}

async function executeTelegramAction(action: TelegramAssistantAction, context: {
  current: SiteContentState;
  attachment: TelegramExecutiveAttachment | null;
  senderName: string;
  senderUsername: string | null;
  chatId: string;
}) {
  const data = normalizeActionData(action);
  const notes: string[] = [];
  let previewPhoto: string | null = null;
  let previewCaption: string | null = null;

  if (action.kind === "menu_upsert") {
    const menu = asString(data.menu, "house");
    const categoryId = asMaybeString(data.categoryId) || slugify(asString(data.categoryLabel, "Categoria"));
    const categoryLabel = asMaybeString(data.categoryLabel) || asString(data.categoryId, "Categoria");
    const itemName = asString(data.itemName || data.title || data.name, "");
    const description = asString(data.description, "");
    const imageUrl = asMaybeString(data.imageUrl) || context.attachment?.publicUrl || null;
    const sourceImageUrl = asMaybeString(data.sourceImageUrl) || imageUrl || null;
    const abv = asMaybeString(data.abv);
    const productUrl = asMaybeString(data.productUrl);

    if (!itemName || !description || !imageUrl || (menu === "house" && !categoryId)) {
      throw new Error("menu_item_missing_fields");
    }

    if (menu === "brewery") {
      const nextCard = {
        id: asMaybeString(data.itemId) || null,
        title: itemName,
        description,
        abv: abv || "0%",
        image: imageUrl || sourceImageUrl || "",
        productUrl,
      };
      const preview = getPublishedBreweryCard(context.current.draft ?? context.current.published, nextCard.id || nextCard.title) || nextCard;
      return {
        next: upsertDraftBreweryCard(context.current, { card: nextCard, matchByIdOrTitle: asMaybeString(data.matchBy) || nextCard.id || nextCard.title }),
        notes: [`Rascunho atualizado: ${nextCard.title}`],
        previewPhoto: nextCard.image || null,
        previewCaption: `<b>${escapeHtml(nextCard.title)}</b>\n${escapeHtml(nextCard.description)}\n\n<i>Sessão: Cervejaria</i>`,
        previewCard: preview,
      } as const;
    }

    const nextItem = {
      id: asMaybeString(data.itemId) || null,
      name: itemName,
      desc: description,
      image: imageUrl || sourceImageUrl || null,
      sourceImage: sourceImageUrl || imageUrl || null,
    };

    const category = getPublishedHouseCategory(context.current.draft ?? context.current.published, categoryId);
    const preview = buildMenuItemPreviewCard(context.current.draft ?? context.current.published, categoryId, itemName) ?? {
      categoryId,
      categoryLabel,
      item: nextItem,
    };

    return {
      next: upsertDraftMenuItem(context.current, {
        categoryId,
        categoryLabel,
        item: nextItem,
        matchByIdOrName: asMaybeString(data.matchBy) || nextItem.id || nextItem.name,
      }),
      notes: [`Rascunho atualizado na categoria ${category?.label || categoryLabel}: ${nextItem.name}`],
      previewPhoto: nextItem.image || null,
      previewCaption: `<b>${escapeHtml(nextItem.name)}</b>\n${escapeHtml(nextItem.desc)}\n\n<i>Sessão: ${escapeHtml(category?.label || categoryLabel)}</i>`,
      previewCard: preview,
    } as const;
  }

  if (action.kind === "menu_remove") {
    const menu = asString(data.menu, "house");
    const target = asMaybeString(data.matchBy) || asMaybeString(data.title) || asMaybeString(data.itemName);
    if (!target) throw new Error("menu_remove_missing_fields");
    if (menu === "brewery") {
      return {
        next: removeDraftBreweryCard(context.current, { matchByIdOrTitle: target }),
        notes: ["Rascunho do rótulo removido"],
      } as const;
    }
    const categoryId = asMaybeString(data.categoryId) || slugify(asString(data.categoryLabel, ""));
    return {
      next: removeDraftMenuItem(context.current, { categoryId, matchByIdOrName: target }),
      notes: ["Rascunho do item removido"],
    } as const;
  }

  if (action.kind === "notice_upsert") {
    const title = asString(data.title, "");
    const message = asString(data.message, "");
    if (!title || !message) throw new Error("notice_missing_fields");
    const notice = {
      id: asMaybeString(data.id) || buildNoticeId(title),
      title,
      message,
      level: asString(data.level, "info") as "info" | "success" | "warning" | "danger",
      active: asBoolean(data.active, true),
    };
    return {
      next: upsertDraftNotice(context.current, notice),
      notes: [`Aviso preparado: ${title}`],
    } as const;
  }

  if (action.kind === "notice_remove") {
    const target = asMaybeString(data.id) || asMaybeString(data.noticeId) || asMaybeString(data.matchBy);
    if (!target) throw new Error("notice_remove_missing_fields");
    return {
      next: removeDraftNotice(context.current, target),
      notes: ["Aviso removido do rascunho"],
    } as const;
  }

  if (action.kind === "hours_upsert") {
    const date = asString(data.date, "");
    const openTime = asString(data.openTime, "");
    const closeTime = asString(data.closeTime, "");
    const override: SiteHoursOverride = {
      id: asMaybeString(data.id) || buildHoursOverrideId(date, asMaybeString(data.label)),
      date,
      openTime: openTime || "00:00",
      closeTime: closeTime || "00:00",
      closed: asBoolean(data.closed, false),
      label: asMaybeString(data.label),
      notes: asMaybeString(data.notes),
      active: asBoolean(data.active, true),
    };
    return {
      next: upsertDraftHoursOverride(context.current, override),
      notes: [`Horário especial preparado para ${date}`],
    } as const;
  }

  if (action.kind === "hours_remove") {
    return {
      next: removeDraftHoursOverride(context.current, asString(data.id || data.overrideId || data.date, "")),
      notes: ["Horário especial removido do rascunho"],
    } as const;
  }

  if (action.kind === "event_upsert") {
    const title = asString(data.title, "");
    const eventDate = asString(data.eventDate || data.date, "");
    const houseKey = asString(data.houseKey, "");
    const notesText = asMaybeString(data.notes);
    if (!title || !eventDate) throw new Error("event_missing_fields");

    const existingId = asMaybeString(data.id);
    if (existingId) {
      await db.update(schema.restaurantEvents).set({
        title,
        eventDate,
        houseKey: houseKey || null,
        notes: notesText,
        updatedAt: new Date(),
      }).where(eq(schema.restaurantEvents.id, existingId));
      notes.push(`Evento atualizado: ${title}`);
    } else {
      const [inserted] = await db
        .insert(schema.restaurantEvents)
        .values({
          title,
          eventDate,
          houseKey: houseKey || null,
          notes: notesText,
        })
        .$returningId();
      notes.push(`Evento criado: ${title}`);
      if (!inserted?.id) throw new Error("event_insert_failed");
    }
    return { next: context.current, notes } as const;
  }

  if (action.kind === "event_remove") {
    const id = asMaybeString(data.id);
    const title = asMaybeString(data.title);
    if (id) {
      await db.delete(schema.restaurantEvents).where(eq(schema.restaurantEvents.id, id));
      return { next: context.current, notes: ["Evento removido"] } as const;
    }
    if (title) {
      await db.delete(schema.restaurantEvents).where(or(eq(schema.restaurantEvents.title, title), like(schema.restaurantEvents.title, `%${title}%`)));
      return { next: context.current, notes: ["Evento removido pelo titulo"] } as const;
    }
    throw new Error("event_remove_missing_fields");
  }

  if (action.kind === "public_message") {
    const channelCode = asString(data.channelCode || data.channel || "whatsapp", "whatsapp");
    if (!["whatsapp", "instagram", "site_chat"].includes(channelCode)) {
      throw new Error("public_message_invalid_channel");
    }

    const content = asString(data.content || data.message, "");
    if (!content) {
      throw new Error("public_message_missing_content");
    }

    const displayName = asString(data.displayName || data.name, context.senderName || "Contato");
    const phone = asMaybeString(data.phone);
    const email = asMaybeString(data.email);
    const externalId =
      asMaybeString(data.externalId) ||
      (phone ? `${channelCode}:${phone.replace(/\D+/g, "")}` : `${channelCode}:${slugify(displayName)}:${Date.now().toString(36)}`);

    const sent = await sendPublicOutboundMessage({
      channelCode: channelCode as "whatsapp" | "instagram" | "site_chat",
      displayName,
      phone,
      email,
      content,
      externalId,
      intent: asString(data.intent, "other") as "reservation" | "faq" | "event" | "location" | "hours" | "chef" | "other",
      metadata: isRecord(data.metadata) ? (data.metadata as Record<string, unknown>) : null,
      preferences: isRecord(data.preferences) ? (data.preferences as Record<string, string>) : null,
      conversationId: asMaybeString(data.conversationId),
      externalMessageId: asMaybeString(data.externalMessageId),
    });

    const deliveryState = sent && sent.message && typeof (sent.message as Record<string, unknown>).status === "string"
      ? String((sent.message as Record<string, unknown>).status)
      : null;
    const channelLabel = channelCode === "whatsapp" ? "WhatsApp" : channelCode === "instagram" ? "Instagram" : "site chat";
    return {
      next: context.current,
      notes: [deliveryState ? `Mensagem enviada via ${channelLabel} para ${displayName} (${deliveryState}).` : `Mensagem enviada via ${channelLabel} para ${displayName}.`],
    } as const;
  }

  if (action.kind === "task") {
    const title = asString(data.title, "Tarefa do Telegram");
    const description = asMaybeString(data.description) || asMaybeString(data.message) || title;
    await createTelegramTask({
      title,
      description,
      priority: asMaybeString(data.priority) || "normal",
      dueAt: asMaybeString(data.dueAt) || null,
      contact: {
        contactType: "telegram",
        name: context.senderName,
        role: "telegram",
        notes: description,
        metadata: {
          source: "telegram",
          chatId: context.chatId,
          senderUsername: context.senderUsername,
        },
      },
      payload: {
        source: "telegram-executive",
        ...data,
      },
    });
    return { next: context.current, notes: [`Tarefa registrada: ${title}`] } as const;
  }

  if (action.kind === "publish_draft") {
    return {
      next: publishDraftState(context.current, context.senderName, "telegram"),
      notes: ["Rascunho publicado"],
    } as const;
  }

  if (action.kind === "discard_draft") {
    return {
      next: discardDraftState(context.current),
      notes: ["Rascunho descartado"],
    } as const;
  }

  if (action.kind === "report") {
    const reportType = asString(data.type, "daily");
    if (reportType === "daily" || reportType === "opening" || reportType === "agenda") {
      const report = await buildDailyReport(context.chatId, asMaybeString(data.date));
      return {
        next: context.current,
        notes: [report],
        reportHtml: report,
      } as const;
    }
  }

  return { next: context.current, notes: [] } as const;
}

export async function handleTelegramExecutiveMessage(input: {
  chatId: string;
  messageId: number;
  senderName: string;
  senderUsername?: string | null;
  text: string;
  telegramConfig: TelegramRuntimeConfig;
  attachment?: TelegramExecutiveAttachment | null;
  traceId?: string | null;
}) : Promise<TelegramExecutiveResult> {
  const trace = createTelegramTrace({
    traceId: input.traceId ?? undefined,
    chatId: input.chatId,
    messageId: input.messageId,
    senderName: input.senderName,
    senderUsername: input.senderUsername,
  });
  trace.info("telegram_message_received", {
    textPreview: previewTelegramText(input.text),
    hasAttachment: Boolean(input.attachment && input.attachment.kind !== "none"),
    attachmentKind: input.attachment?.kind ?? "none",
  });

  const currentState = await loadSiteContentState();
  const memory = await loadTelegramMemory(input.chatId);
  const contentSummary = buildContentSummary(currentState);
  const recentContextSummary = buildTelegramRecentContextSummary(memory.recent);
  const operatorMode = await loadTelegramOperatorMode(input.chatId);
  let effectiveText = input.text.trim();
  let attachmentPublicUrl: string | null = input.attachment?.publicUrl ?? null;
  const navigationState = await loadTelegramNavigationState(input.chatId);

  if ((!attachmentPublicUrl || !input.attachment?.publicUrl) && input.attachment && input.attachment.fileId && input.attachment.kind !== "none") {
    if (input.attachment.kind === "voice" || input.attachment.kind === "audio") {
      const transcript = await transcribeTelegramAudio({
        botToken: input.telegramConfig.botToken,
        fileId: input.attachment.fileId,
        prompt: effectiveText || input.attachment.caption || undefined,
      });
      if (transcript) {
        effectiveText = `${effectiveText ? `${effectiveText}\n` : ""}${transcript}`.trim();
        trace.info("telegram_attachment_transcribed", {
          attachmentKind: input.attachment.kind,
          transcriptPreview: previewTelegramText(transcript),
        });
      }
    } else {
      const downloaded = await getTelegramFile(input.telegramConfig.botToken, input.attachment.fileId);
      if (downloaded.ok && downloaded.result?.buffer) {
        const saved = await saveMenuMediaFile({
          data: downloaded.result.buffer,
          fileName: input.attachment.fileName || downloaded.result.fileName || null,
          mimeType: input.attachment.mimeType || downloaded.result.mimeType || null,
        });
        attachmentPublicUrl = saved.publicPath;
        trace.info("telegram_attachment_saved", {
          attachmentKind: input.attachment.kind,
          publicUrl: attachmentPublicUrl,
        });
      } else {
        trace.warn("telegram_attachment_download_failed", {
          attachmentKind: input.attachment.kind,
          status: downloaded.status,
          description: downloaded.description,
        });
      }
    }
  }

  let pendingState = await loadTelegramPendingState(input.chatId);
  const isTelegramMenuOverrideIntent =
    !isTelegramConfirmationReply(effectiveText) &&
    (
      matchesTelegramMenuCommand(input.text, "main") ||
      matchesTelegramMenuCommand(input.text, "cardapio") ||
      matchesTelegramMenuCommand(input.text, "add_item") ||
      matchesTelegramMenuCommand(input.text, "edit_item") ||
      matchesTelegramMenuCommand(input.text, "remove_item") ||
      matchesTelegramMenuCommand(input.text, "add_event") ||
      matchesTelegramMenuCommand(input.text, "edit_event") ||
      matchesTelegramMenuCommand(input.text, "remove_event") ||
      matchesTelegramMenuCommand(input.text, "day") ||
      matchesTelegramMenuCommand(input.text, "week") ||
      matchesTelegramMenuCommand(input.text, "month")
    );
  if (pendingState && isTelegramMenuOverrideIntent) {
    trace.info("telegram_pending_state_overridden_by_menu", {
      pendingReason: pendingState.reason,
      replyPreview: previewTelegramText(input.text),
    });
    await finalizeTelegramTaskDraft({
      chatId: input.chatId,
      draftId: pendingState.draftId,
      plan: pendingState.plan,
      status: "cancelled",
      resultSummary: "Substituido por novo atalho/menu no Telegram.",
    });
    await updateTelegramApprovalTaskStatus(pendingState.approvalTaskId, "cancelled", "Substituido por novo atalho/menu no Telegram.");
    await clearTelegramPendingState(input.chatId, "menu_override");
    pendingState = null;
  }
  const pendingStateSummary = pendingState ? buildTelegramPendingStateSummary(pendingState) : null;
  const availableAttachmentPublicUrl = attachmentPublicUrl || pendingState?.attachment?.publicUrl || null;
  const guidedContext = buildTelegramGuidedContextFromNavigationState(navigationState) ?? pendingState?.guidedContext ?? null;
  if (pendingState) {
    trace.info("telegram_pending_context_loaded", {
      pendingReason: pendingState.reason,
      pendingStateSummary,
    });
  }

  const navigationResult = await handleTelegramNavigation({
    chatId: input.chatId,
    messageId: input.messageId,
    text: effectiveText,
    currentState,
    navigationState,
    operatorMode,
  });
  if (navigationResult.handled) {
    const replyPreview = navigationResult.replyMessages[0]?.kind === "text" ? navigationResult.replyMessages[0].text : "telegram_navigation";
    await saveTelegramMemory(input.chatId, navigationResult.summary || memory.summary || "", effectiveText, replyPreview);
    trace.info("telegram_navigation_handled", {
      view: navigationState?.view ?? "none",
      replyCount: navigationResult.replyMessages.length,
    });
    return {
      handled: true,
      actions: [],
      replyMessages: navigationResult.replyMessages.map(message => ({
        ...message,
        replyToMessageId: message.replyToMessageId ?? input.messageId,
      })),
      summary: navigationResult.summary ?? memory.summary,
      memorySummary: navigationResult.summary ?? memory.summary,
      contentChanged: false,
      published: false,
      traceId: trace.traceId,
      planSource: "rule",
      fallbackReason: null,
    };
  }

  if (navigationResult.rewrittenText) {
    effectiveText = navigationResult.rewrittenText;
  } else if (pendingState?.guidedContext) {
    effectiveText = buildTelegramGuidedContextRewrite(pendingState.guidedContext, effectiveText);
  }

  if (
    pendingState &&
    pendingState.reason === "clarification" &&
    attachmentPublicUrl &&
    pendingState.attachment?.publicUrl !== attachmentPublicUrl
  ) {
    const mergedPendingState: TelegramPendingState = {
      ...pendingState,
      updatedAt: new Date().toISOString(),
      attachment: {
        kind: input.attachment?.kind ?? pendingState.attachment?.kind ?? "photo",
        fileId: input.attachment?.fileId ?? pendingState.attachment?.fileId ?? null,
        fileName: input.attachment?.fileName ?? pendingState.attachment?.fileName ?? null,
        mimeType: input.attachment?.mimeType ?? pendingState.attachment?.mimeType ?? null,
        publicUrl: attachmentPublicUrl,
        caption: input.attachment?.caption ?? pendingState.attachment?.caption ?? null,
      },
      guidedContext: pendingState.guidedContext ?? guidedContext,
    };
    await saveTelegramPendingState(input.chatId, mergedPendingState);
    trace.info("telegram_pending_attachment_merged", {
      pendingReason: pendingState.reason,
      attachmentKind: mergedPendingState.attachment?.kind ?? "none",
      publicUrl: mergedPendingState.attachment?.publicUrl ?? null,
    });
  }

  if (pendingState) {
    const activePendingState = pendingState!;
    if (activePendingState.reason === "confirmation" || activePendingState.reason === "approval") {
      if (isTelegramDeclineReply(effectiveText)) {
        await finalizeTelegramTaskDraft({
          chatId: input.chatId,
          draftId: activePendingState.draftId,
          plan: activePendingState.plan,
          status: "cancelled",
          resultSummary: "Solicitacao cancelada pelo gerente.",
        });
        await updateTelegramApprovalTaskStatus(activePendingState.approvalTaskId, "cancelled", "Solicitacao cancelada pelo gerente.");
        await clearTelegramInteractionState(input.chatId, "declined");
        trace.info("telegram_pending_state_declined", {
          pendingReason: activePendingState.reason,
          replyPreview: previewTelegramText(effectiveText),
        });
        const reply = "Tudo bem. Vou cancelar a solicitação e ficar aguardando seu próximo comando.";
        await saveTelegramMemory(input.chatId, activePendingState.memorySummary || activePendingState.plan.memorySummary, effectiveText, reply);
        return {
          handled: true,
          actions: [],
          replyMessages: [{ kind: "text", text: reply, replyToMessageId: input.messageId }],
          summary: activePendingState.memorySummary || activePendingState.plan.memorySummary,
          memorySummary: activePendingState.memorySummary || activePendingState.plan.memorySummary,
          contentChanged: false,
          published: false,
          traceId: trace.traceId,
          planSource: "rule",
          fallbackReason: null,
        };
      }

      if (activePendingState.reason === "approval") {
        if (!(matchesTelegramMenuCommand(effectiveText, "approve") || isTelegramConfirmationReply(effectiveText))) {
          const approvalReply = activePendingState.sourceReply || buildTelegramApprovalQuestion(activePendingState.plan, operatorMode);
          await saveTelegramMemory(input.chatId, activePendingState.memorySummary || activePendingState.plan.memorySummary, effectiveText, approvalReply);
          return {
            handled: true,
            actions: [],
            replyMessages: [{
              kind: "text",
              text: approvalReply,
              replyToMessageId: input.messageId,
              replyMarkup: buildTelegramApprovalReplyMarkup(),
            }],
            summary: activePendingState.memorySummary || activePendingState.plan.memorySummary,
            memorySummary: activePendingState.memorySummary || activePendingState.plan.memorySummary,
            contentChanged: false,
            published: false,
            traceId: trace.traceId,
            planSource: "rule",
            fallbackReason: null,
          };
        }
      }

      if (isTelegramConfirmationReply(effectiveText) || input.attachment?.kind !== "none" || matchesTelegramMenuCommand(effectiveText, "approve")) {
        if (activePendingState.reason === "confirmation" && requiresTelegramApproval(activePendingState.plan)) {
          const approvalTaskId =
            activePendingState.approvalTaskId ||
            await createTelegramApprovalTask({
              chatId: input.chatId,
              senderName: input.senderName,
              senderUsername: input.senderUsername ?? null,
              plan: activePendingState.plan,
              attachment: activePendingState.attachment,
              operatorMode,
            });
          const approvalReply = buildTelegramApprovalQuestion(activePendingState.plan, operatorMode);
          const approvalPendingState: TelegramPendingState = {
            ...activePendingState,
            reason: "approval",
            approvalTaskId,
            updatedAt: new Date().toISOString(),
            sourceReply: approvalReply,
          };
          await saveTelegramPendingState(input.chatId, approvalPendingState);
          await saveTelegramMemory(input.chatId, activePendingState.memorySummary || activePendingState.plan.memorySummary, effectiveText, approvalReply);
          trace.info("telegram_pending_state_moved_to_approval", {
            approvalTaskId,
            pendingReason: activePendingState.reason,
          });
          return {
            handled: true,
            actions: [],
            replyMessages: [{
              kind: "text",
              text: approvalReply,
              replyToMessageId: input.messageId,
              replyMarkup: buildTelegramApprovalReplyMarkup(),
            }],
            summary: activePendingState.memorySummary || activePendingState.plan.memorySummary,
            memorySummary: activePendingState.memorySummary || activePendingState.plan.memorySummary,
            contentChanged: false,
            published: false,
            traceId: trace.traceId,
            planSource: "rule",
            fallbackReason: null,
          };
        }

        const executionAttachment =
          attachmentPublicUrl
            ? {
                kind: input.attachment?.kind ?? "photo",
                fileId: input.attachment?.fileId ?? null,
                fileName: input.attachment?.fileName ?? null,
                mimeType: input.attachment?.mimeType ?? null,
                publicUrl: attachmentPublicUrl,
                caption: input.attachment?.caption ?? null,
              }
            : activePendingState.attachment;

      let execution;
      try {
        const executionPlan =
          shouldAutoPublishTelegramPlan(activePendingState.plan)
            ? {
                ...activePendingState.plan,
                publishRequested: true,
              }
            : activePendingState.plan;
        execution = await executeTelegramPlan({
          currentState,
          plan: executionPlan,
          attachment: executionAttachment,
          senderName: input.senderName,
          senderUsername: input.senderUsername ?? null,
          chatId: input.chatId,
        });
        } catch (error) {
          if (error instanceof Error && (
            error.message === "menu_item_missing_fields" ||
            error.message === "menu_remove_missing_fields" ||
            error.message === "notice_missing_fields" ||
            error.message === "notice_remove_missing_fields" ||
            error.message === "event_missing_fields" ||
            error.message === "event_remove_missing_fields" ||
            error.message === "public_message_missing_content" ||
            error.message === "public_message_invalid_channel"
          )) {
            const fallbackClarification = buildTelegramActionClarificationQuestion({
              plan: activePendingState.plan,
              attachmentPublicUrl: executionAttachment?.publicUrl ?? availableAttachmentPublicUrl,
            });
            if (fallbackClarification) {
              const fallbackPendingState: TelegramPendingState = {
                ...activePendingState,
                updatedAt: new Date().toISOString(),
                reason: "clarification",
                sourceReply: fallbackClarification,
                guidedContext: activePendingState.guidedContext ?? guidedContext,
              };
              await saveTelegramPendingState(input.chatId, fallbackPendingState);
              await saveTelegramMemory(input.chatId, activePendingState.plan.memorySummary || activePendingState.memorySummary || "", effectiveText, fallbackClarification);
              await createTelegramAlertSafe({
                alertType: "telegram_executor_reclarified",
                severity: "warn",
                title: "Telegram executivo pediu nova clarificacao",
                message: `O assistente executivo precisou pedir nova clarificacao apos uma tentativa de execucao. Motivo tecnico: ${error.message}.`,
                deliveryChannel: "telegram",
                payload: {
                  source: "telegram-executive",
                  chatId: input.chatId,
                  pendingReason: activePendingState.reason,
                  error: error.message,
                  sourceMessage: effectiveText,
                },
              });
              trace.warn("telegram_pending_state_reclarified", {
                pendingReason: activePendingState.reason,
                replyPreview: previewTelegramText(fallbackClarification),
                error: error.message,
                pendingStateSummary: buildTelegramPendingStateSummary(fallbackPendingState),
              });
              return {
                handled: true,
                actions: [],
                replyMessages: [{ kind: "text", text: fallbackClarification, replyToMessageId: input.messageId }],
                summary: activePendingState.plan.memorySummary || activePendingState.memorySummary,
                memorySummary: activePendingState.plan.memorySummary || activePendingState.memorySummary,
                contentChanged: false,
                published: false,
                traceId: trace.traceId,
                planSource: "rule",
                fallbackReason: null,
              };
            }
          }
          await createTelegramAlertSafe({
            alertType: "telegram_executor_error",
            severity: "danger",
            title: "Falha no executor do Telegram",
            message: error instanceof Error ? error.message : "Erro desconhecido no executor do Telegram.",
            deliveryChannel: "telegram",
            payload: {
              source: "telegram-executive",
              chatId: input.chatId,
              sourceMessage: effectiveText,
            },
          });
          throw error;
        }

        if (execution.contentChanged) {
          await saveTelegramContentAudit({
            chatId: input.chatId,
            senderName: input.senderName,
            actions: execution.actions,
            beforeState: currentState,
            afterState: execution.workingState,
            published: execution.published,
          });
        }

        const executionSummary = buildTelegramExecutionSummary(activePendingState.plan, execution.actions, operatorMode);
        const replyText =
          execution.published
            ? buildTelegramPublishSuccessReply(operatorMode, executionSummary)
            : operatorMode === "direct" && executionSummary
              ? `✅ Executado.\n${executionSummary}`
              : activePendingState.plan.reply.trim();
        if (replyText) {
          execution.replyMessages.unshift({
            kind: "text",
            text: replyText,
            parseMode: activePendingState.plan.replyFormat === "html" ? "HTML" : null,
            replyToMessageId: input.messageId,
          });
        }

        await finalizeTelegramTaskDraft({
          chatId: input.chatId,
          draftId: activePendingState.draftId,
          plan: activePendingState.plan,
          status: "completed",
          resultSummary: executionSummary || replyText,
        });
        await updateTelegramApprovalTaskStatus(activePendingState.approvalTaskId, "completed", executionSummary || replyText);
        await clearTelegramInteractionState(input.chatId, "resumed");
        await saveTelegramMemory(input.chatId, activePendingState.plan.memorySummary || activePendingState.memorySummary || "", effectiveText, replyText || activePendingState.sourceReply || "");

        trace.info("telegram_pending_state_resumed", {
          pendingReason: activePendingState.reason,
          actionCount: execution.actions.length,
          replyCount: execution.replyMessages.length,
          contentChanged: execution.contentChanged,
          published: execution.published,
        });

        return {
          handled: true,
          actions: execution.actions,
          replyMessages: execution.replyMessages,
          summary: activePendingState.plan.memorySummary || activePendingState.memorySummary,
          memorySummary: activePendingState.plan.memorySummary || activePendingState.memorySummary,
          contentChanged: execution.contentChanged,
          published: execution.published,
          traceId: trace.traceId,
          planSource: "rule",
          fallbackReason: null,
        };
      }

      const reply =
        activePendingState.sourceReply ||
        (activePendingState.reason === "approval"
          ? buildTelegramApprovalQuestion(activePendingState.plan, operatorMode)
          : buildTelegramConfirmationQuestion(activePendingState.plan, operatorMode)) ||
        "Você confirma a execução desta solicitação?";
      await saveTelegramMemory(input.chatId, activePendingState.memorySummary || activePendingState.plan.memorySummary, effectiveText, reply);
      trace.info("telegram_pending_state_waiting_confirmation", {
        pendingReason: activePendingState.reason,
        replyPreview: previewTelegramText(reply),
      });
      return {
        handled: true,
        actions: [],
        replyMessages: [{
          kind: "text",
          text: reply,
          replyToMessageId: input.messageId,
          replyMarkup: activePendingState.reason === "approval" ? buildTelegramApprovalReplyMarkup() : buildTelegramConfirmationReplyMarkup(),
        }],
        summary: activePendingState.memorySummary || activePendingState.plan.memorySummary,
        memorySummary: activePendingState.memorySummary || activePendingState.plan.memorySummary,
        contentChanged: false,
        published: false,
        traceId: trace.traceId,
        planSource: "rule",
        fallbackReason: null,
      };
    }
  }

  if (!pendingState && (matchesTelegramMenuCommand(effectiveText, "approve") || matchesTelegramMenuCommand(effectiveText, "reject"))) {
    const reply = buildTelegramNoPendingConfirmationReply();
    await saveTelegramMemory(input.chatId, memory.summary || "", effectiveText, reply);
    return {
      handled: true,
      actions: [],
      replyMessages: [{
        kind: "text",
        text: reply,
        replyToMessageId: input.messageId,
        replyMarkup: buildTelegramMainMenuKeyboard(),
      }],
      summary: memory.summary,
      memorySummary: memory.summary,
      contentChanged: false,
      published: false,
      traceId: trace.traceId,
      planSource: "rule",
      fallbackReason: null,
    };
  }

  const planResult = await planTelegramExecutiveMessage(
    {
      senderName: input.senderName,
      messageText: effectiveText,
      hasAttachment: Boolean(input.attachment && input.attachment.kind !== "none"),
      isConfirmationReply: isTelegramConfirmationReply(effectiveText),
      pendingAttachmentPublicUrl: availableAttachmentPublicUrl,
      contentSummary,
      recentContextSummary,
      memorySummary: memory.summary,
      pendingStateSummary,
    },
    trace
  );
  let plan = planResult.plan;
  plan = applyTelegramGuidedContextToPlan({
    plan,
    guidedContext,
    currentState,
    attachmentPublicUrl: availableAttachmentPublicUrl,
    messageText: effectiveText,
  });
  plan = applyTelegramPendingClarificationToPlan({
    plan,
    pendingState,
    messageText: effectiveText,
  });
  const menuClarification = buildTelegramActionClarificationQuestion({
    plan,
    attachmentPublicUrl: availableAttachmentPublicUrl,
  });
  if (menuClarification) {
    plan = {
      ...plan,
      needsClarification: true,
      clarificationQuestion: menuClarification,
    };
  }
  if (input.attachment?.kind === "photo" && !effectiveText && plan.needsClarification && !plan.actions.some(action => action.kind === "menu_upsert")) {
    plan = {
      ...plan,
      clarificationQuestion: buildTelegramPhotoIntakeQuestion(),
    };
  }
  trace.info("telegram_plan_resolved", {
    source: planResult.source,
    fallbackReason: planResult.fallbackReason,
    actionCount: plan.actions.length,
    needsClarification: plan.needsClarification,
  });

  const requiresConfirmation =
    plan.actions.some(action => action.kind !== "report") ||
    plan.publishRequested ||
    plan.discardRequested;

  if (requiresConfirmation && !(plan.needsClarification && plan.clarificationQuestion)) {
    const confirmationQuestion = buildTelegramConfirmationQuestion(plan, operatorMode);
    if (confirmationQuestion) {
      const pendingAttachment: TelegramExecutiveAttachment | null =
        attachmentPublicUrl
          ? {
              kind: input.attachment?.kind ?? "photo",
              fileId: input.attachment?.fileId ?? null,
              fileName: input.attachment?.fileName ?? null,
              mimeType: input.attachment?.mimeType ?? null,
              publicUrl: attachmentPublicUrl,
              caption: input.attachment?.caption ?? null,
            }
          : input.attachment?.kind !== "none"
            ? input.attachment ?? null
            : null;
      const draft = await upsertTelegramTaskDraft({
        chatId: input.chatId,
        draftId: pendingState?.draftId,
        plan,
        summary: plan.memorySummary,
        payload: {
          sourceMessage: effectiveText,
          guidedContext,
        },
      });

      await saveTelegramPendingState(input.chatId, {
        version: 1,
        status: "active",
        reason: "confirmation",
        draftId: draft.draftId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        sourceMessage: effectiveText,
        sourceReply: confirmationQuestion,
        memorySummary: plan.memorySummary,
        plan,
        attachment: pendingAttachment,
        guidedContext,
      });
      await saveTelegramMemory(input.chatId, plan.memorySummary, effectiveText, confirmationQuestion);
      trace.info("telegram_message_confirmation", {
        replyPreview: previewTelegramText(confirmationQuestion),
        confirmationAttachmentPublicUrl: pendingAttachment?.publicUrl ?? null,
        pendingStateSummary: buildTelegramPendingStateSummary({
          version: 1,
          status: "active",
          reason: "confirmation",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          sourceMessage: effectiveText,
          sourceReply: confirmationQuestion,
          memorySummary: plan.memorySummary,
          plan,
          attachment: pendingAttachment,
          guidedContext,
        }),
      });
        return {
          handled: true,
          actions: [],
          replyMessages: buildTelegramConfirmationReplyMessages(plan, pendingAttachment?.publicUrl ?? null, operatorMode).map(message => ({
            ...message,
            replyToMessageId: input.messageId,
          })),
        summary: plan.memorySummary,
        memorySummary: plan.memorySummary,
        contentChanged: false,
        published: false,
        traceId: trace.traceId,
        planSource: planResult.source,
        fallbackReason: planResult.fallbackReason,
      };
    }
  }

  let workingState = currentState;
  const beforeExecutionState = cloneSiteContentStateSnapshot(currentState);
  const actions: string[] = [];
  const replyMessages: TelegramExecutiveReplyMessage[] = [];
  let contentChanged = false;
  let published = false;
  let preservedPendingReply: string | null = null;
  let preservedPendingReplyMarkup: TelegramReplyMarkup | null = null;

  if (plan.needsClarification && plan.clarificationQuestion) {
    const reply = plan.clarificationQuestion.trim();
    const pendingAttachment: TelegramExecutiveAttachment | null =
      availableAttachmentPublicUrl
        ? {
            kind: input.attachment?.kind ?? "photo",
            fileId: input.attachment?.fileId ?? null,
            fileName: input.attachment?.fileName ?? null,
            mimeType: input.attachment?.mimeType ?? null,
            publicUrl: availableAttachmentPublicUrl,
            caption: input.attachment?.caption ?? null,
          }
        : input.attachment?.kind !== "none"
          ? input.attachment ?? null
          : null;
    const draft = await upsertTelegramTaskDraft({
      chatId: input.chatId,
      draftId: pendingState?.draftId,
      plan,
      summary: plan.memorySummary,
      payload: {
        sourceMessage: effectiveText,
        guidedContext,
      },
    });

    await saveTelegramPendingState(input.chatId, {
      version: 1,
      status: "active",
      reason: "clarification",
      draftId: draft.draftId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sourceMessage: effectiveText,
      sourceReply: reply,
      memorySummary: plan.memorySummary,
      plan,
      attachment: pendingAttachment,
      guidedContext,
    });
    await saveTelegramMemory(input.chatId, plan.memorySummary, effectiveText, reply);
    trace.info("telegram_message_clarification", {
      replyPreview: previewTelegramText(reply),
      pendingStateSummary: pendingStateSummary || buildTelegramPendingStateSummary({
        version: 1,
        status: "active",
        reason: "clarification",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        sourceMessage: effectiveText,
        sourceReply: reply,
        memorySummary: plan.memorySummary,
        plan,
        attachment: pendingAttachment,
        guidedContext,
      }),
    });
    return {
      handled: true,
      actions: [],
      replyMessages: [{ kind: "text", text: reply, replyToMessageId: input.messageId }],
      summary: plan.memorySummary,
      memorySummary: plan.memorySummary,
      contentChanged: false,
      published: false,
      traceId: trace.traceId,
      planSource: planResult.source,
      fallbackReason: planResult.fallbackReason,
    };
  }

  for (const action of plan.actions) {
    if (action.kind === "report") {
      const reportData = isRecord(action.data) ? action.data : {};
      const reportHtml = await buildDailyReport(input.chatId, asMaybeString(reportData.date));
      replyMessages.push({
        kind: "text",
        text: reportHtml,
        parseMode: "HTML",
        replyToMessageId: input.messageId,
      });
      actions.push("report");
      continue;
    }

    if (action.kind === "publish_draft") {
      workingState = publishDraftState(workingState, input.senderName, "telegram");
      contentChanged = true;
      published = true;
      actions.push("publish_draft");
      continue;
    }

    if (action.kind === "discard_draft") {
      workingState = discardDraftState(workingState);
      contentChanged = true;
      actions.push("discard_draft");
      continue;
    }

    if (action.kind === "task") {
      const title = asString(action.data.title, "Tarefa do Telegram");
      const description = asMaybeString(action.data.description) || asMaybeString(action.data.message) || title;
      await createTelegramTask({
        title,
        description,
        priority: asMaybeString(action.data.priority) || "normal",
        dueAt: asMaybeString(action.data.dueAt) || null,
        contact: {
          contactType: "telegram",
          name: input.senderName,
          role: "telegram",
          notes: description,
          metadata: {
            source: "telegram",
            chatId: input.chatId,
            senderUsername: input.senderUsername,
          },
        },
        payload: { source: "telegram-executive", ...action.data },
      });
      actions.push(`task:${title}`);
      continue;
    }

    if (action.kind === "public_message") {
      const channelCode = asString(action.data.channelCode || action.data.channel || "whatsapp", "whatsapp");
      if (!["whatsapp", "instagram", "site_chat"].includes(channelCode)) {
        throw new Error("public_message_invalid_channel");
      }

      const content = asString(action.data.content || action.data.message, "");
      if (!content) {
        throw new Error("public_message_missing_content");
      }

      const displayName = asString(action.data.displayName || action.data.name, input.senderName || "Contato");
      const phone = asMaybeString(action.data.phone);
      const email = asMaybeString(action.data.email);
      const externalId =
        asMaybeString(action.data.externalId) ||
        (phone ? `${channelCode}:${phone.replace(/\D+/g, "")}` : `${channelCode}:${slugify(displayName)}:${Date.now().toString(36)}`);

      const sent = await sendPublicOutboundMessage({
        channelCode: channelCode as "whatsapp" | "instagram" | "site_chat",
        displayName,
        phone,
        email,
        content,
        externalId,
        intent: asString(action.data.intent, "other") as "reservation" | "faq" | "event" | "location" | "hours" | "chef" | "other",
        metadata: isRecord(action.data.metadata) ? (action.data.metadata as Record<string, unknown>) : null,
        preferences: isRecord(action.data.preferences) ? (action.data.preferences as Record<string, string>) : null,
        conversationId: asMaybeString(action.data.conversationId),
        externalMessageId: asMaybeString(action.data.externalMessageId),
      });

      const deliveryState = sent && sent.message && typeof (sent.message as Record<string, unknown>).status === "string" ? String((sent.message as Record<string, unknown>).status) : null;
      const channelLabel = channelCode === "whatsapp" ? "WhatsApp" : channelCode === "instagram" ? "Instagram" : "site chat";
      actions.push(`public_message:${channelCode}:${displayName}`);
      replyMessages.push({
        kind: "text",
        text: deliveryState
          ? `Mensagem enviada via ${channelLabel} para ${displayName} (${deliveryState}).`
          : `Mensagem enviada via ${channelLabel} para ${displayName}.`,
        replyToMessageId: input.messageId,
      });
      continue;
    }

    if (action.kind === "menu_upsert") {
      const menu = asString(action.data.menu, "house");
      const categoryId = asMaybeString(action.data.categoryId) || slugify(asString(action.data.categoryLabel, "categoria"));
      const categoryLabel = asMaybeString(action.data.categoryLabel) || asString(action.data.categoryId, "Categoria");
      const itemName = asString(action.data.itemName || action.data.title || action.data.name, "");
      const description = asString(action.data.description, "");
      const imageUrl = asMaybeString(action.data.imageUrl) || attachmentPublicUrl;
      const sourceImageUrl = asMaybeString(action.data.sourceImageUrl) || imageUrl;
      const abv = asMaybeString(action.data.abv);
      const productUrl = asMaybeString(action.data.productUrl);

      if (menu === "brewery") {
        workingState = upsertDraftBreweryCard(workingState, {
          card: {
            id: asMaybeString(action.data.itemId) || null,
            title: itemName,
            description,
            abv: abv || "0%",
            image: imageUrl || "",
            productUrl,
          },
          matchByIdOrTitle: asMaybeString(action.data.matchBy) || itemName,
        });
        contentChanged = true;
        actions.push(`brewery:${itemName}`);
        if (imageUrl) {
          replyMessages.push({
            kind: "photo",
            photo: buildMenuMediaAbsoluteUrl(imageUrl),
            caption: `<b>${escapeHtml(itemName)}</b>\n${escapeHtml(description)}`,
            parseMode: "HTML",
            replyToMessageId: input.messageId,
          });
        }
      } else {
        workingState = upsertDraftMenuItem(workingState, {
          categoryId,
          categoryLabel,
          item: {
            id: asMaybeString(action.data.itemId) || null,
            name: itemName,
            desc: description,
            image: imageUrl || null,
            sourceImage: sourceImageUrl || imageUrl || null,
          },
          matchByIdOrName: asMaybeString(action.data.matchBy) || itemName,
        });
        contentChanged = true;
        actions.push(`house:${categoryId}:${itemName}`);
        if (imageUrl) {
          replyMessages.push({
            kind: "photo",
            photo: buildMenuMediaAbsoluteUrl(imageUrl),
            caption: `<b>${escapeHtml(itemName)}</b>\n${escapeHtml(description)}`,
            parseMode: "HTML",
            replyToMessageId: input.messageId,
          });
        }
      }
      continue;
    }

    if (action.kind === "menu_remove") {
      const menu = asString(action.data.menu, "house");
      const target = asMaybeString(action.data.matchBy) || asMaybeString(action.data.title) || asMaybeString(action.data.itemName);
      if (!target) {
        throw new Error("menu_remove_missing_fields");
      }
      if (menu === "brewery") {
        workingState = removeDraftBreweryCard(workingState, { matchByIdOrTitle: target });
      } else {
        const categoryId = asMaybeString(action.data.categoryId) || slugify(asString(action.data.categoryLabel, ""));
        workingState = removeDraftMenuItem(workingState, {
          categoryId,
          matchByIdOrName: target,
        });
      }
      contentChanged = true;
      actions.push(`remove:${menu}`);
      continue;
    }

    if (action.kind === "notice_upsert") {
      const title = asString(action.data.title, "");
      const message = asString(action.data.message, "");
      const notice = {
        id: asMaybeString(action.data.id) || buildNoticeId(title),
        title,
        message,
        level: asString(action.data.level, "info") as "info" | "success" | "warning" | "danger",
        active: asBoolean(action.data.active, true),
      };
      workingState = upsertDraftNotice(workingState, notice);
      contentChanged = true;
      actions.push(`notice:${title}`);
      continue;
    }

    if (action.kind === "notice_remove") {
      const target = asMaybeString(action.data.id) || asMaybeString(action.data.noticeId) || asMaybeString(action.data.matchBy);
      if (!target) {
        throw new Error("notice_remove_missing_fields");
      }
      workingState = removeDraftNotice(workingState, target);
      contentChanged = true;
      actions.push("notice_remove");
      continue;
    }

    if (action.kind === "hours_upsert") {
      const date = asString(action.data.date, "");
      const override: SiteHoursOverride = {
        id: asMaybeString(action.data.id) || buildHoursOverrideId(date, asMaybeString(action.data.label)),
        date,
        openTime: asString(action.data.openTime, "00:00"),
        closeTime: asString(action.data.closeTime, "00:00"),
        closed: asBoolean(action.data.closed, false),
        label: asMaybeString(action.data.label),
        notes: asMaybeString(action.data.notes),
        active: asBoolean(action.data.active, true),
      };
      workingState = upsertDraftHoursOverride(workingState, override);
      contentChanged = true;
      actions.push(`hours:${date}`);
      continue;
    }

    if (action.kind === "hours_remove") {
      workingState = removeDraftHoursOverride(workingState, asString(action.data.id || action.data.overrideId || action.data.date, ""));
      contentChanged = true;
      actions.push("hours_remove");
      continue;
    }

    if (action.kind === "event_upsert") {
      const title = asString(action.data.title, "");
      const eventDate = asString(action.data.eventDate || action.data.date, "");
      const houseKey = asMaybeString(action.data.houseKey);
      const notes = asMaybeString(action.data.notes);
      if (!title || !eventDate) {
        throw new Error("event_missing_fields");
      }

      const existingId = asMaybeString(action.data.id);
      if (existingId) {
        await db.update(schema.restaurantEvents).set({
          title,
          eventDate,
          houseKey,
          notes,
          updatedAt: new Date(),
        }).where(eq(schema.restaurantEvents.id, existingId));
      } else {
        await db.insert(schema.restaurantEvents).values({
          title,
          eventDate,
          houseKey,
          notes,
        });
      }

      actions.push(`event:${title}`);
      continue;
    }

    if (action.kind === "event_remove") {
      const id = asMaybeString(action.data.id);
      const title = asMaybeString(action.data.title);
      if (!id && !title) {
        throw new Error("event_remove_missing_fields");
      }
      if (id) {
        await db.delete(schema.restaurantEvents).where(eq(schema.restaurantEvents.id, id));
      } else if (title) {
        await db.delete(schema.restaurantEvents).where(or(eq(schema.restaurantEvents.title, title), like(schema.restaurantEvents.title, `%${title}%`)));
      }
      actions.push("event_remove");
      continue;
    }
  }

  if (plan.publishRequested) {
    workingState = publishDraftState(workingState, input.senderName, "telegram");
    contentChanged = true;
    published = true;
    actions.push("publish");
  }

  if (plan.discardRequested) {
    workingState = discardDraftState(workingState);
    contentChanged = true;
    actions.push("discard");
  }

  if (contentChanged) {
    await saveSiteContentState(workingState);
    await saveTelegramContentAudit({
      chatId: input.chatId,
      senderName: input.senderName,
      actions,
      beforeState: beforeExecutionState,
      afterState: workingState,
      published,
    });
  }

  const executionSummary = buildTelegramExecutionSummary(plan, actions, operatorMode);
  const pendingResolved = hasTelegramPlanResolution(plan) || actions.length > 0 || contentChanged || published;
  if (pendingState && !plan.needsClarification && pendingResolved) {
    await finalizeTelegramTaskDraft({
      chatId: input.chatId,
      draftId: pendingState.draftId,
      plan,
      status: "completed",
      resultSummary: executionSummary || plan.reply,
    });
    await updateTelegramApprovalTaskStatus(pendingState.approvalTaskId, "completed", executionSummary || plan.reply);
    await clearTelegramInteractionState(input.chatId, "completed");
    trace.info("telegram_pending_state_cleared", {
      pendingReason: pendingState.reason,
      resolvedBy: planResult.source,
      actionCount: actions.length,
      contentChanged,
      published,
    });
  } else if (pendingState && !plan.needsClarification && !pendingResolved) {
    await createTelegramAlertSafe({
      alertType: "telegram_executor_pending_preserved",
      severity: "warn",
      title: "Pendencia do Telegram preservada para revisao",
      message: "O executor do Telegram terminou sem clarificacao nova e sem acao real. A pendencia foi mantida para evitar perda de contexto.",
      deliveryChannel: "telegram",
      payload: {
        source: "telegram-executive",
        chatId: input.chatId,
        pendingReason: pendingState.reason,
        sourceMessage: effectiveText,
        plannerReply: plan.reply,
      },
    });
    trace.warn("telegram_pending_state_preserved", {
      pendingReason: pendingState.reason,
      resolvedBy: planResult.source,
      replyPreview: previewTelegramText(plan.reply),
    });
    if (pendingState.reason === "approval") {
      preservedPendingReply =
        pendingState.sourceReply?.trim() ||
        buildTelegramApprovalQuestion(pendingState.plan, operatorMode) ||
        "Ainda preciso da sua aprovação para continuar.";
      preservedPendingReplyMarkup = buildTelegramApprovalReplyMarkup();
    } else if (pendingState.reason === "confirmation") {
      preservedPendingReply =
        pendingState.sourceReply?.trim() ||
        buildTelegramConfirmationQuestion(pendingState.plan, operatorMode) ||
        "Ainda preciso da sua confirmação para continuar.";
      preservedPendingReplyMarkup = buildTelegramConfirmationReplyMarkup();
    } else {
      preservedPendingReply =
        pendingState.sourceReply?.trim() ||
        buildTelegramActionClarificationQuestion({
          plan: pendingState.plan,
          attachmentPublicUrl: pendingState.attachment?.publicUrl ?? availableAttachmentPublicUrl,
        }) ||
        "Ainda preciso que você complete a informação pendente para eu continuar.";
      preservedPendingReplyMarkup = buildReplyKeyboard([["Cancelar"], [TELEGRAM_MENU_MAIN]]);
    }
  }

  const inputFold = foldTelegramText(effectiveText);
  let replyText =
    preservedPendingReply
      ? preservedPendingReply
      : published
      ? buildTelegramPublishSuccessReply(operatorMode, executionSummary)
      : operatorMode === "direct" && executionSummary
        ? `✅ Executado.\n${executionSummary}`
        : plan.reply.trim();
  const replyFold = foldTelegramText(replyText);
  if (replyText && inputFold && replyFold === inputFold) {
    trace.warn("telegram_reply_echo_detected", {
      inputPreview: previewTelegramText(effectiveText),
      replyPreview: previewTelegramText(replyText),
      source: planResult.source,
      fallbackReason: planResult.fallbackReason,
    });
    replyText = buildTelegramFallbackReply(effectiveText);
  }

  if (replyText) {
    replyMessages.unshift({
      kind: "text",
      text: replyText,
      parseMode: plan.replyFormat === "html" ? "HTML" : null,
      replyToMessageId: input.messageId,
      replyMarkup: preservedPendingReplyMarkup,
    });
  }

  const summary = plan.memorySummary.trim() || null;
  await saveTelegramMemory(input.chatId, summary || "", effectiveText, replyText);

  trace.info("telegram_message_completed", {
    planSource: planResult.source,
    fallbackReason: planResult.fallbackReason,
    actions,
    replyCount: replyMessages.length,
    contentChanged,
    published,
  });

  return {
    handled: true,
    actions,
    replyMessages,
    summary,
    memorySummary: summary,
    contentChanged,
    published,
    traceId: trace.traceId,
    planSource: planResult.source,
    fallbackReason: planResult.fallbackReason,
  };
}
