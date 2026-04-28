import { eq, desc, and, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, chatSessions, chatMessages, reservations, systemSettings, InsertChatSession, InsertChatMessage, InsertReservation } from "../drizzle/schema";
import { ENV } from './_core/env';

export type ChatSessionStatus = "open" | "needs_human" | "resolved";

let _db: ReturnType<typeof drizzle> | null = null;
let _schemaBootstrap: Promise<void> | null = null;

type ColumnRow = { COLUMN_NAME?: string; column_name?: string };

const LEGACY_CHAT_SESSIONS_DDL = `
CREATE TABLE IF NOT EXISTS \`chat_sessions\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`sessionId\` varchar(128) NOT NULL,
  \`clientName\` varchar(255),
  \`clientPhone\` varchar(32),
  \`clientEmail\` varchar(320),
  \`status\` enum('open','needs_human','resolved') NOT NULL DEFAULT 'open',
  \`lastAlertType\` varchar(64),
  \`lastAlertAt\` timestamp,
  \`lastActivity\` timestamp NOT NULL DEFAULT (now()),
  \`createdAt\` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT \`chat_sessions_id\` PRIMARY KEY(\`id\`),
  CONSTRAINT \`chat_sessions_sessionId_unique\` UNIQUE(\`sessionId\`)
)`;

const LEGACY_CHAT_MESSAGES_DDL = `
CREATE TABLE IF NOT EXISTS \`chat_messages\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`sessionId\` varchar(128) NOT NULL,
  \`role\` enum('user','assistant','system') NOT NULL,
  \`content\` text NOT NULL,
  \`sentToWebhook\` boolean DEFAULT false,
  \`webhookResponse\` text,
  \`createdAt\` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT \`chat_messages_id\` PRIMARY KEY(\`id\`)
)`;

const LEGACY_RESERVATIONS_DDL = `
CREATE TABLE IF NOT EXISTS \`reservations\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`sessionId\` varchar(128),
  \`clientName\` varchar(255) NOT NULL,
  \`clientPhone\` varchar(32) NOT NULL,
  \`clientEmail\` varchar(320),
  \`date\` varchar(20) NOT NULL,
  \`time\` varchar(10) NOT NULL,
  \`partySize\` int NOT NULL,
  \`observations\` text,
  \`status\` enum('pending','confirmed','cancelled') NOT NULL DEFAULT 'pending',
  \`createdAt\` timestamp NOT NULL DEFAULT (now()),
  \`updatedAt\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT \`reservations_id\` PRIMARY KEY(\`id\`)
)`;

const LEGACY_SYSTEM_SETTINGS_DDL = `
CREATE TABLE IF NOT EXISTS \`system_settings\` (
  \`id\` int AUTO_INCREMENT NOT NULL,
  \`key\` varchar(128) NOT NULL,
  \`value\` text,
  \`updatedAt\` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT \`system_settings_id\` PRIMARY KEY(\`id\`),
  CONSTRAINT \`system_settings_key_unique\` UNIQUE(\`key\`)
)`;

async function tableColumns(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, tableName: string) {
  const rows = await db.execute(sql.raw(`
    SELECT COLUMN_NAME
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = '${tableName}'
  `)) as ColumnRow[];
  return new Set(rows.map(row => row.COLUMN_NAME ?? row.column_name).filter((column): column is string => Boolean(column)));
}

async function ensureColumn(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  tableName: string,
  columnName: string,
  definition: string,
) {
  const columns = await tableColumns(db, tableName);
  if (columns.has(columnName)) return;
  await db.execute(sql.raw(`ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${definition}`));
}

async function bootstrapLegacySiteSchema(db: NonNullable<Awaited<ReturnType<typeof getDb>>>) {
  await db.execute(sql.raw(LEGACY_CHAT_SESSIONS_DDL));
  await db.execute(sql.raw(LEGACY_CHAT_MESSAGES_DDL));
  await db.execute(sql.raw(LEGACY_RESERVATIONS_DDL));
  await db.execute(sql.raw(LEGACY_SYSTEM_SETTINGS_DDL));

  await ensureColumn(db, "chat_sessions", "status", "enum('open','needs_human','resolved') NOT NULL DEFAULT 'open'");
  await ensureColumn(db, "chat_sessions", "lastAlertType", "varchar(64)");
  await ensureColumn(db, "chat_sessions", "lastAlertAt", "timestamp");
  await ensureColumn(db, "chat_messages", "sentToWebhook", "boolean DEFAULT false");
  await ensureColumn(db, "chat_messages", "webhookResponse", "text");
}

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  if (_db && !_schemaBootstrap) {
    _schemaBootstrap = bootstrapLegacySiteSchema(_db).catch(error => {
      console.warn("[Database] Legacy site schema bootstrap failed:", error);
    });
  }
  if (_schemaBootstrap) {
    await _schemaBootstrap;
  }
  return _db;
}

// ─── Users ───────────────────────────────────────────────────────────────────

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;

  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};
    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value || null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) values.lastSignedIn = new Date();
    if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── Chat Sessions ────────────────────────────────────────────────────────────

export async function getOrCreateSession(sessionId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const existing = await db.select().from(chatSessions).where(eq(chatSessions.sessionId, sessionId)).limit(1);
  if (existing.length > 0) {
    await db.update(chatSessions).set({ lastActivity: new Date() }).where(eq(chatSessions.sessionId, sessionId));
    return existing[0];
  }

  await db.insert(chatSessions).values({ sessionId, lastActivity: new Date() });
  const created = await db.select().from(chatSessions).where(eq(chatSessions.sessionId, sessionId)).limit(1);
  return created[0];
}

export async function updateSessionInfo(sessionId: string, info: {
  clientName?: string;
  clientPhone?: string;
  clientEmail?: string;
  status?: ChatSessionStatus;
  lastAlertType?: string | null;
  lastAlertAt?: Date | null;
}) {
  const db = await getDb();
  if (!db) return;
  await db.update(chatSessions).set({ ...info, lastActivity: new Date() }).where(eq(chatSessions.sessionId, sessionId));
}

export async function getAllSessions() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(chatSessions).orderBy(desc(chatSessions.lastActivity));
}

// ─── Chat Messages ────────────────────────────────────────────────────────────

export async function saveMessage(data: InsertChatMessage) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(chatMessages).values(data);
}

export async function getSessionMessages(sessionId: string, limit = 20) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(chatMessages)
    .where(eq(chatMessages.sessionId, sessionId))
    .orderBy(desc(chatMessages.createdAt))
    .limit(limit)
    .then(rows => rows.reverse());
}

export async function getAllMessages() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(chatMessages).orderBy(desc(chatMessages.createdAt)).limit(100);
}

// ─── Reservations ─────────────────────────────────────────────────────────────

export async function createReservation(data: InsertReservation) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(reservations).values(data);
  const created = await db.select().from(reservations)
    .where(and(eq(reservations.clientPhone, data.clientPhone), eq(reservations.date, data.date)))
    .orderBy(desc(reservations.createdAt)).limit(1);
  return created[0];
}

export async function getAllReservations() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(reservations).orderBy(desc(reservations.createdAt));
}

export async function updateReservationStatus(id: number, status: "pending" | "confirmed" | "cancelled") {
  const db = await getDb();
  if (!db) return;
  await db.update(reservations).set({ status }).where(eq(reservations.id, id));
}

// ─── System Settings ──────────────────────────────────────────────────────────

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(systemSettings).where(eq(systemSettings.key, key)).limit(1);
  return result.length > 0 ? (result[0].value ?? null) : null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.insert(systemSettings).values({ key, value }).onDuplicateKeyUpdate({ set: { value } });
}

export async function getAllSettings(): Promise<Record<string, string>> {
  const db = await getDb();
  if (!db) return {};
  const rows = await db.select().from(systemSettings);
  return Object.fromEntries(rows.map(r => [r.key, r.value ?? ""]));
}
