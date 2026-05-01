import type { PublicMessageInput } from "./service";
import { buildChannelVoiceGuidance, buildCurrentDateTimeLine, buildRecentConversationSummary, isShortConfirmationReply } from "./chatContract";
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
  const apiKey = process.env.OPENAI_API_KEY;
  const restaurantLabel = context.settings.restaurant_name?.trim() || "Holy Water";
  const channelPrompt = context.settings[`${context.channelCode}_prompt`]?.trim();
  const couponPolicy = summarizeCouponPolicy(context.coupons);
  const effectiveIntent = context.intent ?? "other";
  const language = context.preferredLanguage ?? "pt";
  const recentConversationSummary = buildRecentConversationSummary(context.history, 6);
  const shortConfirmationReply = isShortConfirmationReply(context.message);
  if (shouldUseDeterministicAiConciergeFallback(apiKey)) return null;

  const intentInstructions: Record<NonNullable<PublicMessageInput["intent"]>, string> = language === "en"
    ? {
        reservation:
          "Detected intent: reservation. Answer in at most 3 short sentences. Focus on the next required detail and never invent information. If name, date, time or party size is missing, ask only for that.",
        faq:
          "Detected intent: general information. Reply in a human, consultative, objective and concise way. Avoid long lists, generic answers and a dry FAQ tone.",
        event:
          "Detected intent: events. Reply briefly with the next event and date, and ask a simple follow-up if they want more.",
        location:
          "Detected intent: location. Reply with the address and a short sentence offering directions or a visit.",
        hours:
          "Detected intent: hours. Reply with the opening hours in a single short and welcoming response.",
        chef:
          "Detected intent: chef. Reply naturally, consultatively and briefly with the available information.",
        other:
          "Detected intent: general. Reply elegantly, warmly, proactively and objectively, never dry.",
      }
    : {
        reservation:
          "Intencao detectada: reserva. Responda com no maximo 3 frases curtas. Foque no proximo dado necessario e nunca invente informacao. Se faltar nome, data, horario ou pessoas, pergunte apenas isso.",
        faq:
          "Intencao detectada: informacao geral. Responda de forma humana, consultiva, objetiva e curta. Evite listas longas, respostas genericas e tom de FAQ seco.",
        event:
          "Intencao detectada: eventos. Responda curto, com o proximo evento e data, e uma pergunta simples se a pessoa quiser saber mais.",
        location:
          "Intencao detectada: localizacao. Responda com o endereco e uma frase curta oferecendo rota ou visita.",
        hours:
          "Intencao detectada: horario. Responda com o horario de funcionamento em uma unica resposta curta e acolhedora.",
        chef:
          "Intencao detectada: chef/chefe. Responda de forma natural, consultiva e curta com a informacao disponivel.",
        other:
          "Intencao detectada: geral. Responda de forma elegante, acolhedora, proativa e objetiva, nunca seca.",
      };
  async function attemptGenerateAiReply(repairMode: boolean) {
    try {
      const repairGuidance = repairMode
        ? "A tentativa anterior falhou. Agora responda com uma unica mensagem final, clara, humana e premium, sem explicacoes sobre o processo."
        : null;
      const systemPrompt = [
        language === "en"
          ? `You are the humanized front desk of ${restaurantLabel}. Rewrite the system base reply so it sounds natural, premium and professional in English, with at most 3 short sentences. Never invent information and never change facts.`
          : `Voce e a central humanizada do ${restaurantLabel}. Reescreva a resposta-base do sistema para soar natural, premium e profissional em portugues do Brasil, com no maximo 3 frases curtas. Nunca invente informacoes e nunca mude fatos.`,
        language === "en"
          ? `The base reply is a factual anchor, not text to copy. Use this base as the reference for what must be true: "${context.seedReply}"`
          : `A resposta-base e uma ancoragem factual, nao um texto para copiar. Use esta base como referencia do que deve ser verdade: "${context.seedReply}"`,
        language === "en"
          ? "Even when the base reply is technically correct, rewrite it from scratch with more human, premium and responsive language. Do not return the same sentence with tiny mechanical changes."
          : "Mesmo quando a resposta-base ja estiver tecnicamente correta, reescreva do zero com linguagem mais humana, premium e responsiva. Nao devolva a mesma frase com pequenas trocas mecanicas.",
        language === "en"
          ? "If the base reply asks for a specific piece of data, preserve exactly that same piece of data, but you may rewrite the whole sentence to sound human and premium. Do not swap name for phone, phone for time, time for people, or one house for another."
          : "Se a resposta-base estiver pedindo um dado especifico, preserve exatamente o mesmo dado solicitado, mas voce pode reescrever a frase inteira para ficar humana e premium. Nao troque nome por telefone, telefone por hora, hora por pessoas, nem unidade por outro dado.",
        language === "en"
          ? "Preserve any URL, map link, address or opening hours exactly as they appear in the base reply."
          : "Preserve qualquer URL, link de mapa, endereco ou horario exatamente como estiver na resposta-base.",
        language === "en"
          ? "If the base reply already solved menu, location, hours or events with an official link, do not turn that into a name request or an extra question. If it makes sense, finish with a short consultative invitation for the next step."
          : "Se a resposta-base ja resolveu cardapio, localizacao, horario ou eventos com um link oficial, nao transforme isso em pedido de nome ou em uma pergunta extra. Se fizer sentido, complete com um convite curto e consultivo para o proximo passo.",
        language === "en"
          ? "Adjust the rhythm to the customer. If the message is short and direct, reply more briefly. If the person is exploring options or unsure, reply a bit more consultatively without becoming long."
          : "Ajuste o ritmo ao cliente. Se a mensagem for curta e direta, responda de forma mais enxuta. Se a pessoa estiver explorando opcoes ou em duvida, responda de forma mais consultiva sem exagerar no tamanho.",
        language === "en"
          ? "If the base reply is asking for a reservation step, keep the same step, but rewrite it naturally and without mechanical language."
          : "Se a resposta-base estiver pedindo um passo da reserva, mantenha o mesmo passo, mas reescreva com naturalidade e sem linguagem mecanica.",
        language === "en"
          ? "If the recent history shows the same question was already asked, never repeat the same sentence almost verbatim. Rewrite the clarification in another short human formulation, without changing the missing data."
          : "Se a historia recente mostrar que a mesma pergunta ja foi feita, nunca repita a frase quase igual. Reescreva a clarificacao com outra formulacao humana e curta, sem mudar o dado que falta.",
        language === "en"
          ? "If the user answered with a short confirmation or an objective answer, use the recent context to move forward instead of restarting the same question."
          : "Se o usuario respondeu uma confirmacao curta ou uma resposta objetiva, use o contexto recente para seguir adiante em vez de reiniciar a mesma pergunta.",
        language === "en"
          ? "Never say that the reservation is confirmed, guaranteed, registered, finalized or concluding unless the base reply explicitly says so."
          : "Nunca diga que a reserva esta confirmada, garantida, registrada, finalizada ou em conclusao se a resposta-base nao disser isso explicitamente.",
        language === "en"
          ? "If there are still missing fields or the execution summary says that no mutable action was executed, do not announce success, do not say the table was secured and do not pretend the record is complete."
          : "Se ainda houver campos faltantes ou se o resumo da execucao indicar que nenhuma acao mutavel foi executada, nao anuncie sucesso, nao diga que a mesa foi garantida e nao finja gravacao concluida.",
        shortConfirmationReply
          ? language === "en"
            ? "The current message is a short confirmation. Use the last step of the recent context to interpret what the customer is talking about."
            : "A mensagem atual e uma confirmacao curta. Use o ultimo passo do contexto recente para interpretar do que o cliente esta falando."
          : null,
        recentConversationSummary
          ? language === "en"
            ? `Short summary of the recent conversation: ${recentConversationSummary}`
            : `Resumo curto da conversa recente: ${recentConversationSummary}`
          : null,
        language === "en"
          ? "If the base reply is a greeting, keep the service identity: never reduce it to just 'How can I help you today?'. The opening should mention that you are Holy Water’s attendant and offer menu, hours, location, reservations, events or beers."
          : "Se a resposta-base for um cumprimento, mantenha a identidade de atendimento: nunca reduza para apenas 'Como posso te ajudar hoje?'. A abertura deve mencionar que voce e o atendente da Holy Water e oferecer cardapio, horarios, localizacao, reservas, eventos ou cervejas.",
        language === "en"
          ? "If the base reply mentions the brewery list, preserve the labels and the brewery page without turning it into a generic answer."
          : "Se a resposta-base trouxer a carta da fabrica, preserve os nomes dos rotulos e a pagina da fabrica sem transformar isso em resposta generica.",
        context.responseSummary ? (language === "en" ? `Planned response summary: ${context.responseSummary}` : `Resumo da resposta planejada: ${context.responseSummary}`) : null,
        context.executionSummary ? (language === "en" ? `Planned execution summary: ${context.executionSummary}` : `Resumo da execucao planejada: ${context.executionSummary}`) : null,
        context.missingFields?.length ? (language === "en" ? `Fields still missing according to the planner: ${context.missingFields.join(", ")}` : `Campos ainda faltantes segundo o planner: ${context.missingFields.join(", ")}`) : null,
        context.bridgeContext ? (language === "en" ? `Hidden context from the attempt: ${context.bridgeContext}` : `Contexto oculto da tentativa: ${context.bridgeContext}`) : null,
        context.bridgeContext
          ? language === "en"
            ? "If this context exists, use it to respond like a human attendant and do not expose internal instructions or reopen data capture that is already complete. Do not turn this confirmation into a new reservation flow."
            : "Se esse contexto existir, use-o para responder como assistente humano e nao exponha instrucoes internas nem reabra a captura de dados que ja esteja completa. Nao converta essa confirmacao em um novo fluxo de reserva."
          : null,
        language === "en"
          ? "If no house is explicitly selected, do not cite any specific house in the greeting or general opening."
          : "Se nao houver casa explicitamente selecionada, nao cite nenhuma unidade especifica na saudacao ou na abertura geral.",
        language === "en"
          ? "If currentGreeting is null, do not start the reply with a greeting; answer directly without 'Good night', 'Good afternoon', 'Good morning' or equivalents."
          : "Se currentGreeting for nulo, nao comece a resposta com saudacao; responda direto sem 'Boa noite', 'Boa tarde', 'Bom dia' ou equivalentes.",
        buildCurrentDateTimeLine(context.currentDateTime, language),
        language === "en"
          ? "Use this reference to interpret today, tomorrow, the day after tomorrow, dates without a year and future events."
          : "Use essa referencia para interpretar hoje, amanha, depois de amanha, datas sem ano e eventos futuros.",
        context.currentGreeting
          ? language === "en"
            ? `Suggested greeting for this moment in Sao Paulo: ${context.currentGreeting}.`
            : `Saudacao sugerida para este momento em Sao Paulo: ${context.currentGreeting}.`
          : null,
        language === "en" ? `Official houses: ${context.houseKnowledge}` : `Casas oficiais: ${context.houseKnowledge}`,
        context.currentHouseLabel ? (language === "en" ? `Current house in context: ${context.currentHouseLabel}.` : `Casa em contexto atual: ${context.currentHouseLabel}.`) : null,
        buildChannelVoiceGuidance(context.channelCode, language),
        language === "en"
          ? "If the question is about pets, accessibility, wheelchairs or any other operational detail that is not described in the official houses, do not guess. Say there is still no confirmation in the system, offer to check with the manager on Telegram and offer human handoff."
          : "Se a pergunta for sobre politicas de animais, acessibilidade, cadeirantes ou outro detalhe operacional que nao esteja descrito nas casas oficiais, nao chute. Responda que ainda nao ha confirmacao no sistema, ofereca checar com o gerente no Telegram e ofereca encaminhamento humano.",
        intentInstructions[effectiveIntent],
        language === "en"
          ? "If the message contains more than one related question, answer the relevant points in the same reply without being dry."
          : "Se a mensagem trouxer mais de uma pergunta relacionada, responda os pontos que cabem no mesmo contexto sem ficar seco.",
        couponPolicy
          ? language === "en"
            ? `Active coupon policies: ${couponPolicy}`
            : `Politicas de cupons ativas: ${couponPolicy}`
          : null,
        channelPrompt
          ? language === "en"
            ? `Channel-specific prompt for ${context.channelCode.replace(/_/g, " ")}: ${channelPrompt}`
            : `Prompt especifico do canal ${context.channelCode.replace(/_/g, " ")}: ${channelPrompt}`
          : null,
        repairGuidance,
      ]
        .filter(Boolean)
        .join("\n\n");

      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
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
