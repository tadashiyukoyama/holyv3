import { normalizePhone } from "../../../../messaging/conversationHelpers";
import { findManagerContactsByCompany, findManagerContactsByEmail, findManagerContactsByName, findManagerContactsByPhone, insertManagerContact, updateManagerContact } from "./repository";
import type { ManagerContactInput } from "./types";

export async function createManagerContact(input: ManagerContactInput) {
  const phone = normalizePhone(input.phone);
  let existingRows = phone ? await findManagerContactsByPhone(phone) : [];
  if (!existingRows.length && input.email) {
    existingRows = await findManagerContactsByEmail(input.email);
  }
  if (!existingRows.length) {
    existingRows = await findManagerContactsByName(input.name);
  }
  if (!existingRows.length && input.company) {
    existingRows = await findManagerContactsByCompany(input.company);
  }

  const existing = existingRows[0] ?? null;
  if (existing) {
    return updateManagerContact(existing.id, {
      contactType: input.contactType ?? existing.contactType ?? "supplier",
      name: input.name,
      company: input.company ?? existing.company ?? null,
      role: input.role ?? existing.role ?? null,
      phone,
      email: input.email ?? existing.email ?? null,
      notes: input.notes ?? existing.notes ?? null,
      metadata: input.metadata ?? existing.metadata ?? null,
    });
  }

  return insertManagerContact({
    contactType: input.contactType ?? "supplier",
    name: input.name,
    company: input.company ?? null,
    role: input.role ?? null,
    phone,
    email: input.email ?? null,
    notes: input.notes ?? null,
    metadata: input.metadata ?? null,
  });
}
