import type { schema } from "../../../db";

export type MessagingContactRow = typeof schema.messagingContacts.$inferSelect;
export type MessagingChannelIdentityRow = typeof schema.messagingChannelIdentities.$inferSelect;
export type MessagingCustomerRow = typeof schema.customers.$inferSelect;
export type MessagingConversationRow = typeof schema.messagingConversations.$inferSelect;
export type MessagingPreferenceRow = typeof schema.messagingPreferences.$inferSelect;

export type ContactIdentityLookup = {
  identityId: string;
  contactId: string;
  externalId: string;
};

export type ContactContext = {
  contact: MessagingContactRow;
  customer: MessagingCustomerRow | null;
  identities: MessagingChannelIdentityRow[];
  preferences: MessagingPreferenceRow[];
  conversations: MessagingConversationRow[];
};
