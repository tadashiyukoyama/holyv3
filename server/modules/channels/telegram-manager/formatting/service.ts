import type { TelegramReplyMarkup } from "./types";

export function normalizeTelegramText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\uFFFD/g, "")
    .toLowerCase()
    .trim();
}

export function foldTelegramText(value: string) {
  return normalizeTelegramText(value).replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

export function collapseTelegramText(value: string) {
  return normalizeTelegramText(value).replace(/[^a-z0-9]+/g, "");
}

export function computeLevenshteinDistance(left: string, right: string) {
  if (left === right) return 0;
  if (!left.length) return right.length;
  if (!right.length) return left.length;

  const rows = Array.from({ length: left.length + 1 }, () => new Array<number>(right.length + 1).fill(0));
  for (let i = 0; i <= left.length; i += 1) rows[i][0] = i;
  for (let j = 0; j <= right.length; j += 1) rows[0][j] = j;

  for (let i = 1; i <= left.length; i += 1) {
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
    }
  }

  return rows[left.length][right.length];
}

export function telegramLabelsMatch(input: string, target: string) {
  const left = collapseTelegramText(input);
  const right = collapseTelegramText(target);
  if (!left || !right) return false;
  if (left === right) return true;
  if (left.includes(right) || right.includes(left)) return true;
  return computeLevenshteinDistance(left, right) <= 1;
}

export function previewTelegramText(value: string, limit = 140) {
  return value.replace(/\s+/g, " ").trim().slice(0, limit);
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildReplyKeyboard(rows: string[][]): TelegramReplyMarkup {
  return {
    keyboard: rows.map(row => row.map(text => ({ text }))),
    resize_keyboard: true,
    one_time_keyboard: false,
  };
}

export function buildTelegramConfirmationReplyMarkup(): TelegramReplyMarkup {
  return buildReplyKeyboard([["Sim", "Cancelar"], ["📋 Menu principal"]]);
}

export function buildTelegramApprovalReplyMarkup(): TelegramReplyMarkup {
  return buildReplyKeyboard([["✅ Aprovar", "❌ Rejeitar"], ["📋 Menu principal"]]);
}

export function formatTelegramReportTitle(title: string) {
  return `<b>${escapeHtml(title)}</b>`;
}
