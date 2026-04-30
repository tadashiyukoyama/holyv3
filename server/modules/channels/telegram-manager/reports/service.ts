import { and, desc, eq, gte, lte } from "drizzle-orm";
import { escapeHtml, formatTelegramReportTitle, normalizeTelegramText } from "../formatting";
import { redactSensitiveText } from "@shared/aiGovernance";

async function getReportDb() {
  return import("../../../../db");
}

function getSaoPauloDateString(base = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(base);
}

function addDays(dateIso: string, amount: number) {
  const base = new Date(`${dateIso}T12:00:00-03:00`);
  base.setDate(base.getDate() + amount);
  return base.toISOString().slice(0, 10);
}

function endOfMonth(dateIso: string) {
  const base = new Date(`${dateIso}T12:00:00-03:00`);
  return new Date(base.getFullYear(), base.getMonth() + 1, 0).toISOString().slice(0, 10);
}

async function loadRecentEvents(limit = 5, houseKey?: string | null) {
  const { db, schema } = await getReportDb();
  const rows = await db
    .select()
    .from(schema.restaurantEvents)
    .orderBy(desc(schema.restaurantEvents.eventDate), desc(schema.restaurantEvents.updatedAt))
    .limit(limit * 2);

  const normalizedHouseKey = houseKey?.trim() || null;
  const filtered = normalizedHouseKey ? rows.filter(event => event.houseKey == null || event.houseKey === normalizedHouseKey) : rows;
  return filtered.slice(0, limit);
}

export function buildTelegramReportPlan(
  messageText: string,
  _currentState: unknown = null,
  baseDate = new Date()
) {
  const normalized = normalizeTelegramText(messageText);
  if (!normalized.includes("relatorio") && !normalized.includes("resumo") && !normalized.includes("reservas")) {
    return null;
  }

  const today = getSaoPauloDateString(baseDate);
  const reportDate = new Date(`${today}T12:00:00.000Z`);

  if (normalized.includes("depois de amanha")) {
    reportDate.setDate(reportDate.getDate() + 2);
  } else if (normalized.includes("amanha")) {
    reportDate.setDate(reportDate.getDate() + 1);
  }

  const dateIso = reportDate.toISOString().slice(0, 10);

  return {
    reply: "Perfeito. Vou gerar o relatorio agora.",
    replyFormat: "plain" as const,
    needsClarification: false,
    clarificationQuestion: null,
    publishRequested: false,
    discardRequested: false,
    previewRequested: true,
    memorySummary: redactSensitiveText(messageText).slice(0, 220),
    actions: [
      {
        kind: "report" as const,
        data: {
          type: "daily",
          date: dateIso,
        },
      },
    ],
  };
}

export async function buildDailyReport(chatId: string, reportDate?: string | null) {
  const today = reportDate?.trim() || getSaoPauloDateString();
  const { db, schema } = await getReportDb();
  const { findHoursOverrideByDate, loadSiteContentState } = await import("../../../../content/siteContent");
  const { buildTelegramExecutiveAlertList } = await import("../alerts");

  const [reservations, waitlist, events, alerts, siteContent] = await Promise.all([
    db.select().from(schema.reservations).where(eq(schema.reservations.reservationDate, today)).orderBy(schema.reservations.reservationTime),
    db.select().from(schema.waitlist).where(eq(schema.waitlist.status, "waiting")).orderBy(schema.waitlist.createdAt),
    loadRecentEvents(6, null),
    db.select().from(schema.messagingAlerts).where(eq(schema.messagingAlerts.status, "open")).orderBy(desc(schema.messagingAlerts.createdAt)).limit(8),
    loadSiteContentState(),
  ]);

  const openMenus = siteContent.published.menus.houseCategories.reduce((total, category) => total + category.items.length, 0);
  const breweryCards = siteContent.published.menus.brewery.items.length;
  const activeNotices = siteContent.published.notices.filter(notice => notice.active);
  const hoursOverride = findHoursOverrideByDate(siteContent.published, today);

  const lines = [
    formatTelegramReportTitle(`Holy Water | Abertura do dia | ${today.split("-").reverse().join("/")}`),
    "",
    `<b>📊 Visao geral</b>`,
    `• Reservas do dia: ${reservations.length}`,
    `• Fila de espera: ${waitlist.length}`,
    `• Eventos proximos: ${events.length}`,
    `• Avisos ativos: ${activeNotices.length}`,
    `• Cardapio publicado: ${openMenus} itens`,
    `• Cervejaria publicada: ${breweryCards} rotulos`,
    "",
    `<b>🍽️ Compromissos do dia</b>`,
    reservations.length
      ? reservations
          .slice(0, 10)
          .map(reservation => `• ${reservation.reservationTime.slice(0, 5)} | ${reservation.customerName} | ${reservation.partySize}p | ${reservation.status}`)
          .join("\n")
      : "• Nenhuma reserva cadastrada",
    "",
    `<b>📅 Eventos e horarios</b>`,
    events.length
      ? events.slice(0, 5).map(event => `• ${event.eventDate} | ${event.title}`).join("\n")
      : "• Nenhum evento cadastrado",
    hoursOverride
      ? `• Horario especial: ${hoursOverride.date} ${hoursOverride.closed ? "fechado" : `${hoursOverride.openTime}-${hoursOverride.closeTime}`}${hoursOverride.label ? ` | ${hoursOverride.label}` : ""}`
      : "• Nenhum horario especial ativo",
    "",
    `<b>🚨 Alertas abertos</b>`,
    buildTelegramExecutiveAlertList(alerts.slice(0, 6)),
    "",
    `<b>🪑 Fila de espera</b>`,
    waitlist.length
      ? waitlist
          .slice(0, 8)
          .map(entry => `• ${entry.customerName} | ${entry.partySize}p${entry.roomId ? ` | sala ${entry.roomId}` : ""}`)
          .join("\n")
      : "• Nenhuma pessoa aguardando no momento",
  ];

  return lines.join("\n");
}

export async function buildTelegramReservationRangeReport(input: {
  roomId: string;
  unitLabel: string;
  fromDate: string;
  toDate: string;
  title: string;
}) {
  const { db, schema } = await getReportDb();
  const rows = await db
    .select()
    .from(schema.reservations)
    .where(and(
      eq(schema.reservations.roomId, input.roomId),
      gte(schema.reservations.reservationDate, input.fromDate),
      lte(schema.reservations.reservationDate, input.toDate),
    ))
    .orderBy(schema.reservations.reservationDate, schema.reservations.reservationTime);

  const lines = [
    `<b>${escapeHtml(input.title)}</b>`,
    `Unidade: ${escapeHtml(input.unitLabel)}`,
    `Periodo: ${escapeHtml(input.fromDate)} ate ${escapeHtml(input.toDate)}`,
    `Total de reservas: ${rows.length}`,
    "",
    rows.length
      ? rows
          .slice(0, 20)
          .map(row => `• ${escapeHtml(row.reservationDate)} | ${escapeHtml(row.reservationTime.slice(0, 5))} | ${escapeHtml(row.customerName)} | ${row.partySize}p | ${escapeHtml(row.status)}`)
          .join("\n")
      : "• Nenhuma reserva encontrada nesse periodo.",
  ];

  return lines.join("\n");
}

export { addDays, endOfMonth };
