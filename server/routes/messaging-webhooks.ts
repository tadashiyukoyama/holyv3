import { Router } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "../db";
import { ingestPublicMessage, ingestTelegramEvent } from "../messaging/service";
import { enqueuePublicInboundMessage, flushPublicInboundMessageQueueSoon } from "../messaging/publicInboundQueue";
import {
  enrichInstagramWebhookMessages,
  isMetaWebhookPayload,
  parseMetaWebhookMessages,
  resolveMetaWebhookConfig,
  summarizeMetaWebhookPayload,
  verifyMetaWebhookChallenge,
  verifyMetaWebhookSignature,
} from "../messaging/meta";
import {
  isWhatsAppWebhookPayload,
  parseWhatsAppWebhookMessages,
  resolveWhatsAppWebhookConfig,
  verifyWhatsAppWebhookChallenge,
  verifyWhatsAppWebhookSignature,
} from "../modules/channels/whatsapp";
import {
  buildInstagramExternalId,
  normalizeInstagramInstanceConfig,
  resolveInstagramInstance,
} from "../messaging/instagramInstances";
import {
  getTelegramWebhookChatId,
  resolveTelegramRuntimeConfig,
  sendTelegramMessage,
  sendTelegramPhoto,
  type TelegramWebhookMessage,
} from "../messaging/telegram";
import { buildTelegramMainMenuKeyboard, handleTelegramExecutiveMessage } from "../messaging/telegramAssistant";
import { createTelegramTrace } from "../messaging/telegramTrace";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isTelegramNativeMessageCandidate(value: unknown): value is TelegramWebhookMessage {
  if (!isRecord(value)) return false;
  if (typeof value.message_id !== "number") return false;
  if (!isRecord(value.chat)) return false;
  return typeof value.chat.id === "number" || typeof value.chat.id === "string";
}

async function loadSettingsMap() {
  const rows = await db.select().from(schema.settings);
  return Object.fromEntries(rows.map(row => [row.key, row.value ?? ""]));
}

async function requireWebhookSecret(
  req: { get(name: string): string | undefined },
  channelCode: string,
  settingsInput?: Record<string, string | undefined>
) {
  const settings = settingsInput ?? (await loadSettingsMap());
  const presented =
    channelCode === "telegram"
      ? req.get("x-telegram-bot-api-secret-token")?.trim() || req.get("x-holywater-ingest-secret")?.trim() || ""
      : req.get("x-holywater-ingest-secret")?.trim() || req.get("x-holywater-webhook-secret")?.trim() || "";
  const expected =
    channelCode === "telegram"
      ? resolveTelegramRuntimeConfig(settings).webhookSecret
      : settings[`${channelCode}_webhook_secret`]?.trim() ||
        settings.webhook_ingest_secret?.trim() ||
        process.env.WEBHOOK_INGEST_SECRET?.trim() ||
        "";

  if (!expected) {
    return { ok: false as const, status: 503, error: "webhook_secret_not_configured" };
  }

  if (!presented || presented !== expected) {
    const forwardedFor = req.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    console.warn("[webhook] invalid secret attempt", {
      channelCode,
      ip: forwardedFor,
      path: req.get("x-original-uri") || req.get("x-forwarded-uri") || "unknown",
    });
    return { ok: false as const, status: 401, error: "invalid_webhook_secret" };
  }

  return { ok: true as const };
}

const PublicWebhookSchema = z.object({
  externalId: z.string().trim().min(1),
  displayName: z.string().trim().min(1),
  phone: z.string().trim().optional().nullable(),
  email: z.string().trim().optional().nullable(),
  message: z.string().min(1),
  intent: z.enum(["reservation", "faq", "event", "location", "hours", "chef", "other"]).optional(),
  partySize: z.number().int().positive().optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
  preferences: z.record(z.string(), z.string()).optional().nullable(),
});

const TelegramWebhookSchema = z
  .object({
    type: z.enum(["alert", "task", "document", "contact", "note"]),
    title: z.string().optional(),
    message: z.string().optional(),
    taskType: z.string().optional(),
    severity: z.string().optional(),
    priority: z.string().optional(),
    dueAt: z.coerce.date().optional().nullable(),
    payload: z.record(z.string(), z.unknown()).optional().nullable(),
    contact: z
      .object({
        contactType: z.string().optional(),
        name: z.string().min(1),
        company: z.string().optional().nullable(),
        role: z.string().optional().nullable(),
        phone: z.string().optional().nullable(),
        email: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
        metadata: z.record(z.string(), z.unknown()).optional().nullable(),
      })
      .optional()
      .nullable(),
    document: z
      .object({
        title: z.string().min(1),
        category: z.string().optional(),
        description: z.string().optional().nullable(),
        fileName: z.string().optional().nullable(),
        storagePath: z.string().optional().nullable(),
        tags: z.array(z.string()).optional().nullable(),
        contactId: z.string().optional().nullable(),
      })
      .optional()
      .nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.type === "document" && !value.document) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["document"], message: "document_required" });
    }

    if (value.type === "contact" && !value.contact) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["contact"], message: "contact_required" });
    }
  });

function normalizeChannelCode(raw: string) {
  return raw.trim().toLowerCase().replace(/-/g, "_");
}

function getRawRequestBody(req: { rawBody?: string }) {
  return req.rawBody ?? "";
}

function isMetaChannel(channelCode: string) {
  return channelCode === "whatsapp" || channelCode === "instagram";
}

export function messagingWebhookRouter() {
  const r = Router();

  r.get("/:channelCode", async (req, res) => {
    const channelCode = normalizeChannelCode(req.params.channelCode);
    if (!isMetaChannel(channelCode)) {
      return res.status(404).json({ error: "unsupported_channel" });
    }

    const settings = await loadSettingsMap();
    const verification =
      channelCode === "whatsapp"
        ? verifyWhatsAppWebhookChallenge(req.query as Record<string, unknown>, resolveWhatsAppWebhookConfig(settings).verifyToken)
        : verifyMetaWebhookChallenge(req.query as Record<string, unknown>, resolveMetaWebhookConfig(settings, "instagram").verifyToken);
    if (!verification.ok || !verification.challenge) {
      return res.status(verification.error === "webhook_secret_not_configured" ? 503 : 403).json({ error: verification.error });
    }

    return res.status(200).send(verification.challenge);
  });

  r.post("/telegram", async (req, res) => {
    const settings = await loadSettingsMap();
    const trace = createTelegramTrace({ updateId: typeof req.body?.update_id === "number" ? req.body.update_id : null });
    res.setHeader("x-telegram-trace-id", trace.traceId);
    const secretCheck = await requireWebhookSecret(req, "telegram", settings);
    if (!secretCheck.ok) {
      trace.warn("telegram_webhook_rejected", {
        reason: secretCheck.error,
      });
      return res.status(secretCheck.status).json({ error: secretCheck.error, traceId: trace.traceId });
    }

    const telegramConfig = resolveTelegramRuntimeConfig(settings);
    const webhookChatId = getTelegramWebhookChatId(req.body);
    const nativeMessage =
      isTelegramNativeMessageCandidate(req.body?.message)
        ? req.body.message
        : isTelegramNativeMessageCandidate(req.body?.edited_message)
          ? req.body.edited_message
          : isTelegramNativeMessageCandidate(req.body?.channel_post)
            ? req.body.channel_post
            : null;
    if (nativeMessage) {
      trace.info("telegram_webhook_received", {
        bodyKind: req.body?.message ? "message" : req.body?.edited_message ? "edited_message" : "channel_post",
        chatId: webhookChatId || String(nativeMessage.chat.id),
        messageId: nativeMessage.message_id,
        attachmentKind: nativeMessage.photo?.length
          ? "photo"
          : nativeMessage.document
            ? "document"
            : nativeMessage.voice
              ? "voice"
              : nativeMessage.audio
                ? "audio"
                : "none",
      });

      if (telegramConfig.chatIds.length && webhookChatId && !telegramConfig.chatIds.includes(webhookChatId)) {
        trace.info("telegram_webhook_ignored", {
          reason: "chat_mismatch",
          configuredChatId: telegramConfig.chatIds.join(","),
          webhookChatId,
        });
        return res.json({ ok: true, ignored: "chat_mismatch" });
      }

      const messageText = typeof nativeMessage.text === "string" && nativeMessage.text.trim()
        ? nativeMessage.text.trim()
        : typeof nativeMessage.caption === "string"
          ? nativeMessage.caption.trim()
          : "";
      const senderName =
        [nativeMessage.from?.first_name, nativeMessage.from?.last_name].filter(Boolean).join(" ").trim() ||
        nativeMessage.from?.username ||
        "Assistente Telegram";

      const attachment =
        nativeMessage.photo?.length
          ? {
              kind: "photo" as const,
              fileId: nativeMessage.photo[nativeMessage.photo.length - 1]?.file_id ?? null,
              fileName: nativeMessage.caption ? nativeMessage.caption.slice(0, 64) : "telegram-photo.jpg",
              mimeType: "image/jpeg",
              caption: nativeMessage.caption ?? null,
            }
          : nativeMessage.document
            ? {
                kind: "document" as const,
                fileId: nativeMessage.document.file_id ?? null,
                fileName: nativeMessage.document.file_name ?? "telegram-document",
                mimeType: nativeMessage.document.mime_type ?? null,
                caption: nativeMessage.caption ?? null,
              }
            : nativeMessage.voice
              ? {
                  kind: "voice" as const,
                  fileId: nativeMessage.voice.file_id ?? null,
                  fileName: "telegram-voice.ogg",
                  mimeType: nativeMessage.voice.mime_type ?? "audio/ogg",
                  caption: nativeMessage.caption ?? null,
                }
              : nativeMessage.audio
                ? {
                    kind: "audio" as const,
                    fileId: nativeMessage.audio.file_id ?? null,
                    fileName: nativeMessage.audio.file_name ?? "telegram-audio",
                    mimeType: nativeMessage.audio.mime_type ?? null,
                    caption: nativeMessage.caption ?? null,
                  }
                : { kind: "none" as const };

      try {
        const result = await handleTelegramExecutiveMessage({
          chatId: webhookChatId || String(nativeMessage.chat.id),
          messageId: nativeMessage.message_id,
          senderName,
          senderUsername: nativeMessage.from?.username ?? null,
          text: messageText,
          telegramConfig,
          attachment,
          traceId: trace.traceId,
        });

        for (const reply of result.replyMessages) {
          if (reply.kind === "photo") {
            await sendTelegramPhoto(telegramConfig.botToken, webhookChatId || String(nativeMessage.chat.id), reply.photo, {
              caption: reply.caption ?? null,
              parseMode: reply.parseMode ?? null,
              replyToMessageId: reply.replyToMessageId ?? nativeMessage.message_id,
              disableNotification: reply.disableNotification ?? false,
              replyMarkup: reply.replyMarkup ?? null,
            }).catch(error => {
              trace.warn("telegram_reply_photo_failed", {
                error: error instanceof Error ? error.message : String(error),
              });
            });
            continue;
          }

          await sendTelegramMessage(telegramConfig.botToken, webhookChatId || String(nativeMessage.chat.id), reply.text, {
            parseMode: reply.parseMode ?? null,
            replyToMessageId: reply.replyToMessageId ?? nativeMessage.message_id,
            disableNotification: reply.disableNotification ?? false,
            replyMarkup: reply.replyMarkup ?? buildTelegramMainMenuKeyboard(),
          }).catch(error => {
            trace.warn("telegram_reply_failed", {
              error: error instanceof Error ? error.message : String(error),
            });
          });
        }

        trace.info("telegram_webhook_completed", {
          resultActions: result.actions,
          replyCount: result.replyMessages.length,
          contentChanged: result.contentChanged,
          published: result.published,
          planSource: result.planSource,
          fallbackReason: result.fallbackReason,
        });

        return res.json({ ok: true, traceId: trace.traceId, result });
      } catch (error) {
        trace.error("telegram_webhook_failed", {
          error: error instanceof Error ? error.message : String(error),
        });
        return res.status(500).json({ error: "telegram_webhook_failed", traceId: trace.traceId });
      }
    }

    const body = TelegramWebhookSchema.safeParse(req.body);
    if (!body.success) {
      trace.warn("telegram_legacy_invalid_body", {
        issues: body.error.issues.map(issue => issue.message),
      });
      return res.status(400).json({ error: "invalid_body", issues: body.error.issues, traceId: trace.traceId });
    }

    const result = await ingestTelegramEvent(body.data);
    trace.info("telegram_legacy_event_ingested", {
      type: body.data.type,
    });
    return res.json({ ok: true, traceId: trace.traceId, result });
  });

  r.post("/:channelCode", async (req, res) => {
    try {
      const channelCode = normalizeChannelCode(req.params.channelCode);
      if (channelCode === "telegram") {
        return res.status(400).json({ error: "telegram_uses_separate_endpoint" });
      }

      if (channelCode !== "whatsapp" && channelCode !== "instagram" && channelCode !== "site_chat") {
        return res.status(400).json({ error: "unsupported_channel" });
      }

      if (
        isMetaChannel(channelCode) &&
        (channelCode === "whatsapp" ? isWhatsAppWebhookPayload(req.body) : isMetaWebhookPayload("instagram", req.body))
      ) {
        const settings = await loadSettingsMap();
        const metaConfig =
          channelCode === "whatsapp"
            ? resolveWhatsAppWebhookConfig(settings)
            : resolveMetaWebhookConfig(settings, "instagram");
        const signatureCheck =
          channelCode === "whatsapp"
            ? verifyWhatsAppWebhookSignature(
                getRawRequestBody(req as { rawBody?: string }),
                req.get("x-hub-signature-256")?.trim() || undefined,
                metaConfig.appSecret
              )
            : verifyMetaWebhookSignature(
                getRawRequestBody(req as { rawBody?: string }),
                req.get("x-hub-signature-256")?.trim() || undefined,
                metaConfig.appSecret
              );

        if (!signatureCheck.ok) {
          console.warn("[webhook] meta signature rejected", {
            channelCode,
            reason: signatureCheck.error,
          });
          if (!signatureCheck.skipped) {
            return res.status(401).json({ error: signatureCheck.error });
          }
        }

        let normalizedMessages =
          channelCode === "whatsapp"
            ? parseWhatsAppWebhookMessages(req.body)
            : parseMetaWebhookMessages("instagram", req.body);
        if (channelCode === "instagram") {
          const instagramChannelRows = await db
            .select()
            .from(schema.messagingChannels)
            .where(eq(schema.messagingChannels.code, "instagram"))
            .limit(1);
          const instagramChannel = instagramChannelRows[0] ?? null;
          const instagramInstances = normalizeInstagramInstanceConfig(
            (instagramChannel?.config ?? null) as Record<string, unknown> | null,
            settings
          );

          const enrichedMessages: typeof normalizedMessages = [];
          for (const message of normalizedMessages) {
            const resolvedInstance =
              resolveInstagramInstance(instagramInstances, {
                instanceKey: typeof message.metadata?.instagramInstanceKey === "string" ? message.metadata.instagramInstanceKey : null,
                houseKey: typeof message.metadata?.instagramHouseKey === "string" ? message.metadata.instagramHouseKey : null,
                recipientId: typeof message.metadata?.recipientId === "string" ? message.metadata.recipientId : null,
                entryId: typeof message.metadata?.entryId === "string" ? message.metadata.entryId : null,
                senderUsername: typeof message.metadata?.senderUsername === "string" ? message.metadata.senderUsername : null,
              }) ??
              instagramInstances.instances.find(instance => instance.instanceKey === instagramInstances.defaultInstanceKey) ??
              instagramInstances.instances[0] ??
              null;

            const enriched = await enrichInstagramWebhookMessages([message], resolvedInstance?.accessToken ?? settings.instagram_access_token);
            const nextMessage = enriched[0] ?? message;
            const senderId =
              typeof nextMessage.metadata?.senderId === "string" && nextMessage.metadata.senderId.trim()
                ? nextMessage.metadata.senderId.trim()
                : nextMessage.externalId;
            const externalId = buildInstagramExternalId(resolvedInstance, senderId);

            enrichedMessages.push({
              ...nextMessage,
              externalId: externalId || nextMessage.externalId,
              metadata: {
                ...(nextMessage.metadata ?? {}),
                instagramInstanceKey: resolvedInstance?.instanceKey ?? null,
                instagramHouseKey: resolvedInstance?.houseKey ?? null,
                instagramBusinessAccountId: resolvedInstance?.businessAccountId ?? null,
                instagramSenderId: senderId || null,
                instagramExternalId: externalId || nextMessage.externalId,
              },
            });
          }

          normalizedMessages = enrichedMessages;
        }
        if (!normalizedMessages.length) {
          if (channelCode === "instagram") {
            const rawBody = getRawRequestBody(req as { rawBody?: string });
            console.info("[webhook] instagram unmapped payload", {
              summary: summarizeMetaWebhookPayload(req.body),
              rawBodyLength: rawBody ? rawBody.length : 0,
            });
          }
          return res.json({ ok: true, ignored: "no_messages" });
        }

        const result: unknown[] = [];
        for (const message of normalizedMessages) {
          const queued = await enqueuePublicInboundMessage({
            channelCode: channelCode as "whatsapp" | "instagram",
            ...message,
          });
          result.push({ queued: true, outboxId: queued?.id ?? null, messageId: message.messageId });
        }
        flushPublicInboundMessageQueueSoon(Math.min(10, normalizedMessages.length));

        return res.json({ ok: true, meta: true, queued: true, count: result.length, result });
      }

      const secretCheck = await requireWebhookSecret(req, channelCode);
      if (!secretCheck.ok) return res.status(secretCheck.status).json({ error: secretCheck.error });

      const body = PublicWebhookSchema.safeParse(req.body);
      if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

      const result = await ingestPublicMessage({
        channelCode: channelCode as "whatsapp" | "instagram" | "site_chat",
        externalId: body.data.externalId,
        displayName: body.data.displayName,
        phone: body.data.phone ?? null,
        email: body.data.email ?? null,
        message: body.data.message,
        intent: body.data.intent,
        partySize: body.data.partySize ?? null,
        metadata: body.data.metadata ?? null,
        preferences: body.data.preferences ?? null,
      });

      return res.json({ ok: true, result });
    } catch (error) {
      console.error("[webhook] messaging webhook failed", {
        channelCode: req.params.channelCode,
        error,
      });
      return res.status(500).json({ ok: false, error: "webhook_processing_failed" });
    }
  });

  return r;
}
