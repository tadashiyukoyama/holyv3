import { eq } from "drizzle-orm";
import { db, schema } from "../db";
import { appendHistoryEntry, buildCustomerHistoryEntry, normalizePhone } from "./conversationHelpers";
import { serviceSectorLabel, type PublicServiceSector } from "./serviceTaxonomy";

export async function updateCustomerServiceSnapshot(params: {
  customerId: string | null;
  contactId: string;
  channelCode: string;
  sector: PublicServiceSector;
  message: string;
  reply?: string | null;
  name?: string | null;
  phone?: string | null;
  company?: string | null;
}) {
  if (!params.customerId) return;

  const rows = await db.select().from(schema.customers).where(eq(schema.customers.id, params.customerId)).limit(1);
  const customer = rows[0] ?? null;
  if (!customer) return;

  const nextHistorySummary = appendHistoryEntry(customer.historySummary ?? null, buildCustomerHistoryEntry(params));
  const nextName = params.name?.trim() || customer.name;
  const nextPhone = normalizePhone(params.phone?.trim() || customer.phone) ?? customer.phone ?? null;
  const nextCompany = (params.company?.trim() || customer.company) ?? null;

  await db
    .update(schema.customers)
    .set({
      name: nextName,
      company: nextCompany,
      phone: nextPhone,
      historySummary: nextHistorySummary,
      lastContactAt: new Date(),
      lastChannel: params.channelCode,
      lastSector: params.sector,
      updatedAt: new Date(),
    })
    .where(eq(schema.customers.id, params.customerId));

  const contactRows = await db.select().from(schema.messagingContacts).where(eq(schema.messagingContacts.id, params.contactId)).limit(1);
  const contact = contactRows[0] ?? null;
  if (!contact) return;

  const nextProfile = {
    ...(contact.profile ?? {}),
    lastSector: params.sector,
    lastChannel: params.channelCode,
    company: nextCompany,
    historySummary: nextHistorySummary,
  };

  await db
    .update(schema.messagingContacts)
    .set({
      displayName: nextName,
      phone: nextPhone,
      notes: contact.notes,
      profile: nextProfile,
      lastSeenAt: new Date(),
      sourceChannel: params.channelCode,
      updatedAt: new Date(),
    })
    .where(eq(schema.messagingContacts.id, params.contactId));
}

export async function syncConversationServiceContext(params: {
  conversationId: string;
  sector: PublicServiceSector;
  priority?: string;
  metadataPatch?: Record<string, unknown>;
}) {
  const rows = await db.select().from(schema.messagingConversations).where(eq(schema.messagingConversations.id, params.conversationId)).limit(1);
  const conversation = rows[0] ?? null;
  if (!conversation) return null;

  const nextMetadata = {
    ...(conversation.metadata ?? {}),
    ...(params.metadataPatch ?? {}),
    serviceSector: params.sector,
    servicePriority: params.priority ?? "normal",
    serviceSectorUpdatedAt: new Date().toISOString(),
  };
  await db
    .update(schema.messagingConversations)
    .set({
      serviceSector: params.sector,
      priority: params.priority ?? conversation.priority ?? "normal",
      metadata: nextMetadata,
      updatedAt: new Date(),
    })
    .where(eq(schema.messagingConversations.id, params.conversationId));

  return nextMetadata;
}
