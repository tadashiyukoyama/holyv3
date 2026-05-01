export type AnyRow = Record<string, any>;

export interface WhatsAppConversationBundle {
  conversation?: AnyRow;
  contact?: AnyRow;
  identities?: AnyRow[];
  preferences?: AnyRow[];
  messages?: AnyRow[];
}
