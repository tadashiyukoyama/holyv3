import { buildMenuMediaAbsoluteUrl, saveMenuMediaFile } from "../../../../content/menuMedia";
import { getTelegramFile, type TelegramRuntimeConfig } from "../../../../messaging/telegram";
import { getOpenAIConfig } from "../../../../modules/settings/openaiRuntime";
import type { TelegramTrace } from "../../../../messaging/telegramTrace";
import { escapeHtml } from "../formatting";

export type TelegramExecutiveAttachmentInput = {
  kind: "photo" | "document" | "voice" | "audio" | "none";
  fileId?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  publicUrl?: string | null;
  caption?: string | null;
};

export type TelegramExecutiveAttachmentResolution = {
  effectiveText: string;
  attachmentPublicUrl: string | null;
};

type TelegramAttachmentTrace = Pick<TelegramTrace, "info" | "warn">;

async function transcribeTelegramAudio(input: {
  botToken: string;
  fileId: string;
  prompt?: string | null;
}) {
  const { apiKey } = getOpenAIConfig();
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

export async function resolveTelegramExecutiveAttachment(input: {
  telegramConfig: TelegramRuntimeConfig;
  attachment?: TelegramExecutiveAttachmentInput | null;
  messageText: string;
  trace?: TelegramAttachmentTrace | null;
}): Promise<TelegramExecutiveAttachmentResolution> {
  let effectiveText = input.messageText.trim();
  let attachmentPublicUrl: string | null = input.attachment?.publicUrl ?? null;

  if ((!attachmentPublicUrl || !input.attachment?.publicUrl) && input.attachment && input.attachment.fileId && input.attachment.kind !== "none") {
    if (input.attachment.kind === "voice" || input.attachment.kind === "audio") {
      const transcript = await transcribeTelegramAudio({
        botToken: input.telegramConfig.botToken,
        fileId: input.attachment.fileId,
        prompt: effectiveText || input.attachment.caption || undefined,
      });
      if (transcript) {
        effectiveText = `${effectiveText ? `${effectiveText}\n` : ""}${transcript}`.trim();
        input.trace?.info("telegram_attachment_transcribed", {
          attachmentKind: input.attachment.kind,
          transcriptPreview: transcript.slice(0, 160),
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
        input.trace?.info("telegram_attachment_saved", {
          attachmentKind: input.attachment.kind,
          publicUrl: attachmentPublicUrl,
        });
      } else {
        input.trace?.warn("telegram_attachment_download_failed", {
          attachmentKind: input.attachment.kind,
          status: downloaded.status,
          description: downloaded.description,
        });
      }
    }
  }

  return {
    effectiveText,
    attachmentPublicUrl,
  };
}

export function buildTelegramMenuMediaReply(input: {
  imageUrl: string;
  title: string;
  description: string;
  replyToMessageId?: number | null;
}) {
  return {
    kind: "photo" as const,
    photo: buildMenuMediaAbsoluteUrl(input.imageUrl),
    caption: `<b>${escapeHtml(input.title)}</b>\n${escapeHtml(input.description)}`,
    parseMode: "HTML" as const,
    replyToMessageId: input.replyToMessageId ?? null,
  };
}
