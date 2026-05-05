import { getHouseByKey, type HouseKey } from "./houseDirectory";
import { normalizeFlowText, type ReplyLanguage } from "./conversationHelpers";

type ReservationReplyDraft = {
  name?: string | null;
  houseKey?: HouseKey | null;
  date?: string | null;
  time?: string | null;
  partySize?: number | null;
  waitlistOfferPending?: boolean;
  waitlistEntryId?: string | null;
  waitlistRequestedAt?: string | null;
  waitlistRequestedDate?: string | null;
  waitlistRequestedTime?: string | null;
  waitlistAvailableSeats?: number | null;
};

export function buildReservationHouseSelectionPrompt(language: ReplyLanguage = "pt") {
  return language === "en"
    ? "Great! We currently have two houses available for reservations: Holy Water Jundiaí and Holy Water São Caetano do Sul. Which one do you prefer?"
    : "Que ótimo! Nós temos duas unidades atualmente para reserva: Holy Water Jundiaí e Holy Water São Caetano do Sul. Qual delas você prefere?";
}

export function formatReservationConfirmationLabel(status?: string | null, language: ReplyLanguage = "pt") {
  if (language === "en") {
    return status === "confirmed" ? "confirmed" : "registered";
  }
  return status === "confirmed" ? "confirmada" : "registrada";
}

function formatReservationReplyDate(dateValue: string) {
  const parts = dateValue.split("-");
  if (parts.length !== 3) return dateValue;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatReservationReplyTime(timeValue: string) {
  return timeValue.slice(0, 5).replace(":", "h");
}

function formatOperatingWindow(openTime?: unknown, closeTime?: unknown) {
  if (typeof openTime !== "string" || typeof closeTime !== "string") return null;
  return `${formatReservationReplyTime(openTime)} às ${formatReservationReplyTime(closeTime)}`;
}

function formatOperatingWindowEnglish(openTime?: unknown, closeTime?: unknown) {
  if (typeof openTime !== "string" || typeof closeTime !== "string") return null;
  return `${formatReservationReplyTime(openTime)} to ${formatReservationReplyTime(closeTime)}`;
}

export function buildReservationPromptReply(
  draft: ReservationReplyDraft,
  step: "house" | "name" | "phone" | "date" | "time" | "partySize",
  language: ReplyLanguage = "pt"
) {
  const houseLabel = draft.houseKey ? getHouseByKey(draft.houseKey)?.label ?? null : null;
  const houseSuffix = houseLabel ? ` ${language === "en" ? "at" : "na"} ${houseLabel}` : "";
  switch (step) {
    case "house":
      return buildReservationHouseSelectionPrompt(language);
    case "name":
      return language === "en"
        ? `Perfect. What name should I use to continue the reservation${houseSuffix}?`
        : `Perfeito. Qual seu nome para eu seguir com a reserva${houseSuffix}?`;
    case "phone":
      return draft.name
        ? language === "en"
          ? `Perfect, ${draft.name}. What phone number can I use to confirm the reservation${houseSuffix}?`
          : `Perfeito, ${draft.name}. Qual telefone posso usar para confirmar a reserva${houseSuffix}?`
        : language === "en"
          ? `Perfect. What phone number can I use to confirm the reservation${houseSuffix}?`
          : `Perfeito. Qual telefone posso usar para confirmar a reserva${houseSuffix}?`;
    case "partySize":
      return draft.name
        ? language === "en"
          ? `Perfect, ${draft.name}. For how many people is the reservation${houseSuffix}? If you want, you can also send the date and time now.`
          : `Perfeito, ${draft.name}. Para quantas pessoas sera a reserva${houseSuffix}? Se ja quiser, pode me mandar tambem a data e o horario.`
        : language === "en"
          ? `Perfect. For how many people is the reservation${houseSuffix}? If you want, you can also send the date and time now.`
          : `Perfeito. Para quantas pessoas sera a reserva${houseSuffix}? Se ja quiser, pode me mandar tambem a data e o horario.`;
    case "date":
      return draft.name
        ? language === "en"
          ? `Perfect, ${draft.name}. Send me the date and time for the reservation${houseSuffix} and I’ll check availability right away.`
          : `Perfeito, ${draft.name}. Me diga a data e o horario da reserva${houseSuffix} que eu ja verifico a disponibilidade.`
        : language === "en"
          ? `Perfect. Send me the date and time for the reservation${houseSuffix} and I’ll check availability right away.`
          : `Perfeito. Me diga a data e o horario da reserva${houseSuffix} que eu ja verifico a disponibilidade.`;
    case "time":
      return language === "en"
        ? `Great. What time do you prefer${houseSuffix}?`
        : `Otimo. Qual horario voce prefere${houseSuffix}?`;
    default:
      return language === "en"
        ? "Perfect. Send me the next reservation detail."
        : "Perfeito. Me envie o proximo dado da reserva.";
  }
}

export function buildReservationClarificationReply(
  draft: ReservationReplyDraft,
  step: "house" | "name" | "phone" | "date" | "time" | "partySize",
  language: ReplyLanguage = "pt",
  options?: { ambiguousTime?: boolean }
) {
  const houseLabel = draft.houseKey ? getHouseByKey(draft.houseKey)?.label ?? null : null;
  const houseSuffix = houseLabel ? ` ${language === "en" ? "at" : "na"} ${houseLabel}` : "";

  switch (step) {
    case "house":
      return language === "en"
        ? `Which house do you prefer${houseSuffix}? Holy Water Jundiaí or Holy Water São Caetano do Sul?`
        : `Você prefere qual unidade${houseSuffix}? Holy Water Jundiaí ou Holy Water São Caetano do Sul?`;
    case "name":
      return language === "en"
        ? `What name should I use for the reservation${houseSuffix}?`
        : `Qual nome devo usar na reserva${houseSuffix}?`;
    case "phone":
      return language === "en"
        ? `What phone number can I use to confirm the reservation${houseSuffix}?`
        : `Qual telefone posso usar para confirmar a reserva${houseSuffix}?`;
    case "partySize":
      return language === "en"
        ? `For how many people is the reservation${houseSuffix}?`
        : `Para quantas pessoas será a reserva${houseSuffix}?`;
    case "date":
      return language === "en"
        ? `What day would you like for the reservation${houseSuffix}?`
        : `Qual dia você quer para a reserva${houseSuffix}?`;
    case "time":
      if (options?.ambiguousTime) {
        return language === "en"
          ? `Did you mean 8 AM or 8 PM${houseSuffix}?`
          : `Você quis dizer 8h da manhã ou 20h${houseSuffix}?`;
      }
      return language === "en"
        ? `What time do you prefer${houseSuffix}?`
        : `Qual horário você prefere${houseSuffix}?`;
    default:
      return language === "en"
        ? "Please send me the next reservation detail."
        : "Me envie o próximo dado da reserva.";
  }
}

export function buildReservationSideQuestionResumeReply(reply: string, language: ReplyLanguage = "pt") {
  const trimmed = reply.trim();
  if (!trimmed) return language === "en" ? "Sure. Then we can continue your reservation from where we left off." : "Claro. Depois seguimos sua reserva de onde parou.";
  const separator = /[.!?]$/.test(trimmed) ? " " : ". ";
  const resumeCue =
    language === "en"
      ? "Then we can continue your reservation from where we left off."
      : "Depois seguimos sua reserva de onde parou.";
  return `${trimmed}${separator}${resumeCue}`.replace(/\s+/g, " ").trim();
}

export function buildReservationSoftPauseReply(contactName: string, language: ReplyLanguage = "pt") {
  const name = contactName.trim();
  const prefix = name ? `${name}, ` : "";
  return language === "en"
    ? `${prefix}no problem. I’ll pause your reservation for now. When you want to continue, just message me again.`
    : `${prefix}sem problema. Vou pausar sua reserva por enquanto. Quando quiser retomar, é só me chamar.`;
}

export function buildReservationCancelReply(contactName: string, language: ReplyLanguage = "pt") {
  const name = contactName.trim();
  const prefix = name ? `${name}, ` : "";
  return language === "en"
    ? `${prefix}understood. I cancelled the reservation draft. If you want to book again later, just let me know.`
    : `${prefix}entendi. Cancelei o rascunho da reserva. Se quiser reservar de novo depois, é só me chamar.`;
}

export function buildReservationHandoffReply(contactName: string, language: ReplyLanguage = "pt") {
  const name = contactName.trim();
  const prefix = name ? `${name}, ` : "";
  return language === "en"
    ? `${prefix}sure. I’ll pass you to a person now and keep your reservation context saved.`
    : `${prefix}claro. Vou te encaminhar para uma pessoa agora e manter o contexto da reserva salvo.`;
}

export function buildReservationRecoveryReply(
  draft: ReservationReplyDraft,
  errorCode: string,
  contactName: string,
  details?: Record<string, unknown> | null,
  language: ReplyLanguage = "pt"
) {
  const houseLabel = draft.houseKey ? getHouseByKey(draft.houseKey)?.label ?? null : null;
  const houseSuffix = houseLabel ? ` ${language === "en" ? "at" : "na"} ${houseLabel}` : "";
  const houseChoiceText = houseLabel ? (language === "en" ? "or another house" : "ou outra unidade") : language === "en" ? "or house details" : "ou detalhes da unidade";
  const prefixName = draft.name?.trim() || contactName.trim();
  const namePrefix = prefixName ? `${prefixName}. ` : "";
  const availableSeats = typeof details?.availableSeats === "number" ? details.availableSeats : null;
  const missingSeats = typeof details?.missingSeats === "number" ? details.missingSeats : null;
  const capacityDetail =
    availableSeats !== null && availableSeats > 0
      ? language === "en"
        ? ` (only ${availableSeats} seat${availableSeats === 1 ? "" : "s"} left)`
        : ` (restam apenas ${availableSeats} lugar${availableSeats === 1 ? "" : "es"} livre${availableSeats === 1 ? "" : "s"})`
      : "";
  const shortageDetail =
    missingSeats !== null && missingSeats > 0
      ? language === "en"
        ? ` You still need ${missingSeats} more seat${missingSeats === 1 ? "" : "s"} for the full party.`
        : ` Faltam ${missingSeats} lugar${missingSeats === 1 ? "" : "es"} para a reserva inteira.`
      : "";

  switch (errorCode) {
    case "house_reservations_blocked":
      return language === "en"
        ? `${namePrefix}I’m sorry, but reservations${houseSuffix} are temporarily unavailable right now. If you want, I can help with opening hours, events ${houseChoiceText}.`
        : `${namePrefix}Sinto muito, mas no momento as reservas${houseSuffix} estao temporariamente indisponiveis. Se quiser, posso te ajudar com horarios de funcionamento, eventos ${houseChoiceText}.`;
    case "reservation_slot_busy":
      return language === "en"
        ? `${namePrefix}That time is already taken${houseSuffix}. Send me another time and I’ll continue with the reservation.`
        : `${namePrefix}Esse horario ja ficou ocupado${houseSuffix}. Me envie outro horario que eu sigo com a reserva.`;
    case "outside_business_hours": {
      const operatingWindow = formatOperatingWindow(details?.open, details?.close);
      const operatingLabel =
        typeof details?.label === "string" && details.label.trim()
          ? details.label.trim()
          : operatingWindow;
      const windowText = operatingLabel
        ? language === "en"
          ? ` Unfortunately, our opening hours${houseSuffix} on that day are ${operatingLabel}.`
          : ` Infelizmente, nosso horario de funcionamento${houseSuffix} nesse dia e de ${operatingLabel}.`
        : language === "en"
          ? ` Unfortunately, that time is outside the operating hours${houseSuffix}.`
          : ` Infelizmente, esse horario nao esta dentro do funcionamento${houseSuffix}.`;
      return language === "en"
        ? `${namePrefix}That time is not available${houseSuffix}.${windowText} If you want, I can continue the reservation inside those hours for you.`
        : `${namePrefix}Esse horario nao esta disponivel${houseSuffix}.${windowText} Se quiser, eu continuo a reserva dentro desse horario para voce.`;
    }
    case "room_capacity_insufficient":
      return language === "en"
        ? `${namePrefix}Sorry, but there are not enough seats available${houseSuffix} for the full reservation${capacityDetail}.${shortageDetail} If you want, reply yes and I’ll put the full party on the waiting list or send me another time.`
        : `${namePrefix}Sinto muito, mas nao ha lugares livres suficientes${houseSuffix} para a reserva inteira${capacityDetail}.${shortageDetail} Se quiser, responda sim para eu te colocar na fila de espera com a reserva inteira ou me mande outro horario.`;
    case "house_closed_day": {
      const allowedDaysLabel =
        typeof details?.allowedDaysLabel === "string" && details.allowedDaysLabel.trim()
          ? details.allowedDaysLabel.trim()
          : language === "en"
            ? "Thursday to Sunday"
            : "quinta a domingo";
      const sundayWindow = language === "en"
        ? formatOperatingWindowEnglish(details?.sundayOpen, details?.sundayClose)
        : formatOperatingWindow(details?.sundayOpen, details?.sundayClose);
      const sundayHint = sundayWindow ? (language === "en" ? ` On Sundays, the hours are ${sundayWindow}.` : ` Aos domingos, o horario e de ${sundayWindow}.`) : "";
      return language === "en"
        ? `${namePrefix}Unfortunately, this house only accepts reservations from ${allowedDaysLabel}${houseSuffix}.${sundayHint} If you want, I can continue with a reservation inside those days and hours for you.`
        : `${namePrefix}Infelizmente, essa unidade aceita reservas apenas de ${allowedDaysLabel}${houseSuffix}.${sundayHint} Se quiser, eu sigo com uma reserva dentro desses dias e horarios para voce.`;
    }
    case "room_not_selected":
      return language === "en"
        ? `${namePrefix}I need to confirm the house before finishing. ${buildReservationHouseSelectionPrompt(language)}`
        : `${namePrefix}Preciso confirmar a unidade antes de concluir. ${buildReservationHouseSelectionPrompt(language)}`;
    case "hours_not_configured":
      return language === "en"
        ? `${namePrefix}I couldn’t confirm the schedule${houseSuffix} right now. I’ll keep your request open for human review and, if you want, you can message me later with another time.`
        : `${namePrefix}No momento eu nao consegui confirmar a agenda${houseSuffix}. Vou deixar seu atendimento aberto para revisao humana e, se quiser, voce pode me chamar com outro horario depois.`;
    default:
      return language === "en"
        ? `${namePrefix}I had a momentary difficulty finishing the reservation${houseSuffix}, but I kept your request open. If you want, send me another time or ask to speak with a human.`
        : `${namePrefix}Tive uma dificuldade momentanea para concluir a reserva${houseSuffix}, mas mantive seu atendimento aberto. Se quiser, me envie outro horario ou peca para falar com um humano.`;
  }
}

type WaitlistReplyDecision = "accept" | "decline" | "unknown";

function hasReservationDetailSignal(message: string) {
  const normalized = normalizeFlowText(message);
  return Boolean(normalized.match(/\b(\d{2}\/\d{2}|\d{1,2}h\d{0,2}|\d{1,2}:\d{2})\b/));
}

function classifyWaitlistReply(message: string): WaitlistReplyDecision {
  const normalized = normalizeFlowText(message);
  if (!normalized) return "unknown";
  const compact = normalized.replace(/[.,!?]+/g, " ").replace(/\s+/g, " ").trim();

  if (hasReservationDetailSignal(message)) return "unknown";

  const declinePatterns = [
    /\b(nao quero|nao|prefiro outro horario|outro horario|outra hora|depois|agora nao|dispenso|nao precisa)\b/,
    /^\b(nao|nao quero|prefiro outro horario|outro horario)\b/,
  ];
  if (declinePatterns.some(pattern => pattern.test(compact))) return "decline";

  const acceptPatterns = [
    /^(sim|claro|ok|okay|certo|perfeito|pode|pode ser|pode colocar|pode me colocar|coloca(.*)?na fila|quero entrar na fila|entrar na fila|fila de espera|aceito|aceitar|deixa na fila)$/i,
    /^\b(sim|claro|ok|okay|certo|perfeito|pode|pode ser|pode colocar|pode me colocar|quero entrar na fila|entrar na fila|aceito|aceitar|deixa na fila)\b/i,
    /^(yes|yeah|yep|sure|of course|go ahead|please do|put me on the waitlist|waitlist|queue)$/i,
  ];
  if (acceptPatterns.some(pattern => pattern.test(compact))) return "accept";

  return "unknown";
}

function buildWaitlistRequestedSlotLabel(draft: ReservationReplyDraft) {
  const requestedDate = draft.waitlistRequestedDate ?? draft.date ?? null;
  const requestedTime = draft.waitlistRequestedTime ?? draft.time ?? null;
  if (!requestedDate || !requestedTime) return null;
  return `${formatReservationReplyDate(requestedDate)} as ${formatReservationReplyTime(requestedTime)}`;
}

export function buildWaitlistNotes(params: {
  draft: ReservationReplyDraft;
  houseLabel?: string | null;
  language?: ReplyLanguage;
}) {
  const requestedSlot = buildWaitlistRequestedSlotLabel(params.draft);
  const language = params.language ?? "pt";
  const parts = [
    language === "en" ? "Waiting list created automatically by the chat" : "Fila criada automaticamente pelo chat",
    params.houseLabel ? (language === "en" ? `House: ${params.houseLabel}` : `Unidade: ${params.houseLabel}`) : null,
    requestedSlot ? (language === "en" ? `Desired time: ${requestedSlot}` : `Horario desejado: ${requestedSlot}`) : null,
    params.draft.partySize ? (language === "en" ? `People: ${params.draft.partySize}` : `Pessoas: ${params.draft.partySize}`) : null,
    typeof params.draft.waitlistAvailableSeats === "number"
      ? language === "en"
        ? `Seats currently available: ${params.draft.waitlistAvailableSeats}`
        : `Lugares livres no momento: ${params.draft.waitlistAvailableSeats}`
      : null,
  ];

  return parts.filter((part): part is string => Boolean(part && part.trim())).join(" | ") || null;
}

export function buildWaitlistConfirmationReply(params: {
  draft: ReservationReplyDraft;
  houseLabel?: string | null;
  language?: ReplyLanguage;
}) {
  const language = params.language ?? "pt";
  const requestedSlot = buildWaitlistRequestedSlotLabel(params.draft);
  const houseSuffix = params.houseLabel ? ` ${language === "en" ? "at" : "na"} ${params.houseLabel}` : "";
  const partySize = params.draft.partySize ?? 2;
  const intro = params.draft.name?.trim()
    ? language === "en"
      ? `Perfect, ${params.draft.name.trim()}. `
      : `Perfeito, ${params.draft.name.trim()}. `
    : language === "en"
      ? "Perfect. "
      : "Perfeito. ";
  const slotLabel = requestedSlot ? (language === "en" ? ` Desired time: ${requestedSlot}.` : ` Horario desejado: ${requestedSlot}.`) : "";

  return language === "en"
    ? `${intro}You are now on the waiting list${houseSuffix}.${slotLabel} The team will fit your full party of ${partySize} people as soon as a spot opens.`
    : `${intro}Voce ja entrou na fila de espera${houseSuffix}.${slotLabel} A equipe faz o encaixe assim que houver disponibilidade para a reserva inteira de ${partySize} pessoas.`;
}

export function buildReservationConfirmationReply(
  draft: ReservationReplyDraft,
  result: { reservation: { code?: string | null; partySize?: number }; tableAssigned: string | null; status: string },
  language: ReplyLanguage = "pt"
) {
  const dateLabel = draft.date ? formatReservationReplyDate(draft.date) : language === "en" ? "the provided date" : "a data informada";
  const timeLabel = draft.time ? formatReservationReplyTime(draft.time) : language === "en" ? "the provided time" : "o horario informado";
  const partySize = draft.partySize ?? result.reservation.partySize ?? 2;
  const status = formatReservationConfirmationLabel(result.status, language);
  const code = result.reservation.code ? (language === "en" ? ` Code ${result.reservation.code}.` : ` Codigo ${result.reservation.code}.`) : "";
  const houseLabel = draft.houseKey ? getHouseByKey(draft.houseKey)?.label ?? null : null;
  const houseSuffix = houseLabel ? ` ${language === "en" ? "at" : "na"} ${houseLabel}` : "";
  return language === "en"
    ? `Done, ${draft.name ? draft.name : "your reservation"}! Reservation ${status}${houseSuffix} for ${dateLabel} at ${timeLabel} for ${partySize} people.${code}`
    : `Pronto, ${draft.name ? draft.name : "sua reserva"}! Reserva ${status}${houseSuffix} para ${dateLabel} as ${timeLabel} para ${partySize} pessoas.${code}`;
}

export function buildReservationExecutionConfirmationQuestion(draft: ReservationReplyDraft, language: ReplyLanguage = "pt") {
  const houseLabel = draft.houseKey ? getHouseByKey(draft.houseKey)?.label ?? null : null;
  const dateLabel = draft.date ? formatReservationReplyDate(draft.date) : language === "en" ? "the provided date" : "a data informada";
  const timeLabel = draft.time ? formatReservationReplyTime(draft.time) : language === "en" ? "the provided time" : "o horario informado";
  const partySize = draft.partySize ?? 2;
  const intro = draft.name?.trim() ? `${draft.name.trim()}, ` : "";
  const houseText = houseLabel ? ` ${language === "en" ? "at" : "na"} ${houseLabel}` : "";
  return language === "en"
    ? `${intro}can I confirm the reservation${houseText} for ${dateLabel} at ${timeLabel} for ${partySize} people? If everything looks good, reply yes. If you want to change something, tell me what to update.`
    : `${intro}posso confirmar a reserva${houseText} para ${dateLabel} as ${timeLabel} para ${partySize} pessoas? Se estiver tudo certo, responda sim. Se quiser ajustar algo, me diga o que voce quer mudar.`;
}

export function isWaitlistAcceptanceReply(message: string) {
  return classifyWaitlistReply(message) === "accept";
}

export function isWaitlistDeclineReply(message: string) {
  return classifyWaitlistReply(message) === "decline";
}
