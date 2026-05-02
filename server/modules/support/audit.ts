import { db, schema } from "../../db";
import { redactSensitiveValue } from "@shared/aiGovernance";

export async function recordSupportAudit(action: string, payload: Record<string, unknown> | null = null) {
  await db.insert(schema.supportAudit).values({
    actor: "support",
    action,
    payload: payload ? redactSensitiveValue(payload) : null,
  });
}
