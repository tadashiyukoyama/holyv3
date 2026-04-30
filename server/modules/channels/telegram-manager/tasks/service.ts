import { eq } from "drizzle-orm";
import { db, schema } from "../../../../db";
import { notifyTelegramManager } from "../../../../messaging/managerNotifications";
import { buildTelegramExecutiveText, formatExecutiveChannelLabel, formatExecutivePriorityLabel } from "../../../../messaging/telegramExecutiveFormat";
import type { ManagerTaskInput } from "../../../messaging/core";
import { createManagerContact } from "../contacts";
import { hasTelegramSource } from "../shared";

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
