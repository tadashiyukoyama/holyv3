import {
  mysqlTable,
  varchar,
  text,
  int,
  boolean,
  timestamp,
  date,
  time,
  json,
  index,
  uniqueIndex,
} from "drizzle-orm/mysql-core";
import { randomUUID } from "node:crypto";

export const users = mysqlTable("users", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: varchar("role", { length: 32 }).notNull().default("admin"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const settings = mysqlTable("settings", {
  key: varchar("key", { length: 191 }).primaryKey(),
  value: text("value"),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const customers = mysqlTable(
  "customers",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    name: varchar("name", { length: 255 }).notNull(),
    company: varchar("company", { length: 255 }),
    phone: varchar("phone", { length: 32 }),
    notes: text("notes"),
    historySummary: text("history_summary"),
    lastContactAt: timestamp("last_contact_at", { mode: "date" }),
    lastChannel: varchar("last_channel", { length: 32 }),
    lastSector: varchar("last_sector", { length: 32 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    phoneIdx: index("customers_phone_idx").on(t.phone),
    nameIdx: index("customers_name_idx").on(t.name),
    companyIdx: index("customers_company_idx").on(t.company),
    lastContactIdx: index("customers_last_contact_idx").on(t.lastContactAt),
  })
);

export const diningRooms = mysqlTable("dining_rooms", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
  name: varchar("name", { length: 255 }).notNull(),
  houseKey: varchar("house_key", { length: 32 }),
  width: int("width").notNull().default(900),
  height: int("height").notNull().default(560),
  background: text("background"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
}, t => ({
  houseKeyUq: uniqueIndex("dining_rooms_house_key_uq").on(t.houseKey),
}));

export const tableGroups = mysqlTable(
  "table_groups",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    roomId: varchar("room_id", { length: 36 }).references(() => diningRooms.id, { onDelete: "set null" }),
    anchorTableId: varchar("anchor_table_id", { length: 36 }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    snapshot: json("snapshot").$type<Array<Record<string, unknown>> | null>(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    roomIdx: index("table_groups_room_idx").on(t.roomId),
    anchorIdx: index("table_groups_anchor_idx").on(t.anchorTableId),
  })
);

export const tables = mysqlTable(
  "tables",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    roomId: varchar("room_id", { length: 36 }).references(() => diningRooms.id, { onDelete: "set null" }),
    groupId: varchar("group_id", { length: 36 }).references(() => tableGroups.id, { onDelete: "set null" }),
    code: varchar("code", { length: 64 }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    capacity: int("capacity").notNull().default(2),
    shape: varchar("shape", { length: 16 }).notNull().default("round"),
    status: varchar("status", { length: 32 }).notNull().default("available"),
    mergeRole: varchar("merge_role", { length: 16 }).notNull().default("single"),
    isActive: boolean("is_active").notNull().default(true),
    x: int("x").notNull().default(10),
    y: int("y").notNull().default(10),
    w: int("w").notNull().default(90),
    h: int("h").notNull().default(90),
    rotation: int("rotation").notNull().default(0),
    notes: text("notes"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    roomIdx: index("tables_room_idx").on(t.roomId),
    groupIdx: index("tables_group_idx").on(t.groupId),
    codeIdx: index("tables_code_idx").on(t.code),
  })
);

export const reservations = mysqlTable(
  "reservations",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    code: varchar("code", { length: 64 }).notNull(),
    customerId: varchar("customer_id", { length: 36 }).references(() => customers.id, { onDelete: "set null" }),
    customerName: varchar("customer_name", { length: 255 }).notNull(),
    customerPhone: varchar("customer_phone", { length: 32 }),
    roomId: varchar("room_id", { length: 36 }).references(() => diningRooms.id, { onDelete: "set null" }),
    reservationDate: date("reservation_date", { mode: "string" }).notNull(),
    reservationTime: time("reservation_time").notNull(),
    partySize: int("party_size").notNull().default(2),
    status: varchar("status", { length: 32 }).notNull().default("pending"),
    tableId: varchar("table_id", { length: 36 }).references(() => tables.id, { onDelete: "set null" }),
    tableAssignedAt: timestamp("table_assigned_at", { mode: "date" }),
    notes: text("notes"),
    source: varchar("source", { length: 32 }).notNull().default("manual"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    dateIdx: index("reservations_date_idx").on(t.reservationDate),
    roomIdx: index("reservations_room_idx").on(t.roomId),
    tableIdx: index("reservations_table_idx").on(t.tableId),
  })
);

export const waitlist = mysqlTable(
  "waitlist",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    customerName: varchar("customer_name", { length: 255 }).notNull(),
    customerPhone: varchar("customer_phone", { length: 32 }),
    roomId: varchar("room_id", { length: 36 }).references(() => diningRooms.id, { onDelete: "set null" }),
    partySize: int("party_size").notNull().default(2),
    status: varchar("status", { length: 32 }).notNull().default("waiting"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    statusIdx: index("waitlist_status_idx").on(t.status),
    roomIdx: index("waitlist_room_idx").on(t.roomId),
  })
);

export const coupons = mysqlTable("coupons", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
  code: varchar("code", { length: 64 }).notNull().unique(),
  description: text("description"),
  couponType: varchar("coupon_type", { length: 32 }).notNull().default("percentage"),
  discountPercent: int("discount_percent").notNull().default(0),
  minimumPartySize: int("minimum_party_size").notNull().default(0),
  appliesToBirthday: boolean("applies_to_birthday").notNull().default(false),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const restaurantEvents = mysqlTable("restaurant_events", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
  title: varchar("title", { length: 255 }).notNull(),
  eventDate: date("event_date", { mode: "string" }).notNull(),
  houseKey: varchar("house_key", { length: 32 }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
}, t => ({
  houseKeyIdx: index("restaurant_events_house_key_idx").on(t.houseKey),
}));

// Support/Agent tables (subset inspired by app2)
export const supportAudit = mysqlTable("support_audit", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
  actor: varchar("actor", { length: 32 }).notNull().default("system"),
  action: varchar("action", { length: 255 }).notNull(),
  payload: json("payload").$type<Record<string, unknown> | null>(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const supportMessages = mysqlTable("support_messages", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
  sessionId: varchar("session_id", { length: 191 }).notNull(),
  role: varchar("role", { length: 16 }).notNull(),
  content: text("content").notNull(),
  meta: json("meta").$type<Record<string, unknown> | null>(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const memoryShort = mysqlTable("memory_short", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
  key: varchar("key", { length: 191 }).notNull(),
  value: text("value").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const memoryLong = mysqlTable("memory_long", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
  key: varchar("key", { length: 191 }).notNull(),
  value: text("value").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const messagingChannels = mysqlTable(
  "messaging_channels",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    code: varchar("code", { length: 32 }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    kind: varchar("kind", { length: 32 }).notNull().default("public"),
    provider: varchar("provider", { length: 64 }).notNull().default("manual"),
    enabled: boolean("enabled").notNull().default(true),
    config: json("config").$type<Record<string, unknown> | null>(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    codeIdx: uniqueIndex("messaging_channels_code_uq").on(t.code),
    kindIdx: index("messaging_channels_kind_idx").on(t.kind),
  })
);

export const messagingContacts = mysqlTable(
  "messaging_contacts",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    customerId: varchar("customer_id", { length: 36 }).references(() => customers.id, { onDelete: "set null" }),
    contactType: varchar("contact_type", { length: 32 }).notNull().default("customer"),
    displayName: varchar("display_name", { length: 255 }).notNull(),
    phone: varchar("phone", { length: 32 }),
    email: varchar("email", { length: 255 }),
    notes: text("notes"),
    profile: json("profile").$type<Record<string, unknown> | null>(),
    lastSeenAt: timestamp("last_seen_at", { mode: "date" }),
    sourceChannel: varchar("source_channel", { length: 32 }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    customerIdx: uniqueIndex("messaging_contacts_customer_uq").on(t.customerId),
    phoneIdx: index("messaging_contacts_phone_idx").on(t.phone),
    typeIdx: index("messaging_contacts_type_idx").on(t.contactType),
  })
);

export const messagingChannelIdentities = mysqlTable(
  "messaging_channel_identities",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    contactId: varchar("contact_id", { length: 36 }).notNull().references(() => messagingContacts.id, { onDelete: "cascade" }),
    channelCode: varchar("channel_code", { length: 32 }).notNull(),
    externalId: varchar("external_id", { length: 191 }).notNull(),
    externalHandle: varchar("external_handle", { length: 191 }),
    externalPhone: varchar("external_phone", { length: 32 }),
    isPrimary: boolean("is_primary").notNull().default(false),
    metadata: json("metadata").$type<Record<string, unknown> | null>(),
    lastSeenAt: timestamp("last_seen_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    contactIdx: index("messaging_channel_identities_contact_idx").on(t.contactId),
    channelExternalUq: uniqueIndex("messaging_channel_identities_channel_external_uq").on(t.channelCode, t.externalId),
  })
);

export const messagingConversations = mysqlTable(
  "messaging_conversations",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    contactId: varchar("contact_id", { length: 36 }).notNull().references(() => messagingContacts.id, { onDelete: "cascade" }),
    channelCode: varchar("channel_code", { length: 32 }).notNull(),
    status: varchar("status", { length: 32 }).notNull().default("open"),
    serviceSector: varchar("service_sector", { length: 32 }),
    priority: varchar("priority", { length: 16 }).notNull().default("normal"),
    summary: text("summary"),
    assignedUserId: varchar("assigned_user_id", { length: 36 }).references(() => users.id, { onDelete: "set null" }),
    reservationId: varchar("reservation_id", { length: 36 }).references(() => reservations.id, { onDelete: "set null" }),
    lastMessageAt: timestamp("last_message_at", { mode: "date" }),
    lastIncomingAt: timestamp("last_incoming_at", { mode: "date" }),
    lastOutgoingAt: timestamp("last_outgoing_at", { mode: "date" }),
    metadata: json("metadata").$type<Record<string, unknown> | null>(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    contactIdx: index("messaging_conversations_contact_idx").on(t.contactId),
    channelIdx: index("messaging_conversations_channel_idx").on(t.channelCode),
    reservationIdx: index("messaging_conversations_reservation_idx").on(t.reservationId),
    statusIdx: index("messaging_conversations_status_idx").on(t.status),
    serviceSectorIdx: index("messaging_conversations_service_sector_idx").on(t.serviceSector),
  })
);

export const messagingMessages = mysqlTable(
  "messaging_messages",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    conversationId: varchar("conversation_id", { length: 36 }).notNull().references(() => messagingConversations.id, { onDelete: "cascade" }),
    direction: varchar("direction", { length: 16 }).notNull(),
    role: varchar("role", { length: 16 }).notNull(),
    externalMessageId: varchar("external_message_id", { length: 191 }),
    content: text("content").notNull(),
    payload: json("payload").$type<Record<string, unknown> | null>(),
    status: varchar("status", { length: 32 }).notNull().default("received"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  t => ({
    conversationIdx: index("messaging_messages_conversation_idx").on(t.conversationId),
    externalIdx: uniqueIndex("messaging_messages_external_uq").on(t.externalMessageId),
    createdIdx: index("messaging_messages_created_idx").on(t.createdAt),
  })
);

export const messagingPreferences = mysqlTable(
  "messaging_preferences",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    contactId: varchar("contact_id", { length: 36 }).notNull().references(() => messagingContacts.id, { onDelete: "cascade" }),
    prefKey: varchar("pref_key", { length: 191 }).notNull(),
    prefValue: text("pref_value").notNull(),
    sourceChannel: varchar("source_channel", { length: 32 }),
    confidence: int("confidence").notNull().default(100),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    contactPrefUq: uniqueIndex("messaging_preferences_contact_pref_uq").on(t.contactId, t.prefKey),
    keyIdx: index("messaging_preferences_key_idx").on(t.prefKey),
  })
);

export const messagingAlerts = mysqlTable(
  "messaging_alerts",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    alertType: varchar("alert_type", { length: 64 }).notNull(),
    severity: varchar("severity", { length: 16 }).notNull().default("info"),
    title: varchar("title", { length: 255 }).notNull(),
    message: text("message").notNull(),
    deliveryChannel: varchar("delivery_channel", { length: 32 }).notNull().default("telegram"),
    contactId: varchar("contact_id", { length: 36 }).references(() => messagingContacts.id, { onDelete: "set null" }),
    conversationId: varchar("conversation_id", { length: 36 }).references(() => messagingConversations.id, { onDelete: "set null" }),
    reservationId: varchar("reservation_id", { length: 36 }).references(() => reservations.id, { onDelete: "set null" }),
    status: varchar("status", { length: 32 }).notNull().default("open"),
    payload: json("payload").$type<Record<string, unknown> | null>(),
    acknowledgedAt: timestamp("acknowledged_at", { mode: "date" }),
    resolvedAt: timestamp("resolved_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    statusIdx: index("messaging_alerts_status_idx").on(t.status),
    typeIdx: index("messaging_alerts_type_idx").on(t.alertType),
    reservationIdx: index("messaging_alerts_reservation_idx").on(t.reservationId),
  })
);

export const messagingActionOutbox = mysqlTable(
  "messaging_action_outbox",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    actionType: varchar("action_type", { length: 64 }).notNull(),
    status: varchar("status", { length: 32 }).notNull().default("queued"),
    dedupeKey: varchar("dedupe_key", { length: 191 }),
    payload: json("payload").$type<Record<string, unknown> | null>(),
    attemptCount: int("attempt_count").notNull().default(0),
    lastError: text("last_error"),
    availableAt: timestamp("available_at", { mode: "date" }).notNull().defaultNow(),
    processedAt: timestamp("processed_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    actionIdx: index("messaging_action_outbox_action_idx").on(t.actionType),
    statusIdx: index("messaging_action_outbox_status_idx").on(t.status),
    availableIdx: index("messaging_action_outbox_available_idx").on(t.availableAt),
    dedupeUq: uniqueIndex("messaging_action_outbox_dedupe_uq").on(t.dedupeKey),
  })
);

export const managerContacts = mysqlTable(
  "manager_contacts",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    contactType: varchar("contact_type", { length: 32 }).notNull().default("supplier"),
    name: varchar("name", { length: 255 }).notNull(),
    company: varchar("company", { length: 255 }),
    role: varchar("role", { length: 64 }),
    phone: varchar("phone", { length: 32 }),
    email: varchar("email", { length: 255 }),
    notes: text("notes"),
    metadata: json("metadata").$type<Record<string, unknown> | null>(),
    lastSeenAt: timestamp("last_seen_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    nameIdx: index("manager_contacts_name_idx").on(t.name),
    companyIdx: index("manager_contacts_company_idx").on(t.company),
    phoneIdx: index("manager_contacts_phone_idx").on(t.phone),
  })
);

export const managerTasks = mysqlTable(
  "manager_tasks",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    taskType: varchar("task_type", { length: 32 }).notNull().default("task"),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    status: varchar("status", { length: 32 }).notNull().default("open"),
    priority: varchar("priority", { length: 16 }).notNull().default("normal"),
    dueAt: timestamp("due_at", { mode: "date" }),
    contactId: varchar("contact_id", { length: 36 }).references(() => managerContacts.id, { onDelete: "set null" }),
    sourceAlertId: varchar("source_alert_id", { length: 36 }).references(() => messagingAlerts.id, { onDelete: "set null" }),
    sourceConversationId: varchar("source_conversation_id", { length: 36 }).references(() => messagingConversations.id, { onDelete: "set null" }),
    sourceReservationId: varchar("source_reservation_id", { length: 36 }).references(() => reservations.id, { onDelete: "set null" }),
    payload: json("payload").$type<Record<string, unknown> | null>(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    statusIdx: index("manager_tasks_status_idx").on(t.status),
    dueIdx: index("manager_tasks_due_idx").on(t.dueAt),
    typeIdx: index("manager_tasks_type_idx").on(t.taskType),
  })
);

export const managerDocuments = mysqlTable(
  "manager_documents",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID()),
    contactId: varchar("contact_id", { length: 36 }).references(() => managerContacts.id, { onDelete: "set null" }),
    title: varchar("title", { length: 255 }).notNull(),
    category: varchar("category", { length: 64 }).notNull().default("general"),
    description: text("description"),
    fileName: varchar("file_name", { length: 255 }),
    storagePath: varchar("storage_path", { length: 512 }),
    tags: json("tags").$type<string[] | null>(),
    status: varchar("status", { length: 32 }).notNull().default("active"),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  t => ({
    titleIdx: index("manager_documents_title_idx").on(t.title),
    categoryIdx: index("manager_documents_category_idx").on(t.category),
    statusIdx: index("manager_documents_status_idx").on(t.status),
  })
);

