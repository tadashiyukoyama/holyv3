import { eq } from "drizzle-orm";
import { db, schema } from "../../db";
import { redactSensitiveText } from "@shared/aiGovernance";
import type { SupportHistoryResult } from "./types";

export async function getSupportHistory(sessionId: string): Promise<SupportHistoryResult> {
  const messages = await db
    .select()
    .from(schema.supportMessages)
    .where(eq(schema.supportMessages.sessionId, sessionId))
    .orderBy(schema.supportMessages.createdAt);

  return {
    sessionId,
    messages: messages.map(message => ({
      ...message,
      content: redactSensitiveText(String(message.content ?? "")),
    })),
  };
}
