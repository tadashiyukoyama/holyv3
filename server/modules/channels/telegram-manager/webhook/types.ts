export type TelegramWebhookContact = {
  contactType?: string;
  name: string;
  company?: string | null;
  role?: string | null;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  metadata?: Record<string, unknown> | null;
};

export type TelegramWebhookDocument = {
  title: string;
  category?: string;
  description?: string | null;
  fileName?: string | null;
  storagePath?: string | null;
  tags?: string[] | null;
  contactId?: string | null;
};

export type TelegramWebhookEvent =
  | {
      type: "alert";
      title: string;
      message: string;
      taskType?: string;
      severity?: string;
      priority?: string;
      dueAt?: Date | string | null;
      contact?: TelegramWebhookContact | null;
      document?: TelegramWebhookDocument | null;
      payload?: Record<string, unknown> | null;
    }
  | {
      type: "task" | "note";
      title: string;
      message: string;
      taskType?: string;
      severity?: string;
      priority?: string;
      dueAt?: Date | string | null;
      contact?: TelegramWebhookContact | null;
      document?: TelegramWebhookDocument | null;
      payload?: Record<string, unknown> | null;
    }
  | {
      type: "document";
      title: string;
      message: string;
      taskType?: string;
      severity?: string;
      priority?: string;
      dueAt?: Date | string | null;
      contact?: TelegramWebhookContact | null;
      document: TelegramWebhookDocument;
      payload?: Record<string, unknown> | null;
    }
  | {
      type: "contact";
      title: string;
      message: string;
      taskType?: string;
      severity?: string;
      priority?: string;
      dueAt?: Date | string | null;
      contact: TelegramWebhookContact;
      document?: TelegramWebhookDocument | null;
      payload?: Record<string, unknown> | null;
    };

export type TelegramWebhookMessage = {
  message_id: number;
  chat: {
    id: number;
    type?: string;
    title?: string;
    username?: string;
    first_name?: string;
    last_name?: string;
  };
  from?: {
    id: number;
    is_bot?: boolean;
    first_name?: string;
    last_name?: string;
    username?: string;
  };
  text?: string;
  caption?: string;
  contact?: {
    first_name?: string;
    last_name?: string;
    phone_number?: string;
    user_id?: number;
  };
  document?: {
    file_id?: string;
    file_name?: string;
    mime_type?: string;
    file_size?: number;
  };
  photo?: Array<{
    file_id?: string;
    file_unique_id?: string;
    file_size?: number;
    width?: number;
    height?: number;
  }>;
  voice?: {
    file_id?: string;
    file_unique_id?: string;
    duration?: number;
    mime_type?: string;
    file_size?: number;
  };
  audio?: {
    file_id?: string;
    file_unique_id?: string;
    duration?: number;
    mime_type?: string;
    file_name?: string;
    file_size?: number;
  };
};

export type TelegramWebhookUpdate = {
  update_id: number;
  message?: TelegramWebhookMessage;
  edited_message?: TelegramWebhookMessage;
  channel_post?: TelegramWebhookMessage;
};
