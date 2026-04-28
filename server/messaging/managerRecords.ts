import { eq } from "drizzle-orm";
import { db, schema } from "../db";
import { notifyTelegramManager } from "./managerNotifications";
import { normalizePhone } from "./conversationHelpers";
import {
  buildTelegramExecutiveText,
  formatExecutiveChannelLabel,
  formatExecutivePriorityLabel,
} from "./telegramExecutiveFormat";
import type { ManagerDocumentInput, ManagerTaskInput } from "./service";

export function hasTelegramSource(payload?: Record<string, unknown> | null) {
  return typeof payload?.source === "string" && payload.source === "telegram";
}

export async function createManagerContact(input: NonNullable<ManagerTaskInput["contact"]>) {
  const phone = normalizePhone(input.phone);
  let existingRows = phone
    ? await db.select().from(schema.managerContacts).where(eq(schema.managerContacts.phone, phone)).limit(1)
    : [];
  if (!existingRows.length && input.email) {
    existingRows = await db.select().from(schema.managerContacts).where(eq(schema.managerContacts.email, input.email)).limit(1);
  }
  if (!existingRows.length) {
    existingRows = await db.select().from(schema.managerContacts).where(eq(schema.managerContacts.name, input.name)).limit(1);
  }
  if (!existingRows.length && input.company) {
    existingRows = await db.select().from(schema.managerContacts).where(eq(schema.managerContacts.company, input.company)).limit(1);
  }
  const existing = existingRows[0] ?? null;
  if (existing) {
    await db
      .update(schema.managerContacts)
      .set({
        contactType: input.contactType ?? existing.contactType,
        name: input.name,
        company: input.company ?? existing.company,
        role: input.role ?? existing.role,
        phone,
        email: input.email ?? existing.email,
        notes: input.notes ?? existing.notes,
        metadata: input.metadata ?? existing.metadata,
        lastSeenAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.managerContacts.id, existing.id));
    const rows = await db.select().from(schema.managerContacts).where(eq(schema.managerContacts.id, existing.id)).limit(1);
    return rows[0] ?? null;
  }

  const inserted = await db
    .insert(schema.managerContacts)
    .values({
      contactType: input.contactType ?? "supplier",
      name: input.name,
      company: input.company ?? null,
      role: input.role ?? null,
      phone,
      email: input.email ?? null,
      notes: input.notes ?? null,
      metadata: input.metadata ?? null,
      lastSeenAt: new Date(),
    })
    .$returningId();

  const id = inserted[0]?.id;
  if (!id) throw new Error("manager_contact_insert_failed");
  const rows = await db.select().from(schema.managerContacts).where(eq(schema.managerContacts.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createManagerTask(input: ManagerTaskInput) {
  const managerContact = input.contact ? await createManagerContact(input.contact) : null;
  const inserted = await db
    .insert(schema.managerTasks)
    .values({
      taskType: input.taskType ?? "task",
      title: input.title,
      description: input.description ?? null,
      status: "open",
      priority: input.priority ?? "normal",
      dueAt: input.dueAt ? new Date(input.dueAt) : null,
      contactId: managerContact?.id ?? null,
      payload: input.payload ?? null,
    })
    .$returningId();

  const id = inserted[0]?.id;
  if (!id) throw new Error("manager_task_insert_failed");
  const rows = await db.select().from(schema.managerTasks).where(eq(schema.managerTasks.id, id)).limit(1);
  if (!hasTelegramSource(input.payload)) {
    await notifyTelegramManager(
      buildTelegramExecutiveText("Nova tarefa", [
        ["Tarefa", input.title],
        ["Prioridade", formatExecutivePriorityLabel(input.priority ?? "normal")],
        ["Tipo", input.taskType ?? "task"],
        ["Nome", managerContact?.name ?? input.contact?.name ?? null],
        ["Telefone", managerContact?.phone ?? input.contact?.phone ?? null],
        ["Empresa", managerContact?.company ?? input.contact?.company ?? null],
        ["Canal", formatExecutiveChannelLabel(typeof input.payload?.channelCode === "string" ? input.payload.channelCode : null)],
        ["Resumo", input.description ?? null],
      ])
    );
  }
  return rows[0] ?? null;
}

export async function createManagerDocument(input: ManagerDocumentInput) {
  const inserted = await db
    .insert(schema.managerDocuments)
    .values({
      contactId: input.contactId ?? null,
      title: input.title,
      category: input.category ?? "general",
      description: input.description ?? null,
      fileName: input.fileName ?? null,
      storagePath: input.storagePath ?? null,
      tags: input.tags ?? null,
      status: "active",
    })
    .$returningId();

  const id = inserted[0]?.id;
  if (!id) throw new Error("manager_document_insert_failed");
  const rows = await db.select().from(schema.managerDocuments).where(eq(schema.managerDocuments.id, id)).limit(1);
  if (!hasTelegramSource(input.payload)) {
    await notifyTelegramManager(
      buildTelegramExecutiveText("Novo documento", [
        ["Documento", input.title],
        ["Categoria", input.category ?? "general"],
        ["Arquivo", input.fileName ?? null],
        ["Canal", formatExecutiveChannelLabel(typeof input.payload?.channelCode === "string" ? input.payload.channelCode : null)],
        ["Resumo", input.description ?? null],
      ])
    );
  }
  return rows[0] ?? null;
}
