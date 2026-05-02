import { and, count, eq, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "../../db";
import { isVisibleTable } from "../../tables/utils";
import type { SupportScanAlert, SupportScanResult } from "./types";

const CHANNEL_SYNC_RULES = [
  { code: "whatsapp", enabledKey: "whatsapp_enabled" },
  { code: "instagram", enabledKey: "instagram_enabled" },
  { code: "telegram", enabledKey: "telegram_enabled" },
  { code: "site_chat", enabledKey: "site_chat_enabled" },
] as const;

function isTruthySetting(value?: string | null) {
  return value === "true" || value === "1" || value === "on";
}

async function getChannelSyncAlerts() {
  const [settingsRows, channelsRows] = await Promise.all([
    db.select().from(schema.settings),
    db.select().from(schema.messagingChannels),
  ]);
  const settingsMap = Object.fromEntries(settingsRows.map(row => [row.key, row.value ?? ""]));
  const channelsByCode = new Map(channelsRows.map(channel => [channel.code, channel]));
  const alerts = [] as Array<{ level: "warn"; message: string }>;

  for (const rule of CHANNEL_SYNC_RULES) {
    const channel = channelsByCode.get(rule.code);
    if (!channel) {
      alerts.push({ level: "warn", message: `Canal ${rule.code} ausente em messaging_channels` });
      continue;
    }

    const expectedEnabled = settingsMap[rule.enabledKey] ? isTruthySetting(settingsMap[rule.enabledKey]) : channel.enabled;
    if (channel.enabled !== expectedEnabled) {
      alerts.push({ level: "warn", message: `Canal ${rule.code} desincronizado entre settings e messaging_channels` });
    }
  }

  return {
    channelCount: channelsRows.length,
    activePublicChannels: channelsRows.filter(channel => channel.kind === "public" && channel.enabled).length,
    alerts,
  };
}

export async function scanSupportState(): Promise<SupportScanResult> {
  const channelState = await getChannelSyncAlerts();
  const tablesRows = await db.select().from(schema.tables).where(eq(schema.tables.isActive, true));
  const tablesCount = tablesRows.filter(isVisibleTable).length;
  const reservationsCount = await db.$count(schema.reservations);
  const waitlistCount = await db.$count(schema.waitlist);
  const customersCount = await db.$count(schema.customers);

  const orphanReservations = await db
    .select({ c: count() })
    .from(schema.reservations)
    .leftJoin(schema.tables, eq(schema.tables.id, schema.reservations.tableId))
    .where(and(isNotNull(schema.reservations.tableId), isNull(schema.tables.id)));

  const orphanCount = Number(orphanReservations[0]?.c ?? 0);

  return {
    counts: {
      tables: tablesCount,
      reservations: reservationsCount,
      waitlist: waitlistCount,
      customers: customersCount,
      channels: channelState.channelCount,
      activeChannels: channelState.activePublicChannels,
    },
    alerts: [
      orphanCount > 0 ? { level: "warn", message: `Reservas apontando para mesas inexistentes: ${orphanCount}` } : null,
      ...channelState.alerts,
    ].filter((alert): alert is SupportScanAlert => Boolean(alert)),
  };
}
