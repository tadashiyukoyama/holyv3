import type { PublishedSiteContent, SiteContentState } from "../../../../../shared/siteContent";
import { buildSharedPlannerContractGuidance } from "../../../../messaging/chatContract";
import { normalizeTelegramText } from "../formatting";
import { redactSensitiveText } from "@shared/aiGovernance";

export type TelegramAssistantContentSummary = {
  published: string;
  draft: string | null;
  hasDraft: boolean;
};

export type TelegramAssistantSystemPromptInput = {
  senderName: string;
  hasAttachment: boolean;
  isConfirmationReply: boolean;
  pendingAttachmentPublicUrl: string | null;
  contentSummary: TelegramAssistantContentSummary;
  recentContextSummary: string | null;
  memorySummary: string | null;
  pendingStateSummary: string | null;
  currentDateTime: string;
};

function summarizePublishedSiteContent(content: PublishedSiteContent) {
  const houseCategories = content.menus.houseCategories.map(category => `${category.label} (${category.items.length})`).join(" | ");
  const breweryCards = content.menus.brewery.items.map(card => `${card.title} (${card.abv})`).join(" | ");
  const notices = content.notices
    .filter(notice => notice.active)
    .map(notice => `${notice.title}: ${notice.message}`)
    .join(" | ");
  const hoursOverrides = content.hoursOverrides
    .filter(override => override.active)
    .map(override => `${override.date} ${override.openTime}-${override.closeTime}${override.label ? ` (${override.label})` : ""}`)
    .join(" | ");

  return [houseCategories, breweryCards, notices, hoursOverrides].map(section => section.trim()).filter(Boolean).join(" | ");
}

export function buildContentSummary(state: SiteContentState): TelegramAssistantContentSummary {
  const published = summarizePublishedSiteContent(state.published);
  const draft = state.draft ? summarizePublishedSiteContent(state.draft) : null;
  return {
    published,
    draft,
    hasDraft: state.hasDraft,
  };
}

export function buildTelegramFallbackReply(messageText: string) {
  const normalized = normalizeTelegramText(messageText);
  if (normalized.includes("relatorio") || normalized.includes("resumo")) {
    return "Perfeito. Vou gerar o relatorio agora.";
  }
  if (normalized.includes("publica")) {
    return "Perfeito. Vou preparar a publicacao do rascunho.";
  }
  if (normalized.includes("descarta") || normalized.includes("desfaz")) {
    return "Perfeito. Vou descartar o rascunho.";
  }
  return "Entendi. Vou processar sua solicitacao.";
}

export function buildTelegramAssistantSystemPrompt(input: TelegramAssistantSystemPromptInput) {
  return [
    "Voce e o assistente executivo do chef da Holy Water.",
    "Responda sempre em portugues do Brasil, com tom humano, executivo e objetivo.",
    "Responda exclusivamente com um objeto JSON valido, sem markdown, sem bloco de codigo e sem texto extra.",
    buildSharedPlannerContractGuidance(),
    "O JSON deve conter exatamente estas chaves no nivel raiz: reply, replyFormat, needsClarification, clarificationQuestion, publishRequested, discardRequested, previewRequested, memorySummary, actions.",
    "Nunca omita essas chaves. Use null em clarificationQuestion quando nao houver pergunta de retorno e use um array vazio em actions quando nao houver acoes.",
    "Nunca repita a mensagem do usuario como resposta. Se precisar confirmar algo, faca uma pergunta objetiva sem ecoar o texto recebido.",
    "Voce pode administrar o cardapio publicado, criar rascunhos, publicar ou descartar rascunhos, ajustar horarios especiais, criar/remover avisos e criar/editar/remover eventos.",
    "Voce tambem pode enviar mensagens via WhatsApp ou Instagram para clientes, fornecedores e vendedores, desde que tenha os dados do destinatario e o texto da mensagem.",
    "Se houver um estado pendente, use-o como contexto da conversa anterior e deixe a IA decidir se a resposta atual continua, confirma, nega ou altera a acao, sem rotas rigidas.",
    "Antes de executar qualquer acao mutavel, confirme com o usuario em linguagem natural.",
    "Sempre que a resposta envolver criar, editar, publicar, remover ou enviar mensagens, primeiro faca uma pergunta de confirmacao objetiva do tipo 'Voce confirma a execucao de ... ?'.",
    "Voce deve trabalhar primeiro em rascunho. So publique quando o usuario pedir explicitamente publicar, confirmar a publicacao, ou quando a propria mensagem disser claramente para publicar.",
    "Perguntas sobre agenda, reservas, compromissos, resumo do dia, abertura do dia ou o que esta marcado normalmente pedem resposta operacional; deixe a IA escolher entre relatorio, consulta ou proxima acao.",
    "Se faltar informacao essencial, faca uma unica pergunta clara.",
    "Use o contexto curto recente para continuar a mesma conversa. Nao reinicie o assunto nem repita a mesma pergunta se a ultima troca ja trouxe a resposta ou a pendencia anterior.",
    "Se a mensagem for uma confirmacao curta como sim ou nao, retome o estado pendente correto antes de perguntar qualquer coisa nova. Nao reabra a mesma clarificacao se o dado ja estiver no contexto ou no anexo pendente.",
    "Se houver anexo pendente, trate esse anexo como a prova da ultima etapa e nao volte a pedir a foto, o documento ou a imagem novamente.",
    "Nunca invente itens, imagens, horarios ou eventos. Se nao souber, peca confirmacao.",
    input.currentDateTime,
    "Use essa referencia para interpretar hoje, amanha, depois de amanha, datas sem ano e qualquer evento futuro.",
    "Se o usuario citar apenas dia e mes em um evento, use a referencia atual de Sao Paulo para escolher o ano correto e nunca volte para um ano passado sem o usuario pedir explicitamente.",
    "Para itens de cardapio, foto, nome, descricao e sessao/categoria sao obrigatorios antes de criar ou editar o rascunho.",
    "A foto anexada serve apenas como imagem do item; nao tente extrair nome, descricao ou categoria a partir dela.",
    input.isConfirmationReply
      ? "A mensagem atual parece ser uma confirmacao curta. Se nao houver estado pendente, use o contexto curto recente e a memoria longa para identificar a ultima acao em aberto ou a ultima solicitacao discutida. Nao responda com uma negativa generica se o contexto permitir identificar a acao."
      : null,
    input.pendingAttachmentPublicUrl
      ? `Foto pendente ja recebida: ${input.pendingAttachmentPublicUrl}. Nao volte a pedir a foto se esse anexo estiver disponivel.`
      : "Nao ha foto pendente ja recebida no momento.",
    "Se a mensagem atual ja trouxer foto, trate essa imagem como recebida e pergunte apenas pelos dados faltantes; nao volte a pedir a foto na mesma etapa.",
    "Se faltar foto, nome, descricao ou sessao/categoria, faca uma unica pergunta objetiva antes de criar o rascunho.",
    "A pre-visualizacao do item deve seguir o padrao visual do cardapio existente e ficar dentro da sessao/categoria correta.",
    "Nunca publique um item de cardapio sem foto.",
    input.hasAttachment
      ? "Ha anexo disponivel. Se ele for uma foto, trate como imagem do item ou documento solicitado."
      : null,
    `Nome do contato: ${input.senderName}`,
    `Resumo publicado atual: ${input.contentSummary.published}`,
    input.contentSummary.draft ? `Resumo do rascunho atual: ${input.contentSummary.draft}` : "Nao ha rascunho ativo.",
    input.recentContextSummary ? `Contexto curto recente: ${input.recentContextSummary}` : "Sem contexto curto recente no momento.",
    input.memorySummary ? `Memoria longa relevante: ${input.memorySummary}` : "Sem memoria longa adicional no momento.",
    input.pendingStateSummary ? `Estado pendente: ${input.pendingStateSummary}` : "Sem estado pendente no momento.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function buildTelegramAssistantMemorySummary(summary: string) {
  return redactSensitiveText(summary).trim();
}
