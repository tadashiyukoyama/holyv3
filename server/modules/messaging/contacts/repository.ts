import { and, desc, eq, like, or } from "drizzle-orm";
import { db, schema } from "../../../db";
import type { PublicChannelCode } from "../core";
import type {
  ContactContext,
  ContactIdentityLookup,
  ConversationBundle,
  MessagingContactRow,
  MessagingCustomerRow,
} from "./types";

export async function findContactIdentity(channelCode: PublicChannelCode, externalId: string): Promise<ContactIdentityLookup | null> {
  const rows = await db
    .select({
      identityId: schema.messagingChannelIdentities.id,
      contactId: schema.messagingChannelIdentities.contactId,
      externalId: schema.messagingChannelIdentities.externalId,
    })
    .from(schema.messagingChannelIdentities)
    .where(and(eq(schema.messagingChannelIdentities.channelCode, channelCode), eq(schema.messagingChannelIdentities.externalId, externalId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function findContactById(contactId: string): Promise<MessagingContactRow | null> {
  const rows = await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.id, contactId)).limit(1);
  return rows[0] ?? null;
}

export async function findContactByPhone(phone: string): Promise<MessagingContactRow | null> {
  const rows = await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.phone, phone)).limit(1);
  return rows[0] ?? null;
}

export async function findCustomerByPhone(phone: string): Promise<MessagingCustomerRow | null> {
  const rows = await db.select().from(schema.customers).where(eq(schema.customers.phone, phone)).limit(1);
  return rows[0] ?? null;
}

export async function findContactByCustomerId(customerId: string): Promise<MessagingContactRow | null> {
  const rows = await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.customerId, customerId)).limit(1);
  return rows[0] ?? null;
}

export async function createCustomer(input: {
  name: string;
  company: string | null;
  phone: string | null;
  notes: string | null;
  historySummary: string | null;
  lastContactAt: Date;
  lastChannel: string;
}) {
  const inserted = await db
    .insert(schema.customers)
    .values({
      name: input.name,
      company: input.company,
      phone: input.phone,
      notes: input.notes,
      historySummary: input.historySummary,
      lastContactAt: input.lastContactAt,
      lastChannel: input.lastChannel,
    })
    .$returningId();

  return inserted[0]?.id ?? null;
}

export async function updateCustomer(customerId: string, patch: Partial<MessagingCustomerRow>) {
  await db.update(schema.customers).set(patch).where(eq(schema.customers.id, customerId));
}

export async function createContact(input: {
  customerId: string | null;
  contactType: "customer";
  displayName: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  profile: Record<string, unknown> | null;
  lastSeenAt: Date;
  sourceChannel: string;
}) {
  const inserted = await db
    .insert(schema.messagingContacts)
    .values({
      customerId: input.customerId,
      contactType: input.contactType,
      displayName: input.displayName,
      phone: input.phone,
      email: input.email,
      notes: input.notes,
      profile: input.profile,
      lastSeenAt: input.lastSeenAt,
      sourceChannel: input.sourceChannel,
    })
    .$returningId();

  return inserted[0]?.id ?? null;
}

export async function updateContact(contactId: string, patch: Partial<MessagingContactRow>) {
  await db.update(schema.messagingContacts).set(patch).where(eq(schema.messagingContacts.id, contactId));
}

export async function upsertContactIdentity(input: {
  contactId: string;
  channelCode: PublicChannelCode;
  externalId: string;
  externalHandle: string;
  externalPhone: string | null;
  metadata: Record<string, unknown> | null;
  lastSeenAt: Date;
}) {
  await db
    .insert(schema.messagingChannelIdentities)
    .values({
      contactId: input.contactId,
      channelCode: input.channelCode,
      externalId: input.externalId,
      externalHandle: input.externalHandle,
      externalPhone: input.externalPhone,
      isPrimary: true,
      metadata: input.metadata,
      lastSeenAt: input.lastSeenAt,
    })
    .onDuplicateKeyUpdate({
      set: {
        contactId: input.contactId,
        externalHandle: input.externalHandle,
        externalPhone: input.externalPhone,
        isPrimary: true,
        metadata: input.metadata,
        lastSeenAt: input.lastSeenAt,
        updatedAt: new Date(),
      },
    });
}

export async function listMessagingContacts(limit = 50, q?: string): Promise<MessagingContactRow[]> {
  const query = q?.trim();
  if (query) {
    return db
      .select()
      .from(schema.messagingContacts)
      .where(
        or(
          like(schema.messagingContacts.displayName, `%${query}%`),
          like(schema.messagingContacts.phone, `%${query}%`),
          like(schema.messagingContacts.email, `%${query}%`),
          like(schema.messagingContacts.notes, `%${query}%`)
        )
      )
      .orderBy(desc(schema.messagingContacts.updatedAt))
      .limit(limit);
  }

  return db.select().from(schema.messagingContacts).orderBy(desc(schema.messagingContacts.updatedAt)).limit(limit);
}

export async function loadContactContext(contactId: string): Promise<ContactContext> {
  const contactRows = await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.id, contactId)).limit(1);
  const contact = contactRows[0] ?? null;
  if (!contact) throw new Error("contact_not_found");

  const customerRows = contact.customerId
    ? await db.select().from(schema.customers).where(eq(schema.customers.id, contact.customerId)).limit(1)
    : [];
  const customer = customerRows[0] ?? null;

  const identities = await db.select().from(schema.messagingChannelIdentities).where(eq(schema.messagingChannelIdentities.contactId, contactId)).orderBy(desc(schema.messagingChannelIdentities.updatedAt));
  const preferences = await db.select().from(schema.messagingPreferences).where(eq(schema.messagingPreferences.contactId, contactId)).orderBy(desc(schema.messagingPreferences.updatedAt));
  const conversations = await db
    .select()
    .from(schema.messagingConversations)
    .where(eq(schema.messagingConversations.contactId, contactId))
    .orderBy(desc(schema.messagingConversations.lastMessageAt), desc(schema.messagingConversations.updatedAt))
    .limit(3);

  return { contact, customer, identities, preferences, conversations };
}

export async function loadConversationBundle(conversationId: string): Promise<ConversationBundle | null> {
  const conversationRows = await db.select().from(schema.messagingConversations).where(eq(schema.messagingConversations.id, conversationId)).limit(1);
  const conversation = conversationRows[0] ?? null;
  if (!conversation) return null;

  const contactRows = await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.id, conversation.contactId)).limit(1);
  const contact = contactRows[0] ?? null;
  const identities = await db.select().from(schema.messagingChannelIdentities).where(eq(schema.messagingChannelIdentities.contactId, conversation.contactId)).orderBy(desc(schema.messagingChannelIdentities.updatedAt));
  const preferences = await db.select().from(schema.messagingPreferences).where(eq(schema.messagingPreferences.contactId, conversation.contactId)).orderBy(desc(schema.messagingPreferences.updatedAt));
  const messages = await db.select().from(schema.messagingMessages).where(eq(schema.messagingMessages.conversationId, conversation.id)).orderBy(schema.messagingMessages.createdAt);
  const alerts = await db.select().from(schema.messagingAlerts).where(eq(schema.messagingAlerts.conversationId, conversation.id)).orderBy(desc(schema.messagingAlerts.createdAt));

  return { conversation, contact, identities, preferences, messages, alerts };
}
