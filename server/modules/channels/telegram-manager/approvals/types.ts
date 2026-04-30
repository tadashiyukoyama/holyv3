import type { TelegramReplyMarkup } from "../../../../messaging/telegram";

export type TelegramOperatorMode = "full" | "direct";

export type TelegramAssistantAction =
  | { kind: "menu_upsert"; data: Record<string, unknown> }
  | { kind: "menu_remove"; data: Record<string, unknown> }
  | { kind: "notice_upsert"; data: Record<string, unknown> }
  | { kind: "notice_remove"; data: Record<string, unknown> }
  | { kind: "hours_upsert"; data: Record<string, unknown> }
  | { kind: "hours_remove"; data: Record<string, unknown> }
  | { kind: "event_upsert"; data: Record<string, unknown> }
  | { kind: "event_remove"; data: Record<string, unknown> }
  | { kind: "publish_draft"; data: Record<string, unknown> }
  | { kind: "discard_draft"; data: Record<string, unknown> }
  | { kind: "report"; data: Record<string, unknown> }
  | { kind: "task"; data: Record<string, unknown> }
  | { kind: "public_message"; data: Record<string, unknown> };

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

export type TelegramExecutivePlan = {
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

export type TelegramGuidedContext =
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

export type TelegramPendingState = {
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

export type TelegramClearedState = {
  version: 1;
  status: "cleared";
  updatedAt: string;
  reason: string;
};
