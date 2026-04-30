import { eq } from "drizzle-orm";
import { db, schema } from "../../../../db";

type ManagerContactValues = {
  contactType: string;
  name: string;
  company: string | null;
  role: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
  metadata: Record<string, unknown> | null;
};

export async function findManagerContactsByPhone(phone: string) {
  return db.select().from(schema.managerContacts).where(eq(schema.managerContacts.phone, phone)).limit(1);
}

export async function findManagerContactsByEmail(email: string) {
  return db.select().from(schema.managerContacts).where(eq(schema.managerContacts.email, email)).limit(1);
}

export async function findManagerContactsByName(name: string) {
  return db.select().from(schema.managerContacts).where(eq(schema.managerContacts.name, name)).limit(1);
}

export async function findManagerContactsByCompany(company: string) {
  return db.select().from(schema.managerContacts).where(eq(schema.managerContacts.company, company)).limit(1);
}

export async function loadManagerContactById(id: string) {
  return db.select().from(schema.managerContacts).where(eq(schema.managerContacts.id, id)).limit(1);
}

export async function updateManagerContact(id: string, values: ManagerContactValues) {
  await db
    .update(schema.managerContacts)
    .set({
      ...values,
      lastSeenAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(schema.managerContacts.id, id));

  const rows = await loadManagerContactById(id);
  return rows[0] ?? null;
}

export async function insertManagerContact(values: ManagerContactValues) {
  const inserted = await db
    .insert(schema.managerContacts)
    .values({
      ...values,
      lastSeenAt: new Date(),
    })
    .$returningId();

  const id = inserted[0]?.id;
  if (!id) throw new Error("manager_contact_insert_failed");
  const rows = await loadManagerContactById(id);
  return rows[0] ?? null;
}
