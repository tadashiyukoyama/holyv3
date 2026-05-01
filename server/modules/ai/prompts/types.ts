import type { ChatChannelCode } from "../../../messaging/chatContract";
import type { ReplyLanguage } from "../../../messaging/conversationHelpers";

export type PublicReplyPromptIntent =
  | "reservation"
  | "faq"
  | "event"
  | "location"
  | "hours"
  | "chef"
  | "other";

export type PublicReplyPromptInput = {
  language?: ReplyLanguage;
  restaurantLabel: string;
  channelCode: ChatChannelCode;
  seedReply: string;
  currentDateTime?: string | null;
  currentGreeting?: string | null;
  recentConversationSummary?: string | null;
  shortConfirmationReply?: boolean;
  responseSummary?: string | null;
  executionSummary?: string | null;
  missingFields?: string[] | null;
  bridgeContext?: string | null;
  houseKnowledge: string;
  currentHouseLabel?: string | null;
  intent: PublicReplyPromptIntent;
  couponPolicy?: string | null;
  channelPrompt?: string | null;
  repairGuidance?: string | null;
};
