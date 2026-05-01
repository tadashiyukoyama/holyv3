export type WhatsAppDiagnosticsSnapshot = {
  enabled: boolean;
  mode: string;
  message: string;
};

export type WhatsAppSendTestInput = {
  displayName?: string;
  phone: string;
  message: string;
};

export type WhatsAppSendTestResult = {
  ok: true;
  synthetic: true;
  reply: string | null;
  conversationId: string;
  contactId: string;
};
