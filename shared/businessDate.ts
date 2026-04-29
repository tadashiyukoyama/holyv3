export const BUSINESS_TIME_ZONE = "America/Sao_Paulo";

function getDatePartsInTimeZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error(`Unable to format date in time zone ${timeZone}`);
  }

  return { year, month, day };
}

export function toBusinessISODate(date = new Date()) {
  const { year, month, day } = getDatePartsInTimeZone(date, BUSINESS_TIME_ZONE);
  return `${year}-${month}-${day}`;
}

export function formatBusinessDateLabel(date = new Date(), locale = "pt-BR") {
  return new Intl.DateTimeFormat(locale, {
    timeZone: BUSINESS_TIME_ZONE,
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}
