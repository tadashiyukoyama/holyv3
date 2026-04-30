import { RESERVATION_DRAFT_KEY, SERVICE_CAPTURE_DRAFT_KEY, type ContactPreferences } from "../core";
import { deletePreferences, upsertPreference } from "./repository";
import type { MessagingPreferenceRow, PreferenceMap } from "./types";

export function buildLatestPreferenceMap(preferenceRows: Array<Pick<MessagingPreferenceRow, "prefKey" | "prefValue">>) {
  const map: PreferenceMap = {};
  // Rows are already ordered newest-first, so the first value we see for a key is the newest one.
  for (const row of preferenceRows) {
    if (!(row.prefKey in map)) {
      map[row.prefKey] = row.prefValue;
    }
  }
  return map;
}

export async function savePreferences(contactId: string, preferences?: ContactPreferences | null, channelCode?: string) {
  if (!preferences) return;
  const entries = Object.entries(preferences).filter(([, value]) => value !== undefined && value !== null && `${value}`.trim() !== "");
  for (const [prefKey, prefValue] of entries) {
    await upsertPreference({
      contactId,
      prefKey,
      prefValue: `${prefValue}`,
      sourceChannel: channelCode ?? null,
      confidence: 100,
    });
  }
}

export async function clearPreferences(contactId: string, prefKeys: string[]) {
  if (!prefKeys.length) return;
  await deletePreferences(contactId, prefKeys);
}

export async function clearPublicConversationDrafts(contactId: string) {
  await clearPreferences(contactId, [RESERVATION_DRAFT_KEY, SERVICE_CAPTURE_DRAFT_KEY, "career_application_draft"]);
}
