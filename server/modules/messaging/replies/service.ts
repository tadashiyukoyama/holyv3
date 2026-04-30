import { buildBreweryBeerReply } from "../../../messaging/assistantKnowledge";
import { buildPublicInformationReply, type PublicInformationIntent } from "../../../messaging/publicResponseTools";
import type { PublicAnalysisIntent, PublicComposerIntent, PublicCompoundInformationLeadInput, PublicQuickReply, PublicQuickRepliesInput } from "./types";

function normalizeFlowText(message: string) {
  return message
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\uFFFD/g, "")
    .toLowerCase()
    .trim();
}

export function mapAnalysisIntentToComposerIntent(intent: PublicAnalysisIntent): PublicComposerIntent {
  switch (intent) {
    case "menu":
      return "faq";
    case "events":
      return "event";
    case "hours":
      return "hours";
    case "location":
      return "location";
    case "reservation":
      return "reservation";
    case "human_handoff":
    case "faq":
    case "other":
    default:
      return "other";
  }
}

export function buildPublicQuickReplies(input: PublicQuickRepliesInput): PublicQuickReply[] | null {
  if (input.channelCode !== "whatsapp" && input.channelCode !== "site_chat") return null;
  const language = input.language ?? "pt";
  if (input.handoffRequested || input.conversationStatus === "needs_human") {
    return [{ id: "close_conversation", title: language === "en" ? "Close" : "Encerrar" }];
  }

  const text = normalizeFlowText(input.responseText ?? "");
  const confirmationPending =
    text.includes("posso confirmar a reserva") ||
    text.includes("voce confirma a reserva") ||
    text.includes("você confirma a reserva") ||
    text.includes("can i confirm the reservation") ||
    text.includes("reply yes to confirm");

  const suggestions = confirmationPending
    ? [
        { id: "reservation_confirm_yes", title: language === "en" ? "Yes, confirm" : "Sim, confirmar" },
        { id: "reservation_confirm_edit", title: language === "en" ? "I want to edit" : "Quero ajustar" },
        { id: "close_conversation", title: language === "en" ? "Close" : "Encerrar" },
      ]
    : input.intent === "reservation"
      ? [
          { id: "reservation_continue", title: language === "en" ? "I want to reserve" : "Quero reservar" },
          { id: "show_hours", title: language === "en" ? "See hours" : "Ver horarios" },
          { id: "close_conversation", title: language === "en" ? "Close" : "Encerrar" },
        ]
      : input.intent === "menu" || input.routeTag === "information"
        ? [
            { id: "show_menu", title: language === "en" ? "See menu" : "Ver cardapio" },
            { id: "reservation_start", title: language === "en" ? "I want to reserve" : "Quero reservar" },
            { id: "show_location", title: language === "en" ? "Where is it" : "Onde fica" },
          ]
        : input.intent === "location" || input.routeTag === "location"
          ? [
              { id: "show_menu", title: language === "en" ? "See menu" : "Ver cardapio" },
              { id: "show_hours", title: language === "en" ? "See hours" : "Ver horarios" },
              { id: "reservation_start", title: language === "en" ? "I want to reserve" : "Quero reservar" },
            ]
          : input.intent === "hours"
            ? [
                { id: "reservation_start", title: language === "en" ? "I want to reserve" : "Quero reservar" },
                { id: "show_menu", title: language === "en" ? "See menu" : "Ver cardapio" },
                { id: "show_location", title: language === "en" ? "Where is it" : "Onde fica" },
              ]
            : input.intent === "events"
              ? [
                  { id: "show_events", title: language === "en" ? "See events" : "Ver eventos" },
                  { id: "reservation_start", title: language === "en" ? "I want to reserve" : "Quero reservar" },
                  { id: "show_menu", title: language === "en" ? "See menu" : "Ver cardapio" },
                ]
              : [
                  { id: "show_menu", title: language === "en" ? "See menu" : "Ver cardapio" },
                  { id: "reservation_start", title: language === "en" ? "I want to reserve" : "Quero reservar" },
                  { id: "close_conversation", title: language === "en" ? "Close" : "Encerrar" },
                ];

  return suggestions.slice(0, 3);
}

export function buildCompoundInformationLead(input: PublicCompoundInformationLeadInput) {
  const normalized = normalizeFlowText(input.message);
  const isReservationPrimary = input.primaryIntent === "reservation" || /\b(reserva|reservar|mesa)\b/.test(normalized);
  if (!isReservationPrimary) return null;

  if (/\b(cerveja|cervejas|chopp|chope|rotulo|rotulos|ipa|lager|pilsen|stout)\b/.test(normalized)) {
    return buildBreweryBeerReply();
  }

  const informationIntent: PublicInformationIntent | null =
    /\b(cardapio|cardápio|menu|prato|comida|bebida|drinks?)\b/.test(normalized)
      ? "menu"
      : /\b(horario|horarios|horário|horários|abre|fecha|funcionamento)\b/.test(normalized)
        ? "hours"
        : /\b(onde fica|endereco|endereço|localizacao|localização|mapa|rota)\b/.test(normalized)
          ? "location"
          : /\b(evento|eventos|show|agenda)\b/.test(normalized)
            ? "events"
            : null;

  if (!informationIntent) return null;
  return buildPublicInformationReply({
    intent: informationIntent,
    houseKey: input.houseKey,
    events: input.events,
    language: input.language ?? "pt",
  });
}
