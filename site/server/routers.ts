import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  createHolywaterPublicReservation,
  HolywaterApiError,
  getHolywaterLoginUrl,
  getHolywaterRealtimeUrl,
  type HolywaterSiteSnapshot,
  getHolywaterSiteSnapshot,
  sendHolywaterPublicChat,
} from "./holywater";
import {
  getOrCreateSession,
  saveMessage,
  getSessionMessages,
  getAllReservations,
  updateReservationStatus,
  getSetting,
  setSetting,
  getAllSettings,
  getAllSessions,
  getAllMessages,
  updateSessionInfo,
} from "./db";
const CHAT_INTENTS = ["reservation", "faq", "event", "location", "hours", "chef", "other"] as const;
const PUBLIC_SITE_PHONE_FIXES = {
  jundiai: {
    digits: "11911111197",
    display: "(11) 91111-1197",
  },
  scs: {
    digits: "11914211434",
    display: "(11) 91421-1434",
  },
} as const;

function formatPhoneUrl(phoneDigits: string) {
  return `https://api.whatsapp.com/send?phone=55${phoneDigits.replace(/\D+/g, "")}`;
}

function normalizeSiteSnapshot(snapshot: HolywaterSiteSnapshot): HolywaterSiteSnapshot {
  const normalizedHouses = snapshot.site.houses?.map((house) => {
    const fix = house.key === "jundiai" ? PUBLIC_SITE_PHONE_FIXES.jundiai : house.key === "scs" ? PUBLIC_SITE_PHONE_FIXES.scs : null;
    if (!fix) return house;

    return {
      ...house,
      whatsappDigits: fix.digits,
      phoneDisplay: fix.display,
      whatsappUrl: formatPhoneUrl(fix.digits),
    };
  });

  return {
    ...snapshot,
    site: {
      ...snapshot.site,
      whatsapp: {
        ...snapshot.site.whatsapp,
        phoneDigits: PUBLIC_SITE_PHONE_FIXES.jundiai.digits,
        display: PUBLIC_SITE_PHONE_FIXES.jundiai.display,
        url: formatPhoneUrl(PUBLIC_SITE_PHONE_FIXES.jundiai.digits),
      },
      houses: normalizedHouses,
    },
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────


// ─── Routers ──────────────────────────────────────────────────────────────────

async function relayHolywaterPublicChat(input: {
  sessionId: string;
  messageId?: string;
  displayName?: string | null;
  phone?: string | null;
  email?: string | null;
  message: string;
  intent?: (typeof CHAT_INTENTS)[number];
  partySize?: number | null;
  metadata?: Record<string, unknown> | null;
  preferences?: Record<string, string> | null;
}) {
  const externalId = input.sessionId.trim();
  const normalizedMessageId = input.messageId?.trim() || `site_${input.sessionId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      return sendHolywaterPublicChat({
        externalId,
        messageId: normalizedMessageId,
        displayName: input.displayName?.trim() || "Visitante do site",
        phone: input.phone?.trim() || null,
        email: input.email?.trim() || null,
        message: input.message,
        intent: input.intent,
        partySize: input.partySize ?? null,
        metadata: input.metadata ?? null,
        preferences: input.preferences ?? null,
      });
}

const chatRouter = router({
  sendMessage: publicProcedure
  .input(z.object({
      sessionId: z.string().min(1),
      messageId: z.string().min(1).optional(),
      message: z.string().min(1).max(2000),
      intent: z.enum(CHAT_INTENTS).optional(),
      metadata: z.record(z.string(), z.unknown()).optional().nullable(),
    }))
    .mutation(async ({ input }) => {
      const { sessionId, message, messageId, intent, metadata } = input;

      let session = null;
      try {
        session = await getOrCreateSession(sessionId);
      } catch (error) {
        console.warn("[Site Chat] Failed to load session, continuing without local persistence:", error);
      }

      try {
        await saveMessage({ sessionId, role: "user", content: message });
      } catch (error) {
        console.warn("[Site Chat] Failed to persist user message:", error);
      }

      const assistantResponsePayload = await relayHolywaterPublicChat({
        sessionId,
        messageId,
        displayName: session?.clientName?.trim() || "Visitante",
          phone: session?.clientPhone ?? null,
          email: session?.clientEmail ?? null,
        message,
        intent,
        metadata: {
          source: "site",
          sessionId,
          ...(metadata ?? {}),
        },
      });

      const assistantResponse = typeof assistantResponsePayload.reply === "string" ? assistantResponsePayload.reply.trim() : "";
      if (assistantResponse) {
        try {
          await saveMessage({
            sessionId,
            role: "assistant",
            content: assistantResponse,
            sentToWebhook: true,
            webhookResponse: assistantResponsePayload.result?.outgoing?.id ? assistantResponse : null,
          });
        } catch (error) {
          console.warn("[Site Chat] Failed to persist assistant message:", error);
        }
      }

      const handoffRequested = Boolean(
        assistantResponsePayload.result?.handoffRequested ||
        assistantResponsePayload.result?.conversationStatus === "needs_human"
      );
      if (handoffRequested) {
        try {
          await updateSessionInfo(sessionId, {
            status: "needs_human",
            lastAlertType: "human_handoff",
            lastAlertAt: new Date(),
          });
        } catch (error) {
          console.warn("[Site Chat] Failed to update session handoff state:", error);
        }
      }

      // Extrair informações do cliente da conversa se mencionadas
      const nameMatch = message.match(/(?:me chamo|meu nome é|sou o|sou a)\s+([A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+)*)/i);
      const phoneMatch = message.match(/\(?\d{2}\)?\s*\d{4,5}[-\s]?\d{4}/);
      if (nameMatch || phoneMatch) {
        try {
          await updateSessionInfo(sessionId, {
            ...(nameMatch ? { clientName: nameMatch[1] } : {}),
            ...(phoneMatch ? { clientPhone: phoneMatch[0] } : {}),
          });
        } catch (error) {
          console.warn("[Site Chat] Failed to enrich session info:", error);
        }
      }

      return {
        response: assistantResponse || null,
        assistantMessageId: assistantResponsePayload.result?.outgoing?.id ?? null,
        conversationId: assistantResponsePayload.result?.conversation?.id ?? null,
        quickReplies: assistantResponsePayload.quickReplies ?? assistantResponsePayload.result?.quickReplies ?? null,
      };
    }),

  getHistory: publicProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ input }) => {
      try {
        return await getSessionMessages(input.sessionId, 50);
      } catch (error) {
        console.warn("[Site Chat] Failed to load history:", error);
        return [];
      }
    }),
});

const reservationsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
    return getAllReservations();
  }),

  updateStatus: protectedProcedure
    .input(z.object({ id: z.number(), status: z.enum(["pending", "confirmed", "cancelled"]) }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      await updateReservationStatus(input.id, input.status);
      return { success: true };
    }),
});

const adminRouter = router({
  getSettings: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
    return getAllSettings();
  }),

  setSetting: protectedProcedure
    .input(z.object({ key: z.string(), value: z.string() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      await setSetting(input.key, input.value);
      return { success: true };
    }),

  getSessions: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
    return getAllSessions();
  }),

  getMessages: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
    return getAllMessages();
  }),

  getSessionMessages: protectedProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      return getSessionMessages(input.sessionId, 100);
    }),
});

const sitePublicRouter = router({
  snapshot: publicProcedure.query(async () => {
    const snapshot = await getHolywaterSiteSnapshot();
    return {
      ...normalizeSiteSnapshot(snapshot),
      loginUrl: getHolywaterLoginUrl(),
      appUrl: getHolywaterRealtimeUrl(),
      realtimeUrl: getHolywaterRealtimeUrl(),
    };
  }),

  createReservation: publicProcedure
    .input(z.object({
      clientName: z.string().min(2),
      clientPhone: z.string().min(8),
      clientEmail: z.string().email().optional(),
      roomId: z.string().uuid(),
      date: z.string(),
      time: z.string(),
      partySize: z.number().min(1).max(80),
      observations: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      try {
        return await createHolywaterPublicReservation({
          clientName: input.clientName,
          clientPhone: input.clientPhone,
          clientEmail: input.clientEmail,
          roomId: input.roomId,
          date: input.date,
          time: input.time,
          partySize: input.partySize,
          observations: input.observations ?? undefined,
        });
      } catch (error) {
        if (error instanceof HolywaterApiError) {
          const body = error.body;
          const apiError = body && typeof body === "object" ? body as Record<string, unknown> : null;
          const apiErrorCode = typeof apiError?.error === "string" ? apiError.error : null;
          if (error.status === 409 && apiErrorCode === "room_capacity_insufficient") {
            throw new TRPCError({ code: "CONFLICT", message: "room_capacity_insufficient" });
          }
          if (error.status === 400 && apiErrorCode === "house_closed_day") {
            throw new TRPCError({ code: "BAD_REQUEST", message: "house_closed_day" });
          }
          if (error.status === 409 && apiErrorCode === "hours_not_configured") {
            throw new TRPCError({ code: "CONFLICT", message: "hours_not_configured" });
          }
          if (error.status === 400 && apiErrorCode === "outside_business_hours") {
            throw new TRPCError({ code: "BAD_REQUEST", message: "outside_business_hours" });
          }
          if (error.status === 400 && apiErrorCode === "party_size_exceeds_limit") {
            throw new TRPCError({ code: "BAD_REQUEST", message: "party_size_exceeds_limit" });
          }
          if (error.status === 409 && apiErrorCode === "room_not_selected") {
            throw new TRPCError({ code: "CONFLICT", message: "room_not_selected" });
          }
          throw new TRPCError({
            code: error.status >= 500 ? "INTERNAL_SERVER_ERROR" : "BAD_REQUEST",
            message: apiErrorCode || error.message,
          });
        }
        throw error;
      }
    }),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  chat: chatRouter,
  reservations: reservationsRouter,
  admin: adminRouter,
  sitePublic: sitePublicRouter,
});

export type AppRouter = typeof appRouter;
