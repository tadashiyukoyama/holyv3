function normalizeTelegramText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\uFFFD/g, "")
    .toLowerCase()
    .trim();
}

export function buildTelegramFallbackReply(messageText: string) {
  const normalized = normalizeTelegramText(messageText);
  if (normalized.includes("relatorio") || normalized.includes("resumo")) {
    return "Perfeito. Vou gerar o relatório agora.";
  }
  if (normalized.includes("publica")) {
    return "Perfeito. Vou preparar a publicação do rascunho.";
  }
  if (normalized.includes("descarta") || normalized.includes("desfaz")) {
    return "Perfeito. Vou descartar o rascunho.";
  }
  return "Entendi. Vou processar sua solicitação.";
}
