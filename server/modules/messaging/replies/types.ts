import type { PublicAssistantAnalysis } from "../../../messaging/assistantBrain";
import type { AssistantEventSummary } from "../../../messaging/assistantKnowledge";
import type { HouseKey } from "../../../messaging/houseDirectory";
import type { PublicReplyRouteTag } from "../../../messaging/publicReplyRouting";
import type { PublicMessageInput } from "../core";

export type PublicQuickReply = {
  id: string;
  title: string;
};

export type PublicQuickRepliesInput = {
  channelCode: "whatsapp" | "instagram" | "site_chat" | string;
  intent: string | null;
  routeTag: PublicReplyRouteTag | null;
  conversationStatus?: string | null;
  handoffRequested?: boolean;
  responseText?: string | null;
  language?: "pt" | "en";
};

export type PublicCompoundInformationLeadInput = {
  message: string;
  primaryIntent?: string | null;
  houseKey: HouseKey | null;
  events: AssistantEventSummary[];
  language?: "pt" | "en";
};

export type PublicAnalysisIntent = PublicAssistantAnalysis["intent"];
export type PublicComposerIntent = PublicMessageInput["intent"];
