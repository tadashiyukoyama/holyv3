import { getSaoPauloDateTimeLabel } from "./timeContext";
import type { ReplyLanguage } from "./conversationHelpers";

export type ChatChannelCode = "whatsapp" | "instagram" | "site_chat" | "telegram";

export type ChatRuntimeSharedContext = {
  channelCode: ChatChannelCode;
  currentDateTime?: string | null;
  currentGreeting?: string | null;
  currentHouseLabel?: string | null;
  bridgeContext?: string | null;
};

export type ChatPlannerContract = {
  intent: string;
  action: string;
  confidence: number;
  missingFields: string[];
  needsClarification: boolean;
  confirmationRequired: boolean;
  responseSummary: string;
  executionSummary: string;
};

type RecentHistoryEntry = {
  role: string;
  content: string;
};

export function buildCurrentDateTimeLine(currentDateTime?: string | null, language: ReplyLanguage = "pt") {
  const trimmed = currentDateTime?.trim();
  if (language === "en") {
    return trimmed
      ? `Current date and time in Sao Paulo: ${trimmed}.`
      : `Current date and time in Sao Paulo: ${getSaoPauloDateTimeLabel()}.`;
  }
  return trimmed
    ? `Data e hora atuais em Sao Paulo: ${trimmed}.`
    : `Data e hora atuais em Sao Paulo: ${getSaoPauloDateTimeLabel()}.`;
}

export function buildChannelVoiceGuidance(channelCode: ChatChannelCode, language: ReplyLanguage = "pt") {
  if (language === "en") {
    switch (channelCode) {
      case "whatsapp":
        return "WhatsApp channel: be warm, consultative, direct and human, like an experienced front-desk attendant. If the customer is brief, reply briefly. If they are exploring or unsure, add a bit more detail without becoming long-winded.";
      case "instagram":
        return "Instagram channel: be brief, friendly and visually clean, with a light, welcoming and interactive tone. Match the customer’s pace: concise when they are quick, more consultative when they show curiosity.";
      case "site_chat":
      default:
        return "site_chat channel: be objective, professional, consultative and clear, without sounding like a mechanical script. Match the customer’s pace: concise when they are quick, more consultative when they show curiosity or uncertainty.";
    }
  }
  switch (channelCode) {
    case "whatsapp":
      return "Canal WhatsApp: seja caloroso, consultivo, direto e humano, como um atendente experiente de balcao. Se o cliente estiver objetivo, responda de forma mais enxuta. Se ele estiver explorando ou em duvida, aprofunde um pouco mais sem virar texto longo.";
    case "instagram":
      return "Canal Instagram: seja breve, simpatico e visualmente limpo, com tom leve, acolhedor e interativo. Ajuste o ritmo ao cliente: objetivo quando ele for rapido, mais consultivo quando ele demonstrar curiosidade.";
    case "site_chat":
    default:
      return "Canal site_chat: seja objetivo, profissional, consultivo e claro, sem parecer script mecanico. Ajuste o ritmo ao cliente: objetivo quando ele for rapido, mais consultivo quando ele demonstrar curiosidade ou duvida.";
  }
}

export function buildSharedPlannerContractGuidance() {
  return [
    "Contrato compartilhado do planner em todos os canais:",
    "intent: escolha a intencao principal da mensagem.",
    "action: escolha a proxima acao operacional correta.",
    "confidence: indique a confianca da decisao entre 0 e 1.",
    "missingFields: liste os dados obrigatorios que ainda faltam.",
    "needsClarification: true apenas quando faltar dado ou houver ambiguidade real.",
    "confirmationRequired: true quando a acao for mutavel ou sensivel e precisar de confirmacao explicita.",
    "responseSummary: resuma em uma linha o que o usuario vai receber como resposta final.",
    "executionSummary: resuma em uma linha o que o sistema realmente executou ou ainda precisa executar.",
    "Se a mensagem for clara, nao use clarificacao por reflexo. Se faltar dado, pergunte apenas o minimo necessario.",
    "Se a mensagem trouxer mais de um ponto relacionado, responda os pontos relevantes no mesmo retorno sem ficar seco.",
  ].join("\n");
}

export function isShortConfirmationReply(message?: string | null) {
  const normalized = (message ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[!?.,;:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return false;

  return [
    "sim",
    "nao",
    "ok",
    "okay",
    "certo",
    "claro",
    "perfeito",
    "pode",
    "pode ser",
    "confirmo",
    "confirmado",
    "isso",
    "isso mesmo",
    "exato",
    "yes",
    "yeah",
    "yep",
    "sure",
    "of course",
    "certainly",
    "absolutely",
    "please confirm",
    "go ahead",
    "confirm",
    "confirmed",
  ].includes(normalized);
}

export function buildRecentConversationSummary(history: RecentHistoryEntry[], limit = 6) {
  const relevant = history
    .filter(entry => entry?.content?.trim())
    .slice(-limit)
    .map(entry => {
      const role = entry.role === "restaurant" || entry.role === "assistant" ? "atendente" : "cliente";
      const content = entry.content.replace(/\s+/g, " ").trim();
      return `${role}: ${content}`;
    });

  return relevant.join(" | ");
}
