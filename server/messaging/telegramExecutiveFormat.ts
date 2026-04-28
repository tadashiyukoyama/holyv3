export type ExecutiveRowValue = string | number | null | undefined;

function normalizeExecutiveValue(value: string) {
  return value
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
}

export function toExecutiveBadge(heading: string) {
  const normalizedHeading = heading.trim().toLowerCase();
  if (normalizedHeading.includes("alerta") || normalizedHeading.includes("urgente")) return "[ALERTA]";
  if (normalizedHeading.includes("tarefa")) return "[TAREFA]";
  if (normalizedHeading.includes("reserva")) return "[RESERVA]";
  if (normalizedHeading.includes("evento")) return "[EVENTO]";
  if (normalizedHeading.includes("documento")) return "[DOC]";
  if (normalizedHeading.includes("candidatura")) return "[RH]";
  return "[AVISO]";
}

export function formatExecutiveChannelLabel(channelCode?: string | null) {
  if (!channelCode) return null;
  switch (channelCode) {
    case "whatsapp":
      return "WhatsApp";
    case "instagram":
      return "Instagram";
    case "site_chat":
      return "Site";
    case "telegram":
      return "Telegram";
    default:
      return channelCode;
  }
}

export function formatExecutiveSeverityLabel(severity?: string | null) {
  if (!severity) return null;
  switch (severity) {
    case "high":
      return "Alta";
    case "warn":
      return "Media";
    case "low":
      return "Baixa";
    case "info":
      return "Informativa";
    default:
      return severity;
  }
}

export function formatExecutivePriorityLabel(priority?: string | null) {
  if (!priority) return null;
  switch (priority) {
    case "high":
      return "Alta";
    case "normal":
      return "Normal";
    case "low":
      return "Baixa";
    default:
      return priority;
  }
}

export function buildTelegramExecutiveText(
  heading: string,
  rows: Array<[label: string, value: ExecutiveRowValue]>
) {
  const title = heading.trim() || "Notificacao";
  const labels = rows.map(([label]) => label.trim().length).filter(length => Number.isFinite(length));
  const labelWidth = Math.min(22, Math.max(8, ...(labels.length ? labels : [8])));
  const lines = [`${toExecutiveBadge(title)} ${title}`, ""];

  for (const [label, value] of rows) {
    if (value === null || value === undefined) continue;
    const text = String(value).trim();
    if (!text) continue;
    const normalizedLabel = label.trim();
    const valueLines = normalizeExecutiveValue(text);
    if (!valueLines.length) continue;

    lines.push(`${normalizedLabel.padEnd(labelWidth, " ")} : ${valueLines[0]}`);
    for (const continuation of valueLines.slice(1)) {
      lines.push(`${" ".repeat(labelWidth)}   ${continuation}`);
    }
  }

  return lines.join("\n");
}
