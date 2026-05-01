import type { AiConciergeGuardrail } from "./types";

const AI_CONCIERGE_GUARDRAILS: readonly AiConciergeGuardrail[] = [
  {
    id: "critical-action-confirmation",
    title: "Critical actions need confirmation",
    description: "Reservation changes and handoff-sensitive actions require explicit confirmation, approved policy or human handoff.",
    mandatory: true,
  },
  {
    id: "human-handoff-required",
    title: "Human handoff stays in the loop",
    description: "Escalations must route through a human handoff path instead of self-executing critical actions.",
    mandatory: true,
  },
  {
    id: "deterministic-fallback",
    title: "Deterministic fallback remains available",
    description: "Without OpenAI, the concierge must still return deterministic behavior.",
    mandatory: true,
  },
  {
    id: "no-secret-exposure",
    title: "No secret exposure",
    description: "Prompts, tokens, credentials and other secrets stay out of UI, logs, docs and client payloads.",
    mandatory: true,
  },
] as const;

export function listAiConciergeGuardrails() {
  return AI_CONCIERGE_GUARDRAILS.map(guardrail => ({ ...guardrail }));
}
