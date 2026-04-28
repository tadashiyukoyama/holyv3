export type PublicServiceSector =
  | "reservation"
  | "complaint"
  | "suggestion"
  | "financial"
  | "purchases"
  | "commercial"
  | "human"
  | "general";

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function containsAny(value: string, patterns: RegExp[]) {
  return patterns.some(pattern => pattern.test(value));
}

export function detectServiceSectorFromMessage(message: string, intent?: string | null): PublicServiceSector {
  const normalized = normalizeText(message);

  const complaintSignals = [
    /\b(reclamacao|reclamar|reclame|insatisfei|problema|erro|falha|defeito|atraso|pessimo|pessima|ruim|pior|engano|cobranca indevida)\b/,
    /\b(nao gostei|nao funcionou|decepcionante|absurdo|vergonha)\b/,
  ];
  const suggestionSignals = [
    /\b(sugestao|sugerir|feedback|ideia|melhoria|recomendacao)\b/,
  ];
  const financialSignals = [
    /\b(financeiro|faturamento|boleto|pagamento|pagar|nota fiscal|nf|nf-e|contas a pagar|contas a receber|cobranca|extrato|saldo)\b/,
  ];
  const purchasesSignals = [
    /\b(compras|compra|fornecedor|orcamento|cotacao|pedido de compra|suprimento|pedido comercial)\b/,
  ];
  const commercialSignals = [
    /\b(comercial|parceria|parcerias|patrocinio|marketing|vendas|proposta|convite corporativo|evento corporativo|franquia)\b/,
  ];
  const humanSignals = [
    /\b(atendimento humano|quero falar com um atendente|quero falar com alguem|preciso falar com alguem|passa para humano|passa pra humano|passa pro humano|chama o gerente|chamar o gerente)\b/,
    /\b(quero falar com|quero um atendente|preciso falar com|passa para|encaminha para|chama o gerente|chamar o gerente)\b/,
  ];
  const reservationSignals = [
    /\b(reserva|reservar|mesa|mesas|agendar|agenda|booking)\b/,
  ];

  if (containsAny(normalized, complaintSignals)) return "complaint";
  if (containsAny(normalized, suggestionSignals)) return "suggestion";
  if (containsAny(normalized, financialSignals)) return "financial";
  if (containsAny(normalized, purchasesSignals)) return "purchases";
  if (containsAny(normalized, commercialSignals)) return "commercial";
  if (containsAny(normalized, reservationSignals) || intent === "reservation") return "reservation";
  if (containsAny(normalized, humanSignals)) return "human";

  return "general";
}

export function isServiceSectorUrgent(message: string) {
  const normalized = normalizeText(message);
  return containsAny(normalized, [
    /\b(urgente|urgencia|imediato|imediata|prioridade|prioritario|prioritaria|assim que possivel)\b/,
  ]);
}

export function isExplicitHumanHandoffRequest(message: string) {
  const normalized = normalizeText(message);
  if (!normalized) return false;
  return [
    /\b(atendimento humano|falar com alguem|quero um humano|quero falar com um atendente|quero falar com alguem|passa pra humano|passa para humano|passa pro humano)\b/,
    /\b(quero|preciso|gostaria|pode|chama|chamar|chame|chamem|fale|falar|transferir|transferencia|encaminhar|passar)\b.*\b(atendente|humano|gerente|responsavel)\b/,
    /\b(atendente|humano|gerente|responsavel)\b.*\b(quero|preciso|gostaria|pode|chama|chamar|chame|chamem|fale|falar|transferir|transferencia|encaminhar|passar)\b/,
  ].some(pattern => pattern.test(normalized));
}

export function serviceSectorRequiresCompany(sector: PublicServiceSector) {
  return sector === "financial" || sector === "purchases" || sector === "commercial";
}

export function serviceSectorRequiresHuman(sector: PublicServiceSector) {
  return sector === "human" || sector === "financial" || sector === "purchases" || sector === "commercial";
}

export function serviceSectorLabel(sector: PublicServiceSector) {
  switch (sector) {
    case "reservation":
      return "reservas";
    case "complaint":
      return "reclamacoes";
    case "suggestion":
      return "sugestoes";
    case "financial":
      return "financeiro";
    case "purchases":
      return "compras";
    case "commercial":
      return "comercial";
    case "human":
      return "humano";
    default:
      return "geral";
  }
}
