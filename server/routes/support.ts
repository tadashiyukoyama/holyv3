import { Router } from "express";
import { z } from "zod";
import { and, count, eq, isNotNull, isNull } from "drizzle-orm";
import { requirePermission } from "../auth/permissions";
import { db, schema } from "../db";
import { isVisibleTable } from "../tables/utils";
import { syncMessagingChannelsFromSettings } from "../messaging/service";

type ToolId = "db_scan" | "run_checklist" | "fix_inconsistencies";

const CHANNEL_SYNC_RULES = [
  { code: "whatsapp", enabledKey: "whatsapp_enabled" },
  { code: "instagram", enabledKey: "instagram_enabled" },
  { code: "telegram", enabledKey: "telegram_enabled" },
  { code: "site_chat", enabledKey: "site_chat_enabled" },
] as const;

const tools: { id: ToolId; title: string; description: string }[] = [
  { id: "db_scan", title: "Varredura do banco", description: "Contagens e alertas rápidos (órfãos, status inválidos, etc.)." },
  { id: "run_checklist", title: "Rodar checklist", description: "Checklist operacional (pré-abertura / fechamento)." },
  { id: "fix_inconsistencies", title: "Corrigir inconsistências", description: "Ajustes automáticos seguros (ex.: waitlist seated sem mesa)." },
];

export const requireSupportRead = requirePermission("support:read");
export const requireSupportExecute = requirePermission("support:execute");

function isTruthySetting(value?: string | null) {
  return value === "true" || value === "1" || value === "on";
}

async function getChannelSyncAlerts() {
  const [settingsRows, channelsRows] = await Promise.all([db.select().from(schema.settings), db.select().from(schema.messagingChannels)]);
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

async function dbScan() {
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
    ].filter(Boolean),
  };
}

async function runChecklist(kind: "open" | "close") {
  const scan = await dbScan();
  const items =
    kind === "open"
      ? [
          { id: "db", ok: true, message: "Banco acessível" },
          { id: "tables", ok: scan.counts.tables > 0, message: "Mesas cadastradas" },
          { id: "alerts", ok: scan.alerts.length === 0, message: "Sem alertas críticos" },
        ]
      : [
          { id: "pending", ok: true, message: "Conferir reservas pendentes" },
          { id: "backups", ok: true, message: "Backup agendado (infra principal)" },
        ];

  return { kind, items, scan };
}

async function fixInconsistencies() {
  const repairedChannels = await syncMessagingChannelsFromSettings();
  const scan = await dbScan();
  return {
    ok: true,
    repairs: [
      {
        id: "channel_sync",
        channels: repairedChannels.map(channel => ({ code: channel.code, enabled: channel.enabled })),
      },
    ],
    scan,
  };
}

async function logAudit(action: string, payload: Record<string, unknown> | null = null) {
  await db.insert(schema.supportAudit).values({
    actor: "support",
    action,
    payload,
  });
}

export function supportRouter() {
  const r = Router();

  r.get("/tools", requireSupportRead, async (_req, res) => res.json({ tools }));

  r.get("/history", requireSupportRead, async (req, res) => {
    const sessionId = typeof req.query.sessionId === "string" ? req.query.sessionId.trim() : "";
    if (!sessionId) return res.status(400).json({ error: "invalid_body" });

    const messages = await db
      .select()
      .from(schema.supportMessages)
      .where(eq(schema.supportMessages.sessionId, sessionId))
      .orderBy(schema.supportMessages.createdAt);

    return res.json({ sessionId, messages });
  });

  r.post("/scan", requireSupportExecute, async (_req, res) => {
    const result = await dbScan();
    await logAudit("support.scan", result);
    return res.json(result);
  });

  r.post("/tool", requireSupportExecute, async (req, res) => {
    const body = z
      .object({
        id: z.enum(["db_scan", "run_checklist", "fix_inconsistencies"]),
        args: z.any().optional(),
      })
      .safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    let result: any = null;
    if (body.data.id === "db_scan") result = await dbScan();
    if (body.data.id === "run_checklist") {
      const kind = body.data.args?.kind === "close" ? "close" : "open";
      result = await runChecklist(kind);
    }
    if (body.data.id === "fix_inconsistencies") result = await fixInconsistencies();

    await logAudit(`support.tool.${body.data.id}`, { args: body.data.args ?? null, result });
    return res.json({ ok: true, result });
  });

  r.post("/chat", requireSupportExecute, async (req, res) => {
    const body = z.object({ sessionId: z.string().min(1), message: z.string().min(1) }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });

    const { sessionId, message } = body.data;
    await db.insert(schema.supportMessages).values({ sessionId, role: "user", content: message });

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ error: "openai_not_configured" });
    }

    try {
      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          messages: [
            { role: "system", content: "Você é um agente de suporte do sistema de reservas Holy Water. Seja direto e operacional." },
            { role: "user", content: message },
          ],
          temperature: 0.2,
        }),
      });

      if (!resp.ok) {
        const t = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${t.slice(0, 400)}`);
      }

      const data: any = await resp.json();
      const reply = data?.choices?.[0]?.message?.content?.trim() || "Sem resposta.";
      await db.insert(schema.supportMessages).values({ sessionId, role: "assistant", content: reply });
      return res.json({ reply, mode: "openai" });
    } catch (e: any) {
      const reply = `Falha ao chamar OpenAI: ${e?.message || "erro"}`;
      await db.insert(schema.supportMessages).values({ sessionId, role: "assistant", content: reply });
      return res.status(500).json({ error: "openai_error", reply });
    }
  });

  return r;
}
