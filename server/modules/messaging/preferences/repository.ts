import { and, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "../../../db";
import type { MessagingPreferenceRow } from "./types";

export async function listPreferencesByContactId(contactId: string): Promise<MessagingPreferenceRow[]> {
  return db
    .select()
    .from(schema.messagingPreferences)
    .where(eq(schema.messagingPreferences.contactId, contactId))
    .orderBy(desc(schema.messagingPreferences.updatedAt));
}

export async function upsertPreference(input: {
  contactId: string;
  prefKey: string;
  prefValue: string;
  sourceChannel?: string | null;
  confidence?: number;
}) {
  await db
    .insert(schema.messagingPreferences)
    .values({
      contactId: input.contactId,
      prefKey: input.prefKey,
      prefValue: input.prefValue,
      sourceChannel: input.sourceChannel ?? null,
      confidence: input.confidence ?? 100,
    })
    .onDuplicateKeyUpdate({
      set: {
        prefValue: input.prefValue,
        sourceChannel: input.sourceChannel ?? null,
        confidence: input.confidence ?? 100,
        updatedAt: new Date(),
      },
    });
}

export async function deletePreferences(contactId: string, prefKeys: string[]) {
  if (!prefKeys.length) return;
  await db
    .delete(schema.messagingPreferences)
    .where(and(eq(schema.messagingPreferences.contactId, contactId), inArray(schema.messagingPreferences.prefKey, prefKeys)));
}
