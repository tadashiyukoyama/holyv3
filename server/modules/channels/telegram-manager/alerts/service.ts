import { desc, eq } from "drizzle-orm";
import { db, schema } from "../../../../db";
import { buildTelegramNotificationText } from "../../../../messaging/telegram";
import { buildTelegramExecutiveText, formatExecutiveChannelLabel, formatExecutiveSeverityLabel } from "../../../../messaging/telegramExecutiveFormat";
import type { TelegramManagerAlertDetailRow, TelegramManagerAlertRelayInput, TelegramManagerAlertSummaryRow } from "./types";

function isStructuredExecutiveMessage(message: string) {
  return /\n[^:\n]{1,24}\s*:\s+/.test(message);
}

function formatAlertTypeLabel(alertType: string) {
  return alertType
    .trim()
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, char => char.toUpperCase());
}

function readPayloadText(payload: Record<string, unknown> | null | undefined, key: string) {
  const value = payload?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildAlertRelayTelegramMessage(input: TelegramManagerAlertRelayInput) {
  const message = input.message.trim();
  if (isStructuredExecutiveMessage(message)) return message;

  return buildTelegramExecutiveText(input.title, [
    ["Categoria", formatAlertTypeLabel(input.alertType)],
    ["Severidade", formatExecutiveSeverityLabel(input.severity ?? "info")],
    ["Nome", readPayloadText(input.payload, "contactName")],
    ["Telefone", readPayloadText(input.payload, "phone") ?? readPayloadText(input.payload, "customerPhone")],
    ["Empresa", readPayloadText(input.payload, "company")],
    ["Canal", formatExecutiveChannelLabel(readPayloadText(input.payload, "channelCode") ?? input.deliveryChannel ?? "telegram")],
    ["Setor", readPayloadText(input.payload, "sector")],
    ["Resumo", message],
  ]);
}

export function buildTelegramManagerAlertText(
  heading: string,
  rows: Array<[label: string, value: string | number | null | undefined]>
) {
  return buildTelegramNotificationText(heading, rows);
}

export function buildTelegramExecutiveAlertList(alerts: TelegramManagerAlertSummaryRow[]) {
  return alerts.length
    ? alerts
        .map(alert => `â€¢ ${escapeHtml(alert.title)}${alert.severity ? ` | ${escapeHtml(alert.severity)}` : ""}`)
        .join("\n")
    : "â€¢ Nenhum alerta aberto";
}

export function buildTelegramAlertsInboxReportFromRows(alerts: TelegramManagerAlertDetailRow[]) {
  const lines = [
    "<b>ðŸ”” Alertas operacionais</b>",
    "",
    alerts.length
      ? alerts
          .map(alert => `â€¢ ${escapeHtml(alert.title)}\n  ${escapeHtml(alert.message)}${alert.severity ? `\n  Severidade: ${escapeHtml(alert.severity)}` : ""}`)
          .join("\n\n")
      : "â€¢ Nenhum alerta aberto no momento",
  ];

  return lines.join("\n");
}

export async function buildTelegramAlertsInboxReport() {
  const alerts = await db
    .select()
    .from(schema.messagingAlerts)
    .where(eq(schema.messagingAlerts.status, "open"))
    .orderBy(desc(schema.messagingAlerts.createdAt))
    .limit(8);

  return buildTelegramAlertsInboxReportFromRows(alerts);
}
