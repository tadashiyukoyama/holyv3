const SAO_PAULO_TIME_ZONE = "America/Sao_Paulo";

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function getSaoPauloDateParts(base = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SAO_PAULO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(base);
  const map = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
  };
}

function getCanonicalDateForOffset(offsetDays = 0, base = new Date()) {
  const { year, month, day } = getSaoPauloDateParts(base);
  return new Date(Date.UTC(year, month - 1, day + offsetDays, 12, 0, 0)).toISOString().slice(0, 10);
}

function buildCanonicalDate(year: number, month: number, day: number) {
  if (!Number.isFinite(day) || !Number.isFinite(month) || !Number.isFinite(year)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const candidate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() !== month - 1 ||
    candidate.getUTCDate() !== day
  ) {
    return null;
  }

  return candidate.toISOString().slice(0, 10);
}

function normalizeDateString(value: string, referenceDate = new Date()) {
  const iso = value.match(/^\d{4}-\d{2}-\d{2}$/);
  if (iso) return iso[0];

  const brDate = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (brDate) {
    const day = Number(brDate[1]);
    const month = Number(brDate[2]);
    let year = Number(brDate[3]);
    if (year < 100) year += 2000;
    return buildCanonicalDate(year, month, day);
  }

  const brDateWithoutYear = value.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (brDateWithoutYear) {
    const day = Number(brDateWithoutYear[1]);
    const month = Number(brDateWithoutYear[2]);
    const today = getSaoPauloDateParts(referenceDate);
    const thisYearCandidate = buildCanonicalDate(today.year, month, day);
    if (!thisYearCandidate) return null;
    const todayCanonical = buildCanonicalDate(today.year, today.month, today.day);
    if (!todayCanonical) return thisYearCandidate;
    return thisYearCandidate < todayCanonical ? buildCanonicalDate(today.year + 1, month, day) : thisYearCandidate;
  }

  return null;
}

function normalizeTimeString(value: string) {
  const direct = value.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (direct) {
    const hour = Number(direct[1]);
    const minute = Number(direct[2]);
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`;
    }
  }

  const compact = value.match(/^(\d{1,2})h$/);
  if (compact) {
    const hour = Number(compact[1]);
    if (hour >= 0 && hour <= 23) {
      return `${String(hour).padStart(2, "0")}:00:00`;
    }
  }

  return null;
}

function parsePartySizeWord(value: string) {
  const wordMap: Array<[string[], number]> = [
    [["um", "uma"], 1],
    [["dois", "duas"], 2],
    [["tres"], 3],
    [["quatro"], 4],
    [["cinco"], 5],
    [["seis"], 6],
    [["sete"], 7],
    [["oito"], 8],
    [["nove"], 9],
    [["dez"], 10],
    [["onze"], 11],
    [["doze"], 12],
    [["treze"], 13],
    [["quatorze", "catorze"], 14],
    [["quinze"], 15],
    [["dezesseis"], 16],
    [["dezessete"], 17],
    [["dezoito"], 18],
    [["dezenove"], 19],
    [["vinte"], 20],
  ];

  for (const [words, numericValue] of wordMap) {
    for (const word of words) {
      if (
        value === word ||
        value === `${word} pessoa` ||
        value === `${word} pessoas` ||
        value === `somos ${word}` ||
        value === `somos ${word} pessoa` ||
        value === `somos ${word} pessoas`
      ) {
        return numericValue;
      }
    }
  }

  return null;
}

export function normalizeReservationDateValue(message: string, value?: string | null, referenceDate = new Date()) {
  const raw = value?.trim() ?? "";
  const canonical = raw ? normalizeDateString(raw, referenceDate) : null;
  if (canonical) return canonical;

  const normalizedMessage = normalizeText(message);
  if (!normalizedMessage && !raw) return null;

  const offset = normalizedMessage.includes("depois de amanha")
    ? 2
    : normalizedMessage.includes("amanha")
      ? 1
      : normalizedMessage.includes("hoje")
        ? 0
        : null;
  if (offset !== null) {
    return getCanonicalDateForOffset(offset, referenceDate);
  }

  const embeddedDate =
    message.match(/\b(\d{1,2}\/\d{1,2}\/\d{2,4})\b/)?.[1] ??
    message.match(/\b(\d{1,2}\/\d{1,2})\b/)?.[1] ??
    null;

  return embeddedDate ? normalizeDateString(embeddedDate, referenceDate) : null;
}

export function normalizeReservationTimeValue(message: string, value?: string | null, allowBareNumber = false) {
  const raw = value?.trim() ?? "";
  const canonical = raw ? normalizeTimeString(raw) : null;
  if (canonical) return canonical;

  const normalizedMessage = normalizeText(message);
  if (/\b(meio[-\s]?dia)\b/.test(normalizedMessage) || /\b(ao\s+meio[-\s]?dia)\b/.test(normalizedMessage)) {
    return "12:00:00";
  }

  const explicit =
    normalizedMessage.match(/(?:\b(?:as|a partir das?)\s*)(\d{1,2})(?:[:h](\d{2}))?(?:\s*(?:h|horas?))?/) ??
    normalizedMessage.match(/\b(\d{1,2})[:h](\d{2})\b/) ??
    normalizedMessage.match(/\b(\d{1,2})h\b/);
  if (explicit) {
    const hour = Number(explicit[1]);
    const minute = explicit[2] ? Number(explicit[2]) : 0;
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`;
    }
  }

  if (allowBareNumber && /^\d{1,2}$/.test(normalizedMessage)) {
    const hour = Number(normalizedMessage);
    if (hour >= 0 && hour <= 23) {
      return `${String(hour).padStart(2, "0")}:00:00`;
    }
  }

  return null;
}

export function normalizeReservationPartySizeValue(message: string, value?: number | string | null, allowBareNumber = false) {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }

  const raw = typeof value === "string" ? value.trim() : "";
  if (raw && /^\d{1,2}$/.test(raw)) {
    const numericValue = Number(raw);
    if (numericValue > 0) return numericValue;
  }

  const normalizedMessage = normalizeText(message);
  const withSelf = normalizedMessage.match(/\beu\s+e\s+mais\s+(\d{1,2})\s+(?:amigos?|amigas?|pessoas?|pax|convidados?)\b/);
  if (withSelf) {
    const numericValue = Number(withSelf[1]);
    if (Number.isFinite(numericValue) && numericValue > 0) return numericValue + 1;
  }

  const plusPeople = normalizedMessage.match(/\bmais\s+(\d{1,2})\s+(?:amigos?|amigas?|pessoas?|pax|convidados?)\b/);
  if (plusPeople) {
    const numericValue = Number(plusPeople[1]);
    if (Number.isFinite(numericValue) && numericValue > 0) return numericValue + 1;
  }

  const explicit = normalizedMessage.match(/\b(\d{1,2})\s*(?:pessoas?|pax|lugares?|convidados?)\b/);
  if (explicit) {
    const numericValue = Number(explicit[1]);
    if (Number.isFinite(numericValue) && numericValue > 0) return numericValue;
  }

  const wordValue = parsePartySizeWord(normalizedMessage);
  if (wordValue) return wordValue;

  if (allowBareNumber && /^\d{1,2}$/.test(normalizedMessage)) {
    const numericValue = Number(normalizedMessage);
    if (Number.isFinite(numericValue) && numericValue > 0) return numericValue;
  }

  return null;
}

export function normalizeReservationDraftValues(input: {
  message: string;
  date?: string | null;
  time?: string | null;
  partySize?: number | string | null;
}) {
  return {
    date: normalizeReservationDateValue(input.message, input.date ?? null),
    time: normalizeReservationTimeValue(input.message, input.time ?? null, true),
    partySize: normalizeReservationPartySizeValue(input.message, input.partySize ?? null, true),
  };
}
