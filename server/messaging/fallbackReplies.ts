import type { ReplyLanguage } from "./conversationHelpers";

function leadName(contactName: string | null | undefined, language: ReplyLanguage) {
  const normalizedName = contactName?.trim() || null;
  if (!normalizedName) return "";
  return language === "en" ? `Perfect, ${normalizedName}. ` : `Perfeito, ${normalizedName}. `;
}

export function buildPremiumHelpFallbackReply(
  contactName: string | null | undefined,
  houseLabel?: string | null,
  language: ReplyLanguage = "pt"
) {
  const normalizedName = contactName?.trim() || null;

  if (houseLabel) {
    if (normalizedName) {
      return language === "en"
        ? `Perfect, ${normalizedName}. I'm from Holy Water and I can help with ${houseLabel} if you want. I can show you the menu, opening hours or events for this house. What makes the most sense for you right now?`
        : `Perfeito, ${normalizedName}. Sou da Holy Water e posso seguir com ${houseLabel} se voce quiser. Posso te mostrar o cardapio, os horarios ou os eventos desta casa. O que faz mais sentido para voce agora?`;
    }
    return language === "en"
      ? `I'm from Holy Water and I can help with ${houseLabel} if you want. I can show you the menu, opening hours or events for this house. What makes the most sense for you right now?`
      : `Sou da Holy Water e posso seguir com ${houseLabel} se voce quiser. Posso te mostrar o cardapio, os horarios ou os eventos desta casa. O que faz mais sentido para voce agora?`;
  }

  if (normalizedName) {
    return language === "en"
      ? `Perfect, ${normalizedName}. I'm from Holy Water and I can help with menu, hours, location, reservations, events or beers. If you want, I can already show you the best option for what you're looking for.`
      : `Perfeito, ${normalizedName}. Sou da Holy Water e posso te ajudar com cardapio, horarios, localizacao, reservas, eventos ou cervejas. Se quiser, eu ja te mostro a melhor opcao para o que voce procura.`;
  }

  return language === "en"
    ? "I'm from Holy Water and I can help with menu, hours, location, reservations, events or beers. Tell me what you are looking for and I will guide you. ✨"
    : "Sou da Holy Water e posso te ajudar com cardapio, horarios, localizacao, reservas, eventos ou cervejas. Me diz o que voce procura e eu te conduzo. ✨";
}

export function buildPremiumUnknownInfoFallbackReply(contactName: string | null | undefined, language: ReplyLanguage = "pt") {
  const lead = contactName?.trim()
    ? language === "en"
      ? `Perfect, ${contactName.trim()}. `
      : `Perfeito, ${contactName.trim()}. `
    : language === "en"
      ? "Perfect. "
      : "Perfeito. ";

  return language === "en"
    ? `${lead}I don't have confirmation of that information in the system right now. I can check with the manager on Telegram and get back to you as soon as I confirm it. If you prefer, I can also hand this off to a human attendant now.`
    : `${lead}No momento eu nao tenho essa confirmacao no sistema. Posso checar com o gerente no Telegram e te retorno assim que eu confirmar. Se preferir, tambem posso encaminhar para atendimento humano agora.`;
}

export function buildPremiumClarificationFallbackReply(
  contactName: string | null | undefined,
  question: string,
  houseLabel?: string | null,
  language: ReplyLanguage = "pt"
) {
  const lead = leadName(contactName, language);
  const housePrefix = houseLabel ? `${houseLabel}: ` : "";
  return `${lead}${housePrefix}${question}`.replace(/\s+/g, " ").trim();
}

export function buildPremiumHandoffFallbackReply(contactName: string | null | undefined, language: ReplyLanguage = "pt") {
  const lead = contactName?.trim()
    ? language === "en"
      ? `Of course, ${contactName.trim()}. `
      : `Claro, ${contactName.trim()}. `
    : language === "en"
      ? "Of course. "
      : "Claro. ";
  return language === "en"
    ? `${lead}I'm going to route this to a human attendant now. If you want, leave your name and phone number to speed things up.`
    : `${lead}Vou encaminhar para um atendente humano agora. Se quiser, deixe nome e telefone para agilizar.`;
}

export function buildPremiumComplaintFallbackReply(
  contactName: string | null | undefined,
  urgent: boolean,
  language: ReplyLanguage = "pt"
) {
  const lead = contactName?.trim()
    ? language === "en"
      ? `I'm sorry about that, ${contactName.trim()}. `
      : `Sinto muito por isso, ${contactName.trim()}. `
    : language === "en"
      ? "I'm sorry about that. "
      : "Sinto muito por isso. ";
  if (urgent) {
    return language === "en"
      ? `${lead}I've already registered your complaint and I'm calling the manager now. If you can, confirm your name and phone number so I can finish the record.`
      : `${lead}Ja registrei sua reclamacao e vou chamar o gerente agora. Se puder, me confirme seu nome e telefone para eu completar o cadastro.`;
  }
  return language === "en"
    ? `${lead}I've formally registered your complaint and our team responds within 24 hours. If you want, confirm your name and phone number so I can finish the record.`
    : `${lead}Ja registrei sua reclamacao formalmente e nosso time responde em ate 24h. Se quiser, me confirme seu nome e telefone para eu completar o cadastro.`;
}

export function buildPremiumSuggestionFallbackReply(contactName: string | null | undefined, language: ReplyLanguage = "pt") {
  const lead = contactName?.trim()
    ? language === "en"
      ? `Thanks for the suggestion, ${contactName.trim()}. `
      : `Obrigado pela sugestao, ${contactName.trim()}. `
    : language === "en"
      ? "Thanks for the suggestion. "
      : "Obrigado pela sugestao. ";
  return language === "en"
    ? `${lead}I've already logged it here and it will go for review. If you want, confirm your name and phone number so I can finish the record.`
    : `${lead}Ja registrei por aqui e ela vai entrar para analise. Se quiser, me confirme seu nome e telefone para eu completar o cadastro.`;
}

export function buildPremiumServiceFallbackReply(
  label: "financeiro" | "compras" | "comercial",
  contactName: string | null | undefined,
  language: ReplyLanguage = "pt"
) {
  const lead = contactName?.trim()
    ? language === "en"
      ? `Perfect, ${contactName.trim()}. `
      : `Perfeito, ${contactName.trim()}. `
    : language === "en"
      ? "Perfect. "
      : "Perfeito. ";
  const sectorLabel =
    language === "en"
      ? label === "financeiro"
        ? "finance"
        : label === "compras"
          ? "purchasing"
          : "commercial"
      : label;
  return language === "en"
    ? `${lead}I'll route this to the ${sectorLabel} team. To speed things up, confirm your name, phone number and company.`
    : `${lead}Vou encaminhar para o setor de ${sectorLabel}. Para agilizar, me confirme seu nome, telefone e empresa.`;
}
