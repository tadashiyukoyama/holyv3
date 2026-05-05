import { createContact, createCustomer, findContactByCustomerId, findContactById, findContactByPhone, findContactIdentity, findCustomerByPhone, listMessagingContacts as listMessagingContactsRepository, loadContactContext as loadContactContextRepository, updateContact, updateCustomer, upsertContactIdentity } from "./repository";
import { isGenericDisplayName, normalizePhone } from "../../../messaging/conversationHelpers";
import type { ContactCaptureInput, PublicMessageInput } from "../core";

function readMetadataText(metadata: Record<string, unknown> | null | undefined, ...keys: string[]) {
  for (const key of keys) {
    const value = metadata?.[key];
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed) return trimmed;
    }
  }
  return "";
}

function resolveContactDisplayName(input: ContactCaptureInput) {
  const metadataName = readMetadataText(input.metadata, "contactName", "senderName");
  if (metadataName && !isGenericDisplayName(metadataName)) {
    return metadataName;
  }

  const metadataHandle = readMetadataText(input.metadata, "senderUsername", "instagramSenderUsername");
  if (metadataHandle) {
    return metadataHandle;
  }

  return isGenericDisplayName(input.displayName) ? "" : input.displayName.trim();
}

function resolveContactHandle(input: ContactCaptureInput, displayName: string) {
  const metadataHandle = readMetadataText(input.metadata, "senderUsername", "instagramSenderUsername");
  if (metadataHandle) {
    return metadataHandle;
  }

  const metadataName = readMetadataText(input.metadata, "contactName", "senderName");
  if (metadataName && metadataName !== displayName) {
    return metadataName;
  }

  return isGenericDisplayName(displayName) ? null : displayName;
}

function mergeContactProfile(
  currentProfile: Record<string, unknown> | null | undefined,
  input: ContactCaptureInput
) {
  if (!input.metadata) return currentProfile ?? null;

  return {
    ...(currentProfile ?? {}),
    ...input.metadata,
    sourceChannel: input.channelCode,
  };
}

export function buildContactCaptureInput(input: PublicMessageInput): ContactCaptureInput {
  return {
    channelCode: input.channelCode,
    externalId: input.externalId.trim(),
    displayName: input.displayName.trim(),
    phone: normalizePhone(input.phone),
    email: input.email?.trim() || null,
    metadata: input.metadata ?? null,
    preferences: input.preferences ?? null,
  };
}

export async function ensureCustomerAndContact(input: ContactCaptureInput) {
  const phone = normalizePhone(input.phone);
  const externalId = input.externalId.trim();
  const channelCode = input.channelCode;
  const resolvedDisplayName = resolveContactDisplayName(input);
  const canonicalDisplayName = resolvedDisplayName || input.displayName.trim();
  const externalHandle = resolveContactHandle(input, canonicalDisplayName);
  const profile = mergeContactProfile(null, input);

  const identity = await findContactIdentity(channelCode, externalId);
  if (identity) {
    const contact = await findContactById(identity.contactId);
    if (!contact) throw new Error("contact_not_found");

    const nextDisplayName = resolvedDisplayName || (isGenericDisplayName(input.displayName) ? contact.displayName : input.displayName.trim());
    const nextProfile = mergeContactProfile(contact.profile, input);
    await updateContact(contact.id, {
      displayName: nextDisplayName,
      phone: phone ?? contact.phone,
      email: input.email ?? contact.email,
      sourceChannel: channelCode,
      lastSeenAt: new Date(),
      updatedAt: new Date(),
      notes: contact.notes,
      profile: nextProfile,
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

    await upsertContactIdentity({
      contactId: contact.id,
      channelCode,
      externalId,
      externalHandle: externalHandle ?? nextDisplayName,
      externalPhone: phone,
      metadata: input.metadata ?? null,
      lastSeenAt: new Date(),
    });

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
        name: resolvedDisplayName || (isGenericDisplayName(input.displayName) ? customer.name : input.displayName.trim()),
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
        name: canonicalDisplayName,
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
      displayName: canonicalDisplayName,
      phone,
      email: input.email ?? null,
      notes: input.metadata ? JSON.stringify(input.metadata) : null,
      profile,
      lastSeenAt: new Date(),
      sourceChannel: channelCode,
    });
    if (!contactId) throw new Error("contact_insert_failed");

    contact = await findContactById(contactId);
  } else {
    await updateContact(contact.id, {
      customerId,
      displayName: resolvedDisplayName || (isGenericDisplayName(input.displayName) ? contact.displayName : input.displayName.trim()),
      phone,
      email: input.email ?? contact.email,
      notes: input.metadata ? JSON.stringify(input.metadata) : contact.notes,
      profile: mergeContactProfile(contact.profile, input),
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
    externalHandle: externalHandle ?? canonicalDisplayName,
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
