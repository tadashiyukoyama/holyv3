import { eq } from "drizzle-orm";
import { db, schema } from "../../../../db";
import { notifyTelegramManager } from "../../../../messaging/managerNotifications";
import { buildTelegramExecutiveText, formatExecutiveChannelLabel } from "../../../../messaging/telegramExecutiveFormat";
import type { ManagerDocumentInput } from "../../../messaging/core";
import { hasTelegramSource } from "../shared";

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
