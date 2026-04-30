import { buildMenuMediaAbsoluteUrl } from "../../../../content/menuMedia";
import type { SiteContentState } from "../../../../../shared/siteContent";
import { buildTelegramConfirmationReplyMarkup, escapeHtml, foldTelegramText, telegramLabelsMatch } from "../formatting";
import { getTelegramActionGovernance } from "@shared/aiGovernance";
import type {
  TelegramAssistantAction,
  TelegramExecutivePlan,
  TelegramExecutiveReplyMessage,
  TelegramGuidedContext,
  TelegramOperatorMode,
  TelegramPendingState,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}

function asMaybeString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asBoolean(value: unknown, fallback = false) {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "sim", "on", "ativo", "ativa"].includes(normalized)) return true;
    if (["false", "0", "no", "nao", "não", "off", "desativado", "inativo"].includes(normalized)) return false;
  }
  return fallback;
}

function getWorkingContent(state: SiteContentState) {
  return state.draft ?? state.published;
}

function findItemByName(state: SiteContentState, categoryId: string, itemName: string) {
  const category = getWorkingContent(state).menus.houseCategories.find(entry => entry.id === categoryId) ?? null;
  if (!category) return null;
  return category.items.find(item => telegramLabelsMatch(itemName, item.name)) ?? null;
}

function extractTelegramUpdatedName(messageText: string) {
  const match = messageText.match(/\bnome\s*[:\-]\s*(.+)$/i);
  return match?.[1]?.trim() || null;
}

function extractTelegramUpdatedDescription(messageText: string) {
  const match = messageText.match(/\bdescri(?:cao|ção)\s*[:\-]\s*(.+)$/i);
  return match?.[1]?.trim() || null;
}

function isTelegramPhotoOnlyEdit(messageText: string) {
  const folded = foldTelegramText(messageText);
  return [
    "so a foto",
    "só a foto",
    "somente a foto",
    "apenas a foto",
    "trocar a foto",
    "mudar a foto",
    "alterar a foto",
  ].some(variant => folded.includes(foldTelegramText(variant)));
}

export function describeTelegramPlanAction(action: TelegramAssistantAction) {
  const data = isRecord(action.data) ? action.data : {};

  if (action.kind === "menu_upsert") {
    const menu = asString(data.menu, "house");
    const itemName = asString(data.itemName || data.title || data.name, "item");
    const categoryLabel = asMaybeString(data.categoryLabel) || asMaybeString(data.categoryId);
    if (menu === "brewery") {
      return `adicionar o rótulo "${itemName}" na cervejaria`;
    }
    const sessionLabel = categoryLabel ? ` na sessão "${categoryLabel}"` : "";
    return `adicionar o prato "${itemName}"${sessionLabel}`;
  }

  if (action.kind === "menu_remove") {
    const menu = asString(data.menu, "house");
    const target = asString(data.matchBy || data.title || data.itemName || "item", "item");
    return menu === "brewery" ? `remover o rótulo "${target}"` : `remover o item "${target}" do cardápio`;
  }

  if (action.kind === "notice_upsert") {
    return `criar ou atualizar o aviso "${asString(data.title, "aviso")}"`;
  }

  if (action.kind === "notice_remove") {
    return `remover o aviso "${asString(data.id || data.noticeId || data.matchBy, "aviso")}"`;
  }

  if (action.kind === "hours_upsert") {
    const date = asString(data.date, "data especial");
    const openTime = asMaybeString(data.openTime);
    const closeTime = asMaybeString(data.closeTime);
    if (asBoolean(data.closed, false)) {
      return `marcar como fechado em ${date}`;
    }
    return `ajustar o horário especial de ${date}${openTime && closeTime ? ` para ${openTime} até ${closeTime}` : ""}`;
  }

  if (action.kind === "hours_remove") {
    return `remover o horário especial de "${asString(data.id || data.overrideId || data.date, "data especial")}"`;
  }

  if (action.kind === "event_upsert") {
    return `criar ou atualizar o evento "${asString(data.title, "evento")}"`;
  }

  if (action.kind === "event_remove") {
    return `remover o evento "${asString(data.id || data.title, "evento")}"`;
  }

  if (action.kind === "publish_draft") {
    return "publicar o rascunho atual";
  }

  if (action.kind === "discard_draft") {
    return "descartar o rascunho atual";
  }

  if (action.kind === "task") {
    return `criar a tarefa "${asString(data.title, "tarefa")}"`;
  }

  if (action.kind === "public_message") {
    const channelCode = asString(data.channelCode || data.channel || "whatsapp", "whatsapp");
    const channelLabel = channelCode === "instagram" ? "Instagram" : channelCode === "site_chat" ? "site chat" : "WhatsApp";
    const displayName = asString(data.displayName || data.name, "contato");
    return `enviar a mensagem via ${channelLabel} para ${displayName}`;
  }

  return null;
}

function buildTelegramExecutionSummary(plan: TelegramExecutivePlan, actions: string[], operatorMode: TelegramOperatorMode) {
  const described = plan.actions
    .map(describeTelegramPlanAction)
    .filter((value): value is string => Boolean(value))
    .slice(0, 4);

  if (!described.length) {
    if (actions.length) {
      return operatorMode === "direct" ? actions.slice(0, 3).join(" | ") : `Ações concluídas: ${actions.slice(0, 3).join(", ")}.`;
    }
    return null;
  }

  if (operatorMode === "direct") {
    return described.map(item => `• ${item}`).join("\n");
  }

  return described.length === 1 ? described[0] : described.map(item => `• ${item}`).join("\n");
}

export { buildTelegramExecutionSummary };

export function isTelegramConfirmationReply(messageText: string) {
  const normalized = foldTelegramText(messageText);
  if (!normalized) return false;

  if (["sim", "s", "ok", "claro", "pode", "pode sim", "manda", "segue", "faça", "faca", "faz", "vamos", "confirmo", "confirmado"].includes(normalized)) {
    return true;
  }

  return /\b(sim|ok|claro|pode|manda|segue|confirmo|confirmado|vamos|faca|faça|faz)\b/.test(normalized) && normalized.length <= 32;
}

export function isTelegramDeclineReply(messageText: string) {
  const normalized = foldTelegramText(messageText);
  if (!normalized) return false;

  if (["nao", "não", "n", "cancelar", "cancela", "cancelado", "depois", "deixa", "nao precisa", "não precisa", "sem", "volta"].includes(normalized)) {
    return true;
  }

  return /\b(nao|não|cancelar|cancela|cancelado|depois|deixa|precisa nao|precisa não)\b/.test(normalized);
}

export function requiresTelegramApproval(plan: TelegramExecutivePlan) {
  return plan.actions.some(action => {
    const governance = getTelegramActionGovernance(action.kind);
    return action.kind === "publish_draft" || governance.approvalRequired || governance.autoPublish;
  });
}

export function shouldAutoPublishTelegramPlan(plan: TelegramExecutivePlan) {
  return plan.actions.some(action => action.kind === "publish_draft" || getTelegramActionGovernance(action.kind).autoPublish);
}

export function hasTelegramPlanResolution(plan: TelegramExecutivePlan) {
  return Boolean(plan.actions.length || plan.publishRequested || plan.discardRequested);
}

export function buildTelegramMenuClarificationQuestion(input: {
  plan: TelegramExecutivePlan;
  attachmentPublicUrl: string | null;
}) {
  for (const action of input.plan.actions) {
    if (action.kind !== "menu_upsert") continue;

    const menu = asString(action.data.menu, "house");
    const itemName = asString(action.data.itemName || action.data.title || action.data.name, "");
    const description = asString(action.data.description, "");
    const categoryLabel = asMaybeString(action.data.categoryLabel) || asMaybeString(action.data.categoryId);
    const imageUrl = asMaybeString(action.data.imageUrl) || input.attachmentPublicUrl;
    const missing: string[] = [];

    if (!imageUrl) missing.push("foto");
    if (!itemName) missing.push("nome");
    if (!description) missing.push("descrição");
    if (menu === "house" && !categoryLabel) missing.push("sessão");

    if (!missing.length) return null;

    const itemLabel = itemName ? ` do prato "${itemName}"` : " desse prato";
    const sessionLabel = menu === "house" && categoryLabel ? ` na sessão "${categoryLabel}"` : menu === "house" ? " na sessão correta" : "";

    if (missing.length === 1 && missing[0] === "foto") {
      return `Me envie a foto${itemLabel}${sessionLabel} para eu montar a prévia no card certo.`;
    }

    const missingLabel = missing
      .map(field => {
        if (field === "foto") return "a foto";
        if (field === "nome") return "o nome";
        if (field === "descrição") return "a descrição";
        return "a sessão";
      })
      .join(", ");

    return `Para continuar${itemLabel}${sessionLabel}, ainda preciso de ${missingLabel}. Pode me mandar tudo junto?`;
  }

  return null;
}

export function buildTelegramEventClarificationQuestion(input: {
  plan: TelegramExecutivePlan;
}) {
  for (const action of input.plan.actions) {
    if (action.kind === "event_upsert") {
      const title = asString(action.data.title, "");
      const eventDate = asString(action.data.eventDate || action.data.date, "");
      const houseLabel = asMaybeString(action.data.houseLabel) || asMaybeString(action.data.houseKey);
      const missing: string[] = [];

      if (!title) missing.push("título");
      if (!eventDate) missing.push("data");

      if (!missing.length) return null;

      const eventLabel = title ? ` do evento "${title}"` : " desse evento";
      const houseSuffix = houseLabel ? ` na casa "${houseLabel}"` : "";
      const missingLabel = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(", ")} e ${missing[missing.length - 1]}`;
      return `Para continuar com${eventLabel}${houseSuffix}, ainda preciso de ${missingLabel}. Pode me mandar tudo junto?`;
    }

    if (action.kind === "event_remove") {
      const id = asMaybeString(action.data.id);
      const title = asMaybeString(action.data.title);
      if (id || title) return null;
      return "Para remover um evento, me envie o título ou o id exato do evento.";
    }
  }

  return null;
}

export function buildTelegramActionClarificationQuestion(input: {
  plan: TelegramExecutivePlan;
  attachmentPublicUrl: string | null;
}) {
  for (const action of input.plan.actions) {
    if (action.kind === "menu_upsert") {
      const question = buildTelegramMenuClarificationQuestion({ plan: { ...input.plan, actions: [action] }, attachmentPublicUrl: input.attachmentPublicUrl });
      if (question) return question;
    }

    if (action.kind === "menu_remove") {
      const menu = asString(action.data.menu, "house");
      const target = asMaybeString(action.data.matchBy) || asMaybeString(action.data.title) || asMaybeString(action.data.itemName);
      if (target) continue;
      return menu === "brewery"
        ? "Para remover um rótulo, me envie o nome ou o id exato do rótulo."
        : "Para remover um item do cardápio, me envie o nome ou o id exato do item.";
    }

    if (action.kind === "notice_upsert") {
      const title = asString(action.data.title, "");
      const message = asString(action.data.message, "");
      const missing: string[] = [];
      if (!title) missing.push("título");
      if (!message) missing.push("mensagem");
      if (missing.length) {
        return `Para continuar com o aviso, ainda preciso de ${missing.join(" e ")}. Pode me mandar tudo junto?`;
      }
    }

    if (action.kind === "notice_remove") {
      const id = asMaybeString(action.data.id) || asMaybeString(action.data.noticeId) || asMaybeString(action.data.matchBy);
      if (!id) {
        return "Para remover um aviso, me envie o título ou o id exato do aviso.";
      }
    }

    if (action.kind === "event_upsert") {
      const question = buildTelegramEventClarificationQuestion({ plan: { ...input.plan, actions: [action] } });
      if (question) return question;
    }

    if (action.kind === "event_remove") {
      const question = buildTelegramEventClarificationQuestion({ plan: { ...input.plan, actions: [action] } });
      if (question) return question;
    }

    if (action.kind === "public_message") {
      const channelCode = asString(action.data.channelCode || action.data.channel || "", "");
      const content = asString(action.data.content || action.data.message, "");
      const missing: string[] = [];
      if (!["whatsapp", "instagram", "site_chat"].includes(channelCode)) missing.push("canal");
      if (!content) missing.push("mensagem");
      if (missing.length) {
        return `Para enviar essa mensagem, ainda preciso de ${missing.join(" e ")}. Pode me mandar tudo junto?`;
      }
    }
  }

  return buildTelegramEventClarificationQuestion({ plan: input.plan });
}

export function buildTelegramConfirmationQuestion(plan: TelegramExecutivePlan, operatorMode: TelegramOperatorMode = "full") {
  const actionable = plan.actions.filter(action => action.kind !== "report");
  if (!actionable.length) return null;

  const summary = actionable
    .map(describeTelegramPlanAction)
    .filter((value): value is string => Boolean(value))
    .slice(0, 3);

  if (operatorMode === "direct") {
    const lines = [
      "📌 Pronto para executar.",
      "",
      ...summary.map(item => `• ${item}`),
      "",
      "Toque em Sim para seguir ou Cancelar para abortar.",
    ];
    return lines.join("\n");
  }

  if (!summary.length) {
    return "📌 Entendi o pedido.\n\nVocê confirma essa solicitação?\n\nSe estiver tudo certo, toque em Sim. Se quiser ajustar algo, me diga o que mudar.";
  }

  const prefix = summary.length === 1 ? summary[0] : summary.length === 2 ? `${summary[0]} e ${summary[1]}` : `${summary[0]}, ${summary[1]} e ${summary[2]}`;
  return `📌 Entendi o pedido.\n\nVocê confirma que eu posso seguir com ${prefix}?\n\nSe estiver tudo certo, toque em Sim. Se quiser ajustar algo, me diga o que mudar.`;
}

export function buildTelegramConfirmationReplyMessages(plan: TelegramExecutivePlan, attachmentPublicUrl: string | null, operatorMode: TelegramOperatorMode = "full") {
  const confirmationQuestion = buildTelegramConfirmationQuestion(plan, operatorMode);
  if (!confirmationQuestion) return [];

  const replyMessages: TelegramExecutiveReplyMessage[] = [];
  const confirmationReplyMarkup = buildTelegramConfirmationReplyMarkup();
  const requiresPhotoPreview = plan.actions.some(action => action.kind === "menu_upsert") && Boolean(attachmentPublicUrl);
  if (requiresPhotoPreview && attachmentPublicUrl) {
    replyMessages.push({
      kind: "photo",
      photo: buildMenuMediaAbsoluteUrl(attachmentPublicUrl),
      caption: "🍽️ Prévia do item antes da confirmação.",
      parseMode: null,
      replyMarkup: confirmationReplyMarkup,
    });
  }

  replyMessages.push({
    kind: "text",
    text: confirmationQuestion,
    parseMode: null,
    replyMarkup: confirmationReplyMarkup,
  });

  return replyMessages;
}

export function buildTelegramNoPendingConfirmationReply() {
  return "No momento nao ha nenhuma acao pendente para confirmar.\n\nMe diga o que voce quer fazer e eu sigo daqui.";
}

export function buildTelegramPublishSuccessReply(operatorMode: TelegramOperatorMode = "full", executionSummary?: string | null) {
  if (operatorMode === "direct") {
    return executionSummary?.trim() ? `✅ Executado.\n${executionSummary.trim()}` : "✅ Executado.";
  }

  return executionSummary?.trim()
    ? `✅ Rascunho publicado com sucesso.\n\nResumo: ${executionSummary.trim()}`
    : "✅ Rascunho publicado com sucesso.\n\nSe quiser, eu tambem posso revisar o proximo ajuste.";
}

export function buildTelegramPhotoIntakeQuestion() {
  return "📷 Foto recebida.\n\nAgora me envie:\n• nome do prato\n• descricao\n• categoria ou sessao\n\nCom isso eu monto a previa antes da publicacao.";
}

export function buildTelegramApprovalQuestion(plan: TelegramExecutivePlan, operatorMode: TelegramOperatorMode) {
  const summary = buildTelegramExecutionSummary(plan, [], operatorMode);
  if (operatorMode === "direct") {
    return summary?.trim()
      ? `✅ Aprovacao pendente.\n${summary}\n\nToque em Aprovar para executar agora ou Rejeitar para cancelar.`
      : "✅ Aprovacao pendente.\n\nToque em Aprovar para executar agora ou Rejeitar para cancelar.";
  }

  return summary?.trim()
    ? `✅ Aprovação pendente.\n\nSolicitação sensível separada para aprovação final.\n\n${summary}\n\nToque em Aprovar para executar agora ou Rejeitar para cancelar com segurança.`
    : "✅ Aprovação pendente.\n\nSolicitação sensível separada para aprovação final.\n\nToque em Aprovar para executar agora ou Rejeitar para cancelar com segurança.";
}

export function buildTelegramGuidedContextRewrite(guidedContext: TelegramGuidedContext, text: string) {
  const suffix = text.trim();
  if (guidedContext.kind === "menu_add") {
    return `Adicionar item na sessao ${guidedContext.categoryLabel} (${guidedContext.categoryId}). ${suffix}`.trim();
  }

  if (guidedContext.kind === "event_add") {
    return `Adicionar evento. ${suffix}`.trim();
  }

  if (guidedContext.kind === "event_edit") {
    return `Editar o evento ${guidedContext.eventTitle} (id ${guidedContext.eventId}). ${suffix}`.trim();
  }

  if (guidedContext.kind === "event_remove") {
    return `Remover o evento ${guidedContext.eventTitle} (id ${guidedContext.eventId}). ${suffix}`.trim();
  }

  return `Editar o item ${guidedContext.itemName} da sessao ${guidedContext.categoryLabel} (${guidedContext.categoryId}). ${suffix}`.trim();
}

export function applyTelegramGuidedContextToPlan(input: {
  plan: TelegramExecutivePlan;
  guidedContext: TelegramGuidedContext | null;
  currentState: SiteContentState;
  attachmentPublicUrl: string | null;
  messageText: string;
}) {
  if (!input.guidedContext) return input.plan;
  const guidedContext = input.guidedContext;

  if (guidedContext.kind === "menu_add") {
    const nextActions = input.plan.actions.map(action => {
      if (action.kind !== "menu_upsert") return action;
      return {
        ...action,
        data: {
          ...action.data,
          menu: asMaybeString(action.data.menu) || "house",
          categoryId: asMaybeString(action.data.categoryId) || guidedContext.categoryId,
          categoryLabel: asMaybeString(action.data.categoryLabel) || guidedContext.categoryLabel,
          imageUrl: asMaybeString(action.data.imageUrl) || input.attachmentPublicUrl,
          sourceImageUrl: asMaybeString(action.data.sourceImageUrl) || input.attachmentPublicUrl,
        },
      };
    });
    const nextPlan = {
      ...input.plan,
      actions: nextActions,
    };
    const menuClarification = buildTelegramMenuClarificationQuestion({
      plan: nextPlan,
      attachmentPublicUrl: input.attachmentPublicUrl,
    });
    if (!menuClarification) {
      return {
        ...nextPlan,
        needsClarification: false,
        clarificationQuestion: null,
      };
    }
    return nextPlan;
  }

  if (guidedContext.kind === "event_add") {
    const nextActions = input.plan.actions.map(action => {
      if (action.kind !== "event_upsert") return action;
      return {
        ...action,
        data: {
          ...action.data,
        },
      };
    });

    return {
      ...input.plan,
      actions: nextActions,
    };
  }

  if (guidedContext.kind === "event_edit") {
    const nextActions = input.plan.actions.map(action => {
      if (action.kind !== "event_upsert") return action;
      return {
        ...action,
        data: {
          ...action.data,
          id: asMaybeString(action.data.id) || guidedContext.eventId,
          title: asMaybeString(action.data.title) || guidedContext.eventTitle,
        },
      };
    });

    return {
      ...input.plan,
      actions: nextActions,
    };
  }

  if (guidedContext.kind === "event_remove") {
    const nextActions = input.plan.actions.map(action => {
      if (action.kind !== "event_remove") return action;
      return {
        ...action,
        data: {
          ...action.data,
          id: asMaybeString(action.data.id) || guidedContext.eventId,
          title: asMaybeString(action.data.title) || guidedContext.eventTitle,
        },
      };
    });

    return {
      ...input.plan,
      needsClarification: false,
      clarificationQuestion: null,
      actions: nextActions,
    };
  }

  const currentItem = findItemByName(input.currentState, guidedContext.categoryId, guidedContext.itemName);
  if (!currentItem) return input.plan;

  const existingAction = input.plan.actions.find(action => action.kind === "menu_upsert") ?? null;
  const updatedName = extractTelegramUpdatedName(input.messageText);
  const updatedDescription = extractTelegramUpdatedDescription(input.messageText);
  const wantsPhotoOnly = isTelegramPhotoOnlyEdit(input.messageText);
  const hasAttachmentUpdate = Boolean(input.attachmentPublicUrl);
  const hasSignals = Boolean(existingAction || updatedName || updatedDescription || wantsPhotoOnly || hasAttachmentUpdate);
  if (!hasSignals) return input.plan;

  const baseData = existingAction?.data ?? {};
  const nextAction: TelegramAssistantAction = {
    kind: "menu_upsert",
    data: {
      ...baseData,
      menu: "house",
      categoryId: guidedContext.categoryId,
      categoryLabel: guidedContext.categoryLabel,
      itemName: updatedName || asMaybeString(baseData.itemName || baseData.title || baseData.name) || currentItem.name,
      description: updatedDescription || asMaybeString(baseData.description) || currentItem.desc,
      imageUrl: input.attachmentPublicUrl || asMaybeString(baseData.imageUrl) || currentItem.image || currentItem.sourceImage,
      sourceImageUrl: input.attachmentPublicUrl || asMaybeString(baseData.sourceImageUrl) || currentItem.sourceImage || currentItem.image,
      matchBy: asMaybeString(baseData.matchBy) || currentItem.id || currentItem.name,
      itemId: asMaybeString(baseData.itemId) || currentItem.id || null,
    },
  };

  const remainingActions = input.plan.actions.filter(action => action.kind !== "menu_upsert");
  return {
    ...input.plan,
    needsClarification: false,
    clarificationQuestion: null,
    actions: [nextAction, ...remainingActions],
  };
}

export function applyTelegramPendingClarificationToPlan(input: {
  plan: TelegramExecutivePlan;
  pendingState: TelegramPendingState | null;
  messageText: string;
}) {
  const pendingState = input.pendingState;
  if (!pendingState || pendingState.reason !== "clarification") return input.plan;

  const pendingPublicMessage = pendingState.plan.actions.find(action => action.kind === "public_message");
  if (!pendingPublicMessage) return input.plan;

  const currentPublicMessage = input.plan.actions.find(action => action.kind === "public_message") ?? null;
  const currentData = isRecord(currentPublicMessage?.data) ? currentPublicMessage.data : {};
  const pendingData = isRecord(pendingPublicMessage.data) ? pendingPublicMessage.data : {};
  const channelCode =
    asMaybeString(currentData.channelCode) ||
    asMaybeString(currentData.channel) ||
    asMaybeString(pendingData.channelCode) ||
    asMaybeString(pendingData.channel) ||
    null;
  const freeTextContent =
    !isTelegramConfirmationReply(input.messageText) && !isTelegramDeclineReply(input.messageText)
      ? asMaybeString(input.messageText)
      : null;
  const content =
    asMaybeString(currentData.content) ||
    asMaybeString(currentData.message) ||
    freeTextContent ||
    asMaybeString(pendingData.content) ||
    asMaybeString(pendingData.message) ||
    null;

  if (!channelCode || !content) return input.plan;

  const mergedAction: TelegramAssistantAction = {
    kind: "public_message",
    data: {
      ...pendingData,
      ...currentData,
      channelCode,
      channel: asMaybeString(currentData.channel) || asMaybeString(pendingData.channel) || channelCode,
      content,
      message: content,
      displayName:
        asMaybeString(currentData.displayName) ||
        asMaybeString(currentData.name) ||
        asMaybeString(pendingData.displayName) ||
        asMaybeString(pendingData.name),
      name:
        asMaybeString(currentData.name) ||
        asMaybeString(currentData.displayName) ||
        asMaybeString(pendingData.name) ||
        asMaybeString(pendingData.displayName),
      phone: asMaybeString(currentData.phone) || asMaybeString(pendingData.phone),
      email: asMaybeString(currentData.email) || asMaybeString(pendingData.email),
      externalId: asMaybeString(currentData.externalId) || asMaybeString(pendingData.externalId),
      conversationId: asMaybeString(currentData.conversationId) || asMaybeString(pendingData.conversationId),
      externalMessageId: asMaybeString(currentData.externalMessageId) || asMaybeString(pendingData.externalMessageId),
      intent: asMaybeString(currentData.intent) || asMaybeString(pendingData.intent),
    },
  };

  const remainingActions = input.plan.actions.filter(action => action.kind !== "public_message");
  return {
    ...input.plan,
    needsClarification: false,
    clarificationQuestion: null,
    actions: [mergedAction, ...remainingActions],
  };
}

export function buildTelegramPendingStateSummary(state: TelegramPendingState) {
  const actionSummary = state.plan.actions
    .map(action => action.kind)
    .slice(0, 4)
    .join(", ");
  const attachmentSummary = state.attachment?.publicUrl ? `, anexo=${state.attachment.publicUrl}` : "";
  const guidedSummary =
    state.guidedContext?.kind === "menu_edit"
      ? `, alvo=item:${state.guidedContext.itemName} sessao:${state.guidedContext.categoryLabel}`
      : state.guidedContext?.kind === "menu_add"
        ? `, alvo=sessao:${state.guidedContext.categoryLabel}`
        : state.guidedContext?.kind === "event_edit"
          ? `, alvo=evento:${state.guidedContext.eventTitle}`
          : state.guidedContext?.kind === "event_remove"
            ? `, alvo=evento:${state.guidedContext.eventTitle}`
        : "";
  const approvalSummary = state.approvalTaskId ? `, aprovacao=${state.approvalTaskId}` : "";

  return `status=${state.status}, motivo=${state.reason}, pergunta=${state.sourceReply || "n/a"}, acoes=${actionSummary || "nenhuma"}${guidedSummary}${attachmentSummary}${approvalSummary}`;
}
