import type * as schema from "../../db/schema";
import type { SupportToolGovernance } from "@shared/aiGovernance";

export type SupportToolDefinition = SupportToolGovernance;

export type SupportHistoryRow = typeof schema.supportMessages.$inferSelect;

export type SupportHistoryMessage = Omit<SupportHistoryRow, "content"> & {
  content: string;
};

export type SupportHistoryResult = {
  sessionId: string;
  messages: SupportHistoryMessage[];
};

export type SupportScanAlert = {
  level: "warn";
  message: string;
};

export type SupportScanCounts = {
  tables: number;
  reservations: number;
  waitlist: number;
  customers: number;
  channels: number;
  activeChannels: number;
};

export type SupportScanResult = {
  counts: SupportScanCounts;
  alerts: SupportScanAlert[];
};

export type SupportChatInput = {
  sessionId: string;
  message: string;
};

export type SupportChatResult = {
  reply: string;
  mode: "openai" | "offline";
  fallbackReason?: string;
};
