import { PUBLIC_SITE_PATHS } from "../../site/shared/publicRoutes";
import { buildHolywaterPublicSiteUrl } from "../../shared/runtimeUrls";
import { getHouseByKey, type HouseKey } from "./houseDirectory";
import { buildHouseSelectionPrompt, getHouseProfile, summarizePublicEvents, type AssistantEventSummary } from "./assistantKnowledge";
import { buildPremiumHelpFallbackReply } from "./fallbackReplies";
import type { ReplyLanguage } from "./conversationHelpers";

export type PublicInformationIntent = "menu" | "location" | "hours" | "events";
export type PublicConversationIntent = PublicInformationIntent | "reservation" | "human_handoff" | "faq" | "other" | "chef";

export function buildPublicSiteUrl(path: string) {
  return buildHolywaterPublicSiteUrl(path);
}

export function isInformationIntent(intent?: string | null): intent is PublicInformationIntent {
  return intent === "menu" || intent === "location" || intent === "hours" || intent === "events";
}

export function getPublicMenuUrl(houseKey: HouseKey | null) {
  switch (houseKey) {
    case "brewery":
      return buildPublicSiteUrl(PUBLIC_SITE_PATHS.fabrica);
    default:
      return buildPublicSiteUrl(PUBLIC_SITE_PATHS.cardapioHw);
  }
}

export function getPublicUnitsUrl() {
  return buildPublicSiteUrl(PUBLIC_SITE_PATHS.unidades);
}

export function getPublicEventsUrl() {
  return buildPublicSiteUrl(PUBLIC_SITE_PATHS.eventos);
}

export function buildPublicMenuReply(houseKey: HouseKey | null, language: ReplyLanguage = "pt") {
  const url = getPublicMenuUrl(houseKey);
  const house = houseKey ? getHouseByKey(houseKey) : null;
  const profile = houseKey ? getHouseProfile(houseKey) : null;
  const menuDigest = profile?.menuDigest?.trim();

  if (house && menuDigest) {
    return language === "en"
      ? `Sure. In ${house.label}, today’s menu highlight is: ${menuDigest} The official page is here: ${url}. If you want, I can also suggest a pairing based on appetite, dish style or beer.`
      : `Claro. Em ${house.label}, hoje o destaque do cardapio e este: ${menuDigest} A pagina oficial esta aqui: ${url}. Se quiser, eu tambem posso te sugerir uma combinacao por fome, estilo de prato ou cerveja.`;
  }

  if (house) {
    return language === "en"
      ? `Sure. In ${house.label}, I can guide you through dishes, snacks and beers. The official menu page is here: ${url}. If you want, I can suggest something lighter, heartier or a beer pairing.`
      : `Claro. Em ${house.label}, eu posso te orientar por pratos, petiscos e cervejas. A pagina oficial do cardapio esta aqui: ${url}. Se quiser, eu posso te sugerir uma opcao mais leve, mais robusta ou algo para harmonizar.`;
  }

  return language === "en"
    ? `Sure. Today Holy Water works with house-specific menus and also the brewery beer list. The official menu page is here: ${url}. If you want, I can point you to the best option based on appetite, time of day or beer style.`
    : `Claro. Hoje a Holy Water trabalha com cardapios de unidade e tambem com a carta da fabrica. O cardapio oficial esta aqui: ${url}. Se quiser, eu posso te indicar a melhor opcao pelo tipo de fome, pelo horario ou pelo estilo de cerveja que voce curte.`;
}

export function buildPublicLocationReply(houseKey: HouseKey | null, language: ReplyLanguage = "pt") {
  const house = houseKey ? getHouseByKey(houseKey) : null;
  const unitsUrl = getPublicUnitsUrl();

  if (house?.address) {
    const mapsUrl = house.googleMapsUrl || unitsUrl;
    const notes = house.notes ? ` ${house.notes}` : "";
    return (
      language === "en"
        ? `Perfect. ${house.label} is located at ${house.address}. Map: ${mapsUrl}.${notes} If you want, I can also guide you on the best house or the best time to visit.`
        : `Perfeito. ${house.label} fica em ${house.address}. Mapa: ${mapsUrl}.${notes} Se quiser, eu tambem posso te orientar sobre a melhor unidade ou o melhor horario para ir.`
    ).replace(/\s+/g, " ").trim();
  }

  if (house) {
    if (house.key === "brewery") {
      return language === "en"
        ? `Perfect. You can check the brewery details at ${buildPublicSiteUrl(PUBLIC_SITE_PATHS.fabrica)}. If you want, I can also show you the labels and help you choose by beer style.`
        : `Perfeito. Veja os detalhes da fabrica em ${buildPublicSiteUrl(PUBLIC_SITE_PATHS.fabrica)}. Se quiser, eu tambem posso te mostrar os rotulos e te ajudar a escolher pelo estilo de cerveja.`;
    }
    return language === "en"
      ? `Perfect. You can check the house details at ${unitsUrl}. If you want, I can also help with the map, a reservation or the best visiting time.`
      : `Perfeito. Veja os detalhes da unidade em ${unitsUrl}. Se quiser, eu tambem posso te orientar com mapa, reserva ou horario melhor para visita.`;
  }

  return language === "en"
    ? `Which house do you mean: Jundiai or Sao Caetano do Sul? If you tell me the unit, I can send the exact address.`
    : `${buildHouseSelectionPrompt()} Se me disser a unidade, eu te passo o endereco exato.`;
}

export function buildPublicHoursReply(houseKey: HouseKey | null, language: ReplyLanguage = "pt") {
  const house = houseKey ? getHouseByKey(houseKey) : null;
  const unitsUrl = getPublicUnitsUrl();

  if (house?.hoursLabel) {
    const mapsUrl = house.googleMapsUrl || unitsUrl;
    const notes = house.notes ? ` ${house.notes}` : "";
    return (
      language === "en"
        ? `Perfect. ${house.label} operates ${house.hoursLabel}. Map: ${mapsUrl}.${notes} If you want, I can help you pick the best time to visit.`
        : `Perfeito. ${house.label} funciona em ${house.hoursLabel}. Mapa: ${mapsUrl}.${notes} Se quiser, eu te ajudo a escolher o melhor momento para ir.`
    ).replace(/\s+/g, " ").trim();
  }

  if (house) {
    if (house.key === "brewery") {
      return language === "en"
        ? `Perfect. You can check the brewery details at ${buildPublicSiteUrl(PUBLIC_SITE_PATHS.fabrica)}. If you want, I can also share this more quickly here.`
        : `Perfeito. Veja os detalhes da fabrica em ${buildPublicSiteUrl(PUBLIC_SITE_PATHS.fabrica)}. Se quiser, eu posso te passar isso de forma mais rapida por aqui.`;
    }
    return language === "en"
      ? `Perfect. I can show you the house details at ${unitsUrl}. If you want, I can also help with address, reservation or opening hours.`
      : `Perfeito. Posso te mostrar os detalhes da unidade em ${unitsUrl}. Se quiser, eu tambem posso te ajudar com endereco, reserva ou horario.`;
  }

  return language === "en"
    ? `Which house do you mean: Jundiai or Sao Caetano do Sul? If you tell me the unit, I can send the exact hours.`
    : `${buildHouseSelectionPrompt()} Se me disser a unidade, eu te passo o horario exato.`;
}

export function buildPublicEventsReply(events: AssistantEventSummary[], houseKey: HouseKey | null, language: ReplyLanguage = "pt") {
  const house = houseKey ? getHouseByKey(houseKey) : null;
  const summary = summarizePublicEvents(events, houseKey);
  const eventsUrl = getPublicEventsUrl();
  const prefix = language === "en" ? (house ? `Events at ${house.label}` : "Upcoming events") : house ? `Eventos da ${house.label}` : "Eventos proximos";

  if (summary && summary !== "Nenhum evento cadastrado no momento.") {
    return language === "en"
      ? `${prefix}: ${summary}. Check the full agenda at ${eventsUrl}. If you want, I can tell you which event best matches your vibe.`
      : `${prefix}: ${summary}. Veja a agenda completa em ${eventsUrl}. Se quiser, eu te digo qual evento parece mais com o seu perfil.`;
  }

  if (house) {
    return language === "en"
      ? `I haven’t found any events registered for ${house.label} yet. Check the agenda at ${eventsUrl}. If you want, I can let you know the next highlights when they appear.`
      : `Ainda nao encontrei eventos cadastrados para ${house.label}. Veja a agenda em ${eventsUrl}. Se quiser, eu posso te avisar os proximos destaques quando houver.`;
  }

  return language === "en"
    ? `I haven’t found any events registered right now. Check the agenda at ${eventsUrl}. If you want, I can show you what’s coming up soon.`
    : `Ainda nao encontrei eventos cadastrados no momento. Veja a agenda em ${eventsUrl}. Se quiser, eu posso te mostrar o que esta mais perto de acontecer.`;
}

export function buildPublicInformationReply(input: {
  intent: PublicInformationIntent;
  houseKey: HouseKey | null;
  events: AssistantEventSummary[];
  language?: ReplyLanguage;
}) {
  const language = input.language ?? "pt";
  switch (input.intent) {
    case "menu":
      return buildPublicMenuReply(input.houseKey, language);
    case "location":
      return buildPublicLocationReply(input.houseKey, language);
    case "hours":
      return buildPublicHoursReply(input.houseKey, language);
    case "events":
      return buildPublicEventsReply(input.events, input.houseKey, language);
    default:
      return null;
  }
}

export function buildPublicGeneralHelpReply(language: ReplyLanguage = "pt") {
  return buildPremiumHelpFallbackReply(null, null, language);
}

export function buildPublicConversationSummary(input: {
  intent?: PublicConversationIntent | null;
  houseKey?: HouseKey | null;
  language?: ReplyLanguage;
}) {
  const house = input.houseKey ? getHouseByKey(input.houseKey) : null;
  const houseLabel = house?.shortLabel || house?.label || null;
  const language = input.language ?? "pt";

  switch (input.intent) {
    case "menu":
      return language === "en" ? (houseLabel ? `Menu for ${houseLabel}` : "Menu consulted") : houseLabel ? `Cardapio de ${houseLabel}` : "Cardapio consultado";
    case "location":
      return language === "en" ? (houseLabel ? `Location of ${houseLabel}` : "Location consulted") : houseLabel ? `Localizacao de ${houseLabel}` : "Localizacao consultada";
    case "hours":
      return language === "en" ? (houseLabel ? `Hours for ${houseLabel}` : "Hours consulted") : houseLabel ? `Horario de ${houseLabel}` : "Horario consultado";
    case "events":
      return language === "en" ? (houseLabel ? `Events for ${houseLabel}` : "Events consulted") : houseLabel ? `Eventos de ${houseLabel}` : "Eventos consultados";
    case "reservation":
      return language === "en" ? "Reservation in progress" : "Reserva em andamento";
    case "human_handoff":
      return language === "en" ? "Human handoff requested" : "Atendimento humano solicitado";
    case "faq":
      return language === "en" ? "FAQ consulted" : "FAQ consultado";
    case "other":
      return language === "en" ? "General support" : "Atendimento geral";
    case "chef":
      return language === "en" ? "Chef information" : "Informacao de chef";
    default:
      return null;
  }
}
