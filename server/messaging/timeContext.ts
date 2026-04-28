export const SAO_PAULO_TIME_ZONE = "America/Sao_Paulo";

function formatDate(base: Date, locale: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale, {
    timeZone: SAO_PAULO_TIME_ZONE,
    ...options,
  }).format(base);
}

export function getSaoPauloDateString(base = new Date()) {
  return formatDate(base, "en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function getSaoPauloTimeString(base = new Date()) {
  return formatDate(base, "pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function getSaoPauloWeekdayString(base = new Date()) {
  return formatDate(base, "pt-BR", {
    weekday: "long",
  });
}

export function getSaoPauloDateLabel(base = new Date()) {
  return formatDate(base, "pt-BR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export function getSaoPauloDateTimeContext(base = new Date()) {
  const dateIso = getSaoPauloDateString(base);
  const dateLabel = getSaoPauloDateLabel(base);
  const timeLabel = getSaoPauloTimeString(base);
  const weekdayLabel = getSaoPauloWeekdayString(base);

  return {
    timeZone: SAO_PAULO_TIME_ZONE,
    dateIso,
    dateLabel,
    timeLabel,
    weekdayLabel,
    dateTimeLabel: `${weekdayLabel}, ${dateLabel} ${timeLabel} (${SAO_PAULO_TIME_ZONE})`,
  };
}

export function getSaoPauloDateTimeLabel(base = new Date()) {
  return getSaoPauloDateTimeContext(base).dateTimeLabel;
}
