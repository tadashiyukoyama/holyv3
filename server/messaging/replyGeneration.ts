import type { PublicMessageInput } from "./service";
import { buildRecentConversationSummary, isShortConfirmationReply } from "./chatContract";
import { buildPublicReplySystemPrompt, type PublicReplyPromptIntent } from "../modules/ai/prompts";
import { getOpenAIConfig } from "../modules/settings/openaiRuntime";
import type { ReplyLanguage } from "./conversationHelpers";
import { shouldUseDeterministicAiConciergeFallback } from "../modules/ai/concierge/fallback";

export type PublicCoupon = {
  code: string;
  description: string | null;
  couponType: string;
  discountPercent: number;
  minimumPartySize: number;
  appliesToBirthday: boolean;
  active: boolean;
};

export function getBirthdayCoupon(coupons: PublicCoupon[]) {
  return coupons.find(coupon => coupon.couponType === "birthday_free_bill" || coupon.appliesToBirthday) ?? null;
}

export function summarizeCouponPolicy(coupons: PublicCoupon[]) {
  const parts: string[] = [];
  const percentageCoupons = coupons.filter(coupon => coupon.couponType === "percentage" && coupon.discountPercent > 0);
  if (percentageCoupons.length) {
    const topCoupons = percentageCoupons.slice(0, 3).map(coupon => {
      const label = coupon.description?.trim() || coupon.code;
      return /\d+\s*%/.test(label) ? label : `${label} (${coupon.discountPercent}%)`;
    });
    parts.push(`cupons de desconto ativos: ${topCoupons.join(", ")}`);
  }

  const birthdayCoupon = getBirthdayCoupon(coupons);
  if (birthdayCoupon) {
    parts.push(`aniversariante ganha a conta gratis com reservas de ${birthdayCoupon.minimumPartySize || 15} pessoas ou mais`);
  }

  return parts.join(". ");
}

export async function maybeGenerateAiReply(context: {
  channelCode: PublicMessageInput["channelCode"];
  contactName: string;
  message: string;
  seedReply: string;
  intent?: PublicMessageInput["intent"];
  currentGreeting?: string | null;
  currentDateTime?: string | null;
  bridgeContext?: string | null;
  history: { role: string; content: string }[];
  settings: Record<string, string>;
  events: { title: string; eventDate: string; notes: string | null }[];
  preferences: { prefKey: string; prefValue: string }[];
  coupons: PublicCoupon[];
  houseKnowledge: string;
  currentHouseLabel?: string | null;
  missingFields?: string[] | null;
  responseSummary?: string | null;
  executionSummary?: string | null;
  preferredLanguage?: ReplyLanguage | null;
}) {
  const { apiKey, model } = getOpenAIConfig();
  const restaurantLabel = context.settings.restaurant_name?.trim() || "Holy Water";
  const channelPrompt = context.settings[`${context.channelCode}_prompt`]?.trim();
  const couponPolicy = summarizeCouponPolicy(context.coupons);
  const effectiveIntent = (context.intent ?? "other") as PublicReplyPromptIntent;
  const language = context.preferredLanguage ?? "pt";
  const recentConversationSummary = buildRecentConversationSummary(context.history, 6);
  const shortConfirmationReply = isShortConfirmationReply(context.message);
  if (shouldUseDeterministicAiConciergeFallback(apiKey ?? undefined)) return null;

  async function attemptGenerateAiReply(repairMode: boolean) {
    try {
      const repairGuidance = repairMode
        ? "A tentativa anterior falhou. Agora responda com uma unica mensagem final, clara, humana e premium, sem explicacoes sobre o processo."
        : null;
      const systemPrompt = buildPublicReplySystemPrompt({
        restaurantLabel,
        channelCode: context.channelCode,
        seedReply: context.seedReply,
        language,
        currentDateTime: context.currentDateTime ?? null,
        currentGreeting: context.currentGreeting ?? null,
        recentConversationSummary,
        shortConfirmationReply,
        responseSummary: context.responseSummary ?? null,
        executionSummary: context.executionSummary ?? null,
        missingFields: context.missingFields ?? null,
        bridgeContext: context.bridgeContext ?? null,
        houseKnowledge: context.houseKnowledge,
        currentHouseLabel: context.currentHouseLabel ?? null,
        intent: effectiveIntent,
        couponPolicy: couponPolicy || null,
        channelPrompt: channelPrompt || null,
        repairGuidance,
      });

      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content: systemPrompt,
            },
            {
              role: "user",
              content: JSON.stringify(
                {
                  cliente: context.contactName,
                  mensagem: context.message,
                  saudacao_sugerida: context.currentGreeting ?? null,
                  data_hora_atual: context.currentDateTime ?? null,
                  preferencias: context.preferences,
                  configuracoes: context.settings,
                  eventos: context.events,
                  cupons: context.coupons,
                  historico: context.history,
                  resumo_curto_conversa: recentConversationSummary || null,
                  confirmacao_curta: shortConfirmationReply,
                  resposta_base: context.seedReply,
                  missing_fields: context.missingFields ?? null,
                  response_summary: context.responseSummary ?? null,
                  execution_summary: context.executionSummary ?? null,
                  contexto_oculto: context.bridgeContext ?? null,
                },
                null,
                2
              ),
            },
          ],
          temperature: 0.2,
        }),
      });

      if (!resp.ok) return null;
      const data: any = await resp.json();
      const reply = data?.choices?.[0]?.message?.content?.trim();
      return reply || null;
    } catch {
      return null;
    }
  }

  const firstAttempt = await attemptGenerateAiReply(false);
  if (firstAttempt) return firstAttempt;

  const secondAttempt = await attemptGenerateAiReply(true);
  if (secondAttempt) return secondAttempt;

  return null;
}
