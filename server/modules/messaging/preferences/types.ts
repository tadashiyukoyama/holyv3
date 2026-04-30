import type { schema } from "../../../db";

export type MessagingPreferenceRow = typeof schema.messagingPreferences.$inferSelect;

export type PreferenceMap = Record<string, string>;

export type PreferenceRowInput = Pick<MessagingPreferenceRow, "prefKey" | "prefValue">;
