export type OperationalMetricCardTone = "blue" | "emerald" | "amber" | "rose" | "slate";

export type OperationalMetricCard = {
  key: string;
  label: string;
  value: string;
  hint: string;
  tone: OperationalMetricCardTone;
};

export type OperationalReservation = {
  id: string;
  reservationDate?: string | null;
  reservationTime?: string | null;
  customerName?: string | null;
  partySize?: number | null;
  status?: string | null;
  tableId?: string | null;
  roomId?: string | null;
  notes?: string | null;
  code?: string | null;
};

export type OperationalHealthSnapshot = {
  ok?: boolean;
  ready?: boolean;
  live?: boolean;
  db?: boolean;
  startup?: {
    phase?: string;
    migrationMode?: string;
    error?: string | null;
  } | null;
  error?: string | null;
};

export type OperationalMessagingDiagnostic = {
  code: string;
  name: string;
  enabled: boolean;
  ready: boolean;
  status: string;
  liveStatus: string;
  missingKeys?: string[] | null;
  delivery?: {
    failedCount: number;
    queuedCount: number;
    lastFailureAt?: string | null;
    lastFailureReason?: string | null;
    lastProviderError?: string | null;
  } | null;
  lastMessageAt?: string | null;
  lastIncomingAt?: string | null;
  lastOutgoingAt?: string | null;
};

export type OperationalMessagingAlert = {
  id: string;
  alertType: string;
  severity?: string | null;
  title: string;
  message: string;
  deliveryChannel?: string | null;
  contactId?: string | null;
  conversationId?: string | null;
  reservationId?: string | null;
  status?: string | null;
  createdAt?: Date | string | null;
  resolvedAt?: Date | string | null;
};

export type OperationalAlert = {
  id: string;
  title: string;
  message: string;
  severity: "critical" | "warn" | "info";
  origin: "health" | "reservation" | "channel" | "outbox" | "messaging";
  createdAt: string | null;
  reservationId?: string | null;
  conversationId?: string | null;
  channelCode?: string | null;
  detail?: string | null;
};

export type OperationalDashboardInput = {
  health?: OperationalHealthSnapshot | null;
  reservations?: OperationalReservation[];
  diagnostics?: OperationalMessagingDiagnostic[];
  alerts?: OperationalMessagingAlert[];
  counts?: MessagingSummaryInput["counts"];
};

export type ReservationCounts = {
  total: number;
  confirmed: number;
  pending: number;
  checkedIn: number;
  seated: number;
  cancelled: number;
  completed: number;
  largeGroups: number;
  attention: number;
  unassigned: number;
};

type MessagingSummaryInput = {
  diagnostics: OperationalMessagingDiagnostic[];
  alerts: OperationalMessagingAlert[];
  counts?: {
    contacts?: number;
    conversations?: number;
    messages?: number;
    alerts?: number;
    tasks?: number;
    documents?: number;
    managerContacts?: number;
  } | null;
};

type ParsedDateLike = Date | string | null | undefined;

function toText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function toIsoTimestamp(value: ParsedDateLike) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function normalizeSeverity(value: unknown): "critical" | "warn" | "info" {
  const text = toText(value).toLowerCase();
  if (text === "critical" || text === "error" || text === "fatal") return "critical";
  if (text === "warn" || text === "warning" || text === "attention") return "warn";
  return "info";
}

function severityRank(severity: "critical" | "warn" | "info") {
  switch (severity) {
    case "critical":
      return 0;
    case "warn":
      return 1;
    default:
      return 2;
  }
}

function originRank(origin: OperationalAlert["origin"]) {
  switch (origin) {
    case "health":
      return 0;
    case "reservation":
      return 1;
    case "channel":
      return 2;
    case "outbox":
      return 3;
    case "messaging":
      return 4;
    default:
      return 5;
  }
}

function compareAlerts(a: OperationalAlert, b: OperationalAlert) {
  const severityDelta = severityRank(a.severity) - severityRank(b.severity);
  if (severityDelta) return severityDelta;
  const originDelta = originRank(a.origin) - originRank(b.origin);
  if (originDelta) return originDelta;
  return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
}

function buildMetricCard(
  key: string,
  label: string,
  value: string,
  hint: string,
  tone: OperationalMetricCardTone
): OperationalMetricCard {
  return { key, label, value, hint, tone };
}

export function buildReservationCounts(reservations: OperationalReservation[]): ReservationCounts {
  return reservations.reduce<ReservationCounts>(
    (acc, reservation) => {
      acc.total += 1;
      const status = toText(reservation.status).toLowerCase();
      const partySize = Number(reservation.partySize ?? 0);
      const hasTable = Boolean(toText(reservation.tableId));
      const isLarge = partySize >= 10;
      const needsAttention =
        isLarge || (["pending", "confirmed", "checked_in"].includes(status) && !hasTable);

      if (status === "confirmed") acc.confirmed += 1;
      if (status === "pending") acc.pending += 1;
      if (status === "checked_in") acc.checkedIn += 1;
      if (status === "seated") acc.seated += 1;
      if (status === "cancelled") acc.cancelled += 1;
      if (status === "completed") acc.completed += 1;
      if (isLarge) acc.largeGroups += 1;
      if (needsAttention) acc.attention += 1;
      if (!hasTable) acc.unassigned += 1;
      return acc;
    },
    {
      total: 0,
      confirmed: 0,
      pending: 0,
      checkedIn: 0,
      seated: 0,
      cancelled: 0,
      completed: 0,
      largeGroups: 0,
      attention: 0,
      unassigned: 0,
    }
  );
}

export function buildHealthCards(health: OperationalHealthSnapshot | null): OperationalMetricCard[] {
  if (!health) {
    return [
      buildMetricCard("health-app", "App/API", "--", "Aguardando health", "slate"),
      buildMetricCard("health-db", "Banco", "--", "Aguardando health", "slate"),
      buildMetricCard("health-startup", "Startup", "--", "Aguardando startup", "slate"),
    ];
  }

  const appHealthy = Boolean(health.ok && health.ready && health.live);
  const dbHealthy = Boolean(health.db);
  const startupPhase = toText(health.startup?.phase) || "unknown";
  const startupMode = toText(health.startup?.migrationMode) || "unknown";

  return [
    buildMetricCard(
      "health-app",
      "App/API",
      appHealthy ? "Saudavel" : "Atencao",
      `${health.live ? "live" : "live off"} - ${health.ready ? "ready" : "not ready"}`,
      appHealthy ? "emerald" : "rose"
    ),
    buildMetricCard(
      "health-db",
      "Banco",
      dbHealthy ? "Saudavel" : "Falha",
      dbHealthy ? "Probe do banco aprovado" : "Probe do banco indisponivel",
      dbHealthy ? "emerald" : "rose"
    ),
    buildMetricCard(
      "health-startup",
      "Startup",
      startupPhase,
      `migration ${startupMode}`,
      startupPhase === "ready" ? "emerald" : startupPhase === "failed" ? "rose" : "amber"
    ),
  ];
}

export function buildMessagingCards(summary: MessagingSummaryInput | null): OperationalMetricCard[] {
  if (!summary) {
    return [
      buildMetricCard("messaging-channels", "Canais prontos", "--", "Aguardando messaging", "slate"),
      buildMetricCard("messaging-conversations", "Conversas", "--", "Aguardando messaging", "slate"),
      buildMetricCard("messaging-alerts", "Alertas", "--", "Aguardando messaging", "slate"),
      buildMetricCard("messaging-outbox", "Outbox", "--", "Aguardando messaging", "slate"),
    ];
  }

  const diagnostics = summary.diagnostics ?? [];
  const activeAlerts = summary.alerts.filter(alert => !isResolvedAlert(alert));
  const readyChannels = diagnostics.filter(item => item.ready).length;
  const connectedChannels = diagnostics.filter(item => item.liveStatus === "connected").length;
  const channelsWithIssues = diagnostics.filter(
    item => !item.ready || item.liveStatus === "disabled" || item.liveStatus === "needs_config"
  ).length;
  const failedOutbox = diagnostics.reduce((total, item) => total + Number(item.delivery?.failedCount ?? 0), 0);
  const queuedOutbox = diagnostics.reduce((total, item) => total + Number(item.delivery?.queuedCount ?? 0), 0);

  return [
    buildMetricCard(
      "messaging-channels",
      "Canais prontos",
      `${readyChannels}/${diagnostics.length}`,
      `${connectedChannels} conectados - ${channelsWithIssues} com atencao`,
      channelsWithIssues > 0 ? "amber" : "emerald"
    ),
    buildMetricCard(
      "messaging-conversations",
      "Conversas",
      String(summary.counts?.conversations ?? 0),
      `${summary.counts?.messages ?? 0} mensagens - ${summary.counts?.contacts ?? 0} contatos`,
      "blue"
    ),
    buildMetricCard(
      "messaging-alerts",
      "Alertas",
      String(activeAlerts.length),
      `${activeAlerts.filter(alert => normalizeSeverity(alert.severity) === "critical").length} criticos`,
      activeAlerts.length > 0 ? "rose" : "emerald"
    ),
    buildMetricCard(
      "messaging-outbox",
      "Outbox",
      String(failedOutbox),
      `${queuedOutbox} enfileiradas`,
      failedOutbox > 0 ? "rose" : queuedOutbox > 0 ? "amber" : "emerald"
    ),
  ];
}

function isResolvedAlert(alert: OperationalMessagingAlert) {
  const status = toText(alert.status).toLowerCase();
  return status === "resolved" || Boolean(alert.resolvedAt);
}

function hasText(value: unknown) {
  return toText(value).length > 0;
}

export function buildOperationalAlerts(input: OperationalDashboardInput) {
  const health = input.health ?? null;
  const reservations = input.reservations ?? [];
  const diagnostics = input.diagnostics ?? [];
  const counts = input.counts ?? null;
  const explicitAlerts = (input.alerts ?? [])
    .filter(alert => !isResolvedAlert(alert))
    .map<OperationalAlert>(alert => ({
      id: `messaging:${alert.id}`,
      title: alert.title,
      message: alert.message,
      severity: normalizeSeverity(alert.severity),
      origin: "messaging",
      createdAt: toIsoTimestamp(alert.createdAt),
      reservationId: hasText(alert.reservationId) ? toText(alert.reservationId) : null,
      conversationId: hasText(alert.conversationId) ? toText(alert.conversationId) : null,
      detail: hasText(alert.alertType) ? toText(alert.alertType) : null,
    }));

  const explicitReservationIds = new Set(
    explicitAlerts.map(alert => alert.reservationId).filter((value): value is string => Boolean(value))
  );
  const explicitConversationIds = new Set(
    explicitAlerts.map(alert => alert.conversationId).filter((value): value is string => Boolean(value))
  );

  const derivedAlerts: OperationalAlert[] = [];

  if (health && (!health.ready || !health.db || health.startup?.phase === "failed")) {
    derivedAlerts.push({
      id: "health:startup",
      title: health.db ? "Startup precisando de atencao" : "App ou banco indisponivel",
      message: health.db
        ? `Startup em ${toText(health.startup?.phase) || "booting"} com migration ${toText(health.startup?.migrationMode) || "unknown"}.`
        : "A verificacao de banco nao passou ou o app nao ficou pronto.",
      severity: health.db ? "warn" : "critical",
      origin: "health",
      createdAt: new Date().toISOString(),
      detail: health.startup?.phase ?? null,
    });
  }

  for (const diagnostic of diagnostics) {
    const deliveryFailures = Number(diagnostic.delivery?.failedCount ?? 0);
    const deliveryQueued = Number(diagnostic.delivery?.queuedCount ?? 0);
    const issueDetected = !diagnostic.ready || diagnostic.liveStatus === "disabled" || diagnostic.liveStatus === "needs_config";
    if (issueDetected) {
      derivedAlerts.push({
        id: `channel:${diagnostic.code}`,
        title: `Canal ${diagnostic.name} precisa atencao`,
        message: diagnostic.liveStatus === "disabled"
          ? "Canal desativado no runtime."
          : diagnostic.liveStatus === "needs_config"
            ? `Faltam ajustes: ${(diagnostic.missingKeys ?? []).join(", ") || "configuracao incompleta"}.`
            : `Status ${diagnostic.status}.`,
        severity: "warn",
        origin: "channel",
        createdAt: toIsoTimestamp(diagnostic.lastMessageAt ?? diagnostic.lastIncomingAt ?? diagnostic.lastOutgoingAt ?? null),
        channelCode: diagnostic.code,
        detail: diagnostic.liveStatus,
      });
    }
    if (deliveryFailures > 0) {
      derivedAlerts.push({
        id: `outbox:${diagnostic.code}`,
        title: `Falhas de outbox em ${diagnostic.name}`,
        message:
          diagnostic.delivery?.lastProviderError ||
          diagnostic.delivery?.lastFailureReason ||
          `${deliveryFailures} falhas e ${deliveryQueued} itens enfileirados.`,
        severity: deliveryFailures > 2 ? "critical" : "warn",
        origin: "outbox",
        createdAt: toIsoTimestamp(diagnostic.delivery?.lastFailureAt ?? diagnostic.lastMessageAt ?? null),
        channelCode: diagnostic.code,
        detail: `${deliveryFailures} falhas`,
      });
    }
  }

  for (const reservation of reservations) {
    const partySize = Number(reservation.partySize ?? 0);
    const isLarge = partySize >= 10;
    if (!isLarge) continue;
    if (explicitReservationIds.has(reservation.id)) continue;

    derivedAlerts.push({
      id: `reservation:${reservation.id}`,
      title: `Reserva grande: ${reservation.customerName || "cliente"}`,
      message: `${partySize} pessoas${reservation.reservationTime ? ` em ${reservation.reservationTime.slice(0, 5)}` : ""}${reservation.code ? ` - ${reservation.code}` : ""}.`,
      severity: "warn",
      origin: "reservation",
      createdAt: new Date().toISOString(),
      reservationId: reservation.id,
      detail: reservation.roomId ?? null,
    });
  }

  const feed = [...explicitAlerts, ...derivedAlerts]
    .filter((alert, index, arr) => {
      const key = `${alert.origin}:${alert.id}`;
      return arr.findIndex(item => `${item.origin}:${item.id}` === key) === index;
    })
    .sort(compareAlerts);

  return {
    alerts: feed,
    explicitAlerts,
    derivedAlerts,
    explicitReservationIds,
    explicitConversationIds,
    reservationCounts: buildReservationCounts(reservations),
    statusSummary: {
      readyChannels: diagnostics.filter(item => item.ready).length,
      totalChannels: diagnostics.length,
      connectedChannels: diagnostics.filter(item => item.liveStatus === "connected").length,
      channelsWithIssues: diagnostics.filter(
        item => !item.ready || item.liveStatus === "disabled" || item.liveStatus === "needs_config"
      ).length,
      failedOutbox: diagnostics.reduce((total, item) => total + Number(item.delivery?.failedCount ?? 0), 0),
      queuedOutbox: diagnostics.reduce((total, item) => total + Number(item.delivery?.queuedCount ?? 0), 0),
      openAlerts: feed.length,
      conversations: counts?.conversations ?? 0,
      messages: counts?.messages ?? 0,
      tasks: counts?.tasks ?? 0,
      documents: counts?.documents ?? 0,
      managerContacts: counts?.managerContacts ?? 0,
    },
  };
}
