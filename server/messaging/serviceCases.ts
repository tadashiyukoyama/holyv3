import { createManagerTask } from "./managerRecords";
import { createTelegramAlertSafe } from "./managerAlerts";
import { syncConversationServiceContext } from "./serviceContext";
import { serviceSectorLabel, type PublicServiceSector } from "./serviceTaxonomy";
import { buildTelegramExecutiveText, formatExecutiveChannelLabel } from "./telegramExecutiveFormat";
import type { PublicAssistantAnalysis } from "./assistantBrain";
import type { PublicMessageInput } from "./service";

export async function ensureServiceCaseRecord(params: {
  input: PublicMessageInput;
  contact: { id: string; displayName: string; phone?: string | null };
  customer: { name?: string | null; company?: string | null; phone?: string | null } | null;
  conversationId: string;
  analysis: PublicAssistantAnalysis;
  sector: PublicServiceSector;
}) {
  const priority = params.analysis.serviceUrgent ? "high" : params.sector === "suggestion" ? "low" : "normal";
  const conversationSummaryName = params.customer?.name ?? params.contact.displayName;

  const customerContact = {
    contactType: "client",
    name: conversationSummaryName,
    company: params.customer?.company ?? null,
    role: params.sector,
    phone: params.customer?.phone ?? params.contact.phone ?? params.input.phone ?? null,
    email: params.input.email ?? null,
    notes: `Canal ${params.input.channelCode} | Setor ${serviceSectorLabel(params.sector)}`,
    metadata: {
      channelCode: params.input.channelCode,
      serviceSector: params.sector,
      serviceUrgent: params.analysis.serviceUrgent,
      externalId: params.input.externalId,
    },
  };

  const description = `Mensagem inicial: ${params.input.message.slice(0, 220)}`;
  const task = await createManagerTask({
    taskType: params.sector,
    title:
      params.sector === "complaint"
        ? `Reclamacao formal - ${conversationSummaryName}`
        : params.sector === "suggestion"
          ? `Sugestao registrada - ${conversationSummaryName}`
          : `Atendimento ${serviceSectorLabel(params.sector)} - ${conversationSummaryName}`,
    description,
    priority,
    dueAt: params.sector === "complaint" ? new Date(Date.now() + 24 * 60 * 60 * 1000) : null,
    contact: customerContact,
    payload: {
      channelCode: params.input.channelCode,
      sector: params.sector,
      serviceUrgent: params.analysis.serviceUrgent,
      contactName: params.contact.displayName,
      phone: params.input.phone ?? params.contact.phone ?? null,
      conversationId: params.conversationId,
      message: params.input.message,
    },
  });

  let alertId: string | null = null;
  if (params.sector === "complaint" && params.analysis.serviceUrgent) {
    const alert = await createTelegramAlertSafe({
      alertType: "complaint_urgent",
      severity: "high",
      title: `Reclamacao urgente via ${params.input.channelCode}`,
      message: buildTelegramExecutiveText("Reclamacao urgente", [
        ["Nome", conversationSummaryName],
        ["Telefone", params.customer?.phone ?? params.contact.phone ?? params.input.phone ?? null],
        ["Empresa", params.customer?.company ?? null],
        ["Canal", formatExecutiveChannelLabel(params.input.channelCode)],
        ["Setor", serviceSectorLabel(params.sector)],
        ["Resumo", params.input.message.slice(0, 220)],
      ]),
      deliveryChannel: "telegram",
      contactId: params.contact.id,
      conversationId: params.conversationId,
      payload: {
        channelCode: params.input.channelCode,
        sector: params.sector,
        serviceUrgent: true,
        taskId: task?.id ?? null,
        contactName: conversationSummaryName,
        phone: params.customer?.phone ?? params.contact.phone ?? params.input.phone ?? null,
        company: params.customer?.company ?? null,
      },
    });
    alertId = alert?.id ?? null;
  }

  await syncConversationServiceContext({
    conversationId: params.conversationId,
    sector: params.sector,
    priority,
    metadataPatch: {
      serviceTaskId: task?.id ?? null,
      serviceAlertId: alertId,
      serviceLoggedAt: new Date().toISOString(),
      serviceUrgent: params.analysis.serviceUrgent,
    },
  });

  return { taskId: task?.id ?? null, alertId };
}
