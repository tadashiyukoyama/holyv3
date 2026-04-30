import { HUMAN_HANDOFF_AUTO_RELEASE_MS, type PublicMessageInput } from "../core";
import { detectServiceSectorFromMessage, serviceSectorRequiresHuman } from "../../../messaging/serviceTaxonomy";
import type { HumanHandoffAutoReleaseInput, HumanHandoffAutoReleaseResult } from "./types";

function normalizeFlowText(message: string) {
  return message
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\uFFFD/g, "")
    .toLowerCase()
    .trim();
}

function toValidDate(value: unknown) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function shouldAutoReleaseHumanHandoff(input: HumanHandoffAutoReleaseInput, now = new Date()): HumanHandoffAutoReleaseResult {
  if (input.status?.trim() !== "needs_human") {
    return {
      shouldRelease: false,
      requestedAt: null,
      elapsedMs: null,
      remainingMs: null,
      reason: "not_needs_human",
    };
  }

  const metadata = input.metadata ?? {};
  const requestedAt = [metadata.handoffRequestedAt, metadata.statusUpdatedAt, input.updatedAt, input.lastIncomingAt]
    .map(toValidDate)
    .find((date): date is Date => Boolean(date));

  if (!requestedAt) {
    return {
      shouldRelease: false,
      requestedAt: null,
      elapsedMs: null,
      remainingMs: null,
      reason: "missing_timestamp",
    };
  }

  const elapsedMs = now.getTime() - requestedAt.getTime();
  if (elapsedMs >= HUMAN_HANDOFF_AUTO_RELEASE_MS) {
    return {
      shouldRelease: true,
      requestedAt: requestedAt.toISOString(),
      elapsedMs,
      remainingMs: 0,
    };
  }

  return {
    shouldRelease: false,
    requestedAt: requestedAt.toISOString(),
    elapsedMs,
    remainingMs: HUMAN_HANDOFF_AUTO_RELEASE_MS - elapsedMs,
    reason: "still_active",
  };
}

export function isConversationCloseIntent(message: string) {
  const normalized = normalizeFlowText(message);
  if (!normalized) return false;
  return [
    "encerrar",
    "encerrar conversa",
    "finalizar",
    "finalizar conversa",
    "fechar conversa",
    "fim",
    "era isso",
    "so isso",
    "só isso",
  ].includes(normalized);
}

export function shouldBypassHumanHandoffForMessage(message: string, intent?: PublicMessageInput["intent"] | null) {
  const sector = detectServiceSectorFromMessage(message, intent ?? null);
  return sector === "general" || !serviceSectorRequiresHuman(sector);
}
