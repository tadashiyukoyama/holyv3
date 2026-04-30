import { createContact, createCustomer, findContactByCustomerId, findContactById, findContactByPhone, findContactIdentity, findCustomerByPhone, listMessagingContacts as listMessagingContactsRepository, loadContactContext as loadContactContextRepository, loadConversationBundle as loadConversationBundleRepository, updateContact, updateCustomer, upsertContactIdentity } from "./repository";
import { isGenericDisplayName, normalizePhone } from "../../../messaging/conversationHelpers";
import type { PublicMessageInput } from "../core";

export async function ensureCustomerAndContact(input: PublicMessageInput) {
  const phone = normalizePhone(input.phone);
  const externalId = input.externalId.trim();
  const channelCode = input.channelCode;

  const identity = await findContactIdentity(channelCode, externalId);
  if (identity) {
    const contact = await findContactById(identity.contactId);
    if (!contact) throw new Error("contact_not_found");

    const nextDisplayName = isGenericDisplayName(input.displayName) ? contact.displayName : input.displayName;
    await updateContact(contact.id, {
      displayName: nextDisplayName,
      phone: phone ?? contact.phone,
      email: input.email ?? contact.email,
      sourceChannel: channelCode,
      lastSeenAt: new Date(),
      updatedAt: new Date(),
      notes: contact.notes,
      profile: input.metadata ?? contact.profile,
    });

    if (contact.customerId) {
      await updateCustomer(contact.customerId, {
        name: nextDisplayName,
        phone: phone ?? null,
        lastContactAt: new Date(),
        lastChannel: channelCode,
        updatedAt: new Date(),
      });
    }

    return contact;
  }

  const existingByPhone = phone ? await findContactByPhone(phone) : null;
  let contact = existingByPhone;

  let customerId: string | null = contact?.customerId ?? null;
  if (!customerId && phone) {
    const customer = await findCustomerByPhone(phone);
    if (customer) {
      customerId = customer.id;
      await updateCustomer(customer.id, {
        name: input.displayName || customer.name,
        phone,
        lastContactAt: new Date(),
        lastChannel: channelCode,
        updatedAt: new Date(),
      });
    }
  }

  if (!customerId) {
    customerId =
      (await createCustomer({
        name: isGenericDisplayName(input.displayName) ? "Visitante do site" : input.displayName,
        company: null,
        phone,
        notes: `Contato criado via ${channelCode}`,
        historySummary: `Contato criado via ${channelCode}`,
        lastContactAt: new Date(),
        lastChannel: channelCode,
      })) ?? null;
  }

  const existingByCustomer = customerId ? await findContactByCustomerId(customerId) : null;
  if (existingByCustomer && (!contact || existingByCustomer.id !== contact.id)) {
    contact = existingByCustomer;
  }

  if (!contact) {
    const contactId = await createContact({
      customerId,
      contactType: "customer",
      displayName: isGenericDisplayName(input.displayName) ? "Visitante do site" : input.displayName,
      phone,
      email: input.email ?? null,
      notes: input.metadata ? JSON.stringify(input.metadata) : null,
      profile: input.metadata ? { ...input.metadata, sourceChannel: channelCode } : null,
      lastSeenAt: new Date(),
      sourceChannel: channelCode,
    });
    if (!contactId) throw new Error("contact_insert_failed");

    contact = await findContactById(contactId);
  } else {
    await updateContact(contact.id, {
      customerId,
      displayName: isGenericDisplayName(input.displayName) ? contact.displayName : input.displayName,
      phone,
      email: input.email ?? contact.email,
      notes: input.metadata ? JSON.stringify(input.metadata) : contact.notes,
      profile: input.metadata
        ? {
            ...(contact.profile ?? {}),
            ...input.metadata,
            sourceChannel: channelCode,
          }
        : contact.profile,
      lastSeenAt: new Date(),
      sourceChannel: channelCode,
      updatedAt: new Date(),
    });
  }

  if (!contact) throw new Error("contact_not_found");

  await upsertContactIdentity({
    contactId: contact.id,
    channelCode,
    externalId,
    externalHandle: input.displayName,
    externalPhone: phone,
    metadata: input.metadata ?? null,
    lastSeenAt: new Date(),
  });

  return contact;
}

export async function loadContactContext(contactId: string) {
  return loadContactContextRepository(contactId);
}

export async function listMessagingContacts(limit = 50, q?: string) {
  return listMessagingContactsRepository(limit, q);
}

export async function getConversationBundle(conversationId: string) {
  return loadConversationBundleRepository(conversationId);
}
