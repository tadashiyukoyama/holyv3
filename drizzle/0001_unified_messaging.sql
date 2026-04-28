-- Unified messaging base for WhatsApp, Telegram, Instagram, and site chat

create table if not exists messaging_channels (
  id varchar(36) not null primary key,
  code varchar(32) not null,
  name varchar(255) not null,
  kind varchar(32) not null default 'public',
  provider varchar(64) not null default 'manual',
  enabled boolean not null default true,
  config json,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  unique key messaging_channels_code_uq (code),
  key messaging_channels_kind_idx (kind)
);

--> statement-breakpoint

create table if not exists messaging_contacts (
  id varchar(36) not null primary key,
  customer_id varchar(36),
  contact_type varchar(32) not null default 'customer',
  display_name varchar(255) not null,
  phone varchar(32),
  email varchar(255),
  notes text,
  profile json,
  last_seen_at timestamp null,
  source_channel varchar(32),
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  unique key messaging_contacts_customer_uq (customer_id),
  key messaging_contacts_phone_idx (phone),
  key messaging_contacts_type_idx (contact_type),
  constraint messaging_contacts_customer_id_customers_id_fk foreign key (customer_id) references customers(id) on delete set null
);

--> statement-breakpoint

create table if not exists messaging_channel_identities (
  id varchar(36) not null primary key,
  contact_id varchar(36) not null,
  channel_code varchar(32) not null,
  external_id varchar(191) not null,
  external_handle varchar(191),
  external_phone varchar(32),
  is_primary boolean not null default false,
  metadata json,
  last_seen_at timestamp null,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  unique key messaging_channel_identities_channel_external_uq (channel_code, external_id),
  key messaging_channel_identities_contact_idx (contact_id),
  constraint messaging_channel_identities_contact_id_messaging_contacts_id_fk foreign key (contact_id) references messaging_contacts(id) on delete cascade
);

--> statement-breakpoint

create table if not exists messaging_conversations (
  id varchar(36) not null primary key,
  contact_id varchar(36) not null,
  channel_code varchar(32) not null,
  status varchar(32) not null default 'open',
  summary text,
  assigned_user_id varchar(36),
  reservation_id varchar(36),
  last_message_at timestamp null,
  last_incoming_at timestamp null,
  last_outgoing_at timestamp null,
  metadata json,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  key messaging_conversations_contact_idx (contact_id),
  key messaging_conversations_channel_idx (channel_code),
  key messaging_conversations_reservation_idx (reservation_id),
  key messaging_conversations_status_idx (status),
  constraint messaging_conversations_contact_id_messaging_contacts_id_fk foreign key (contact_id) references messaging_contacts(id) on delete cascade,
  constraint messaging_conversations_assigned_user_id_users_id_fk foreign key (assigned_user_id) references users(id) on delete set null,
  constraint messaging_conversations_reservation_id_reservations_id_fk foreign key (reservation_id) references reservations(id) on delete set null
);

--> statement-breakpoint

create table if not exists messaging_messages (
  id varchar(36) not null primary key,
  conversation_id varchar(36) not null,
  direction varchar(16) not null,
  role varchar(16) not null,
  external_message_id varchar(191),
  content text not null,
  payload json,
  status varchar(32) not null default 'received',
  created_at timestamp not null default current_timestamp,
  unique key messaging_messages_external_uq (external_message_id),
  key messaging_messages_conversation_idx (conversation_id),
  key messaging_messages_created_idx (created_at),
  constraint messaging_messages_conversation_id_messaging_conversations_id_fk foreign key (conversation_id) references messaging_conversations(id) on delete cascade
);

--> statement-breakpoint

create table if not exists messaging_preferences (
  id varchar(36) not null primary key,
  contact_id varchar(36) not null,
  pref_key varchar(191) not null,
  pref_value text not null,
  source_channel varchar(32),
  confidence int not null default 100,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  unique key messaging_preferences_contact_pref_uq (contact_id, pref_key),
  key messaging_preferences_key_idx (pref_key),
  constraint messaging_preferences_contact_id_messaging_contacts_id_fk foreign key (contact_id) references messaging_contacts(id) on delete cascade
);

--> statement-breakpoint

create table if not exists messaging_alerts (
  id varchar(36) not null primary key,
  alert_type varchar(64) not null,
  severity varchar(16) not null default 'info',
  title varchar(255) not null,
  message text not null,
  delivery_channel varchar(32) not null default 'telegram',
  contact_id varchar(36),
  conversation_id varchar(36),
  reservation_id varchar(36),
  status varchar(32) not null default 'open',
  payload json,
  acknowledged_at timestamp null,
  resolved_at timestamp null,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  key messaging_alerts_status_idx (status),
  key messaging_alerts_type_idx (alert_type),
  key messaging_alerts_reservation_idx (reservation_id),
  constraint messaging_alerts_contact_id_messaging_contacts_id_fk foreign key (contact_id) references messaging_contacts(id) on delete set null,
  constraint messaging_alerts_conversation_id_messaging_conversations_id_fk foreign key (conversation_id) references messaging_conversations(id) on delete set null,
  constraint messaging_alerts_reservation_id_reservations_id_fk foreign key (reservation_id) references reservations(id) on delete set null
);

--> statement-breakpoint

create table if not exists manager_contacts (
  id varchar(36) not null primary key,
  contact_type varchar(32) not null default 'supplier',
  name varchar(255) not null,
  company varchar(255),
  role varchar(64),
  phone varchar(32),
  email varchar(255),
  notes text,
  metadata json,
  last_seen_at timestamp null,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  key manager_contacts_name_idx (name),
  key manager_contacts_company_idx (company),
  key manager_contacts_phone_idx (phone)
);

--> statement-breakpoint

create table if not exists manager_tasks (
  id varchar(36) not null primary key,
  task_type varchar(32) not null default 'task',
  title varchar(255) not null,
  description text,
  status varchar(32) not null default 'open',
  priority varchar(16) not null default 'normal',
  due_at timestamp null,
  contact_id varchar(36),
  source_alert_id varchar(36),
  source_conversation_id varchar(36),
  source_reservation_id varchar(36),
  payload json,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  key manager_tasks_status_idx (status),
  key manager_tasks_due_idx (due_at),
  key manager_tasks_type_idx (task_type),
  constraint mt_contact_fk foreign key (contact_id) references manager_contacts(id) on delete set null,
  constraint mt_alert_fk foreign key (source_alert_id) references messaging_alerts(id) on delete set null,
  constraint mt_conv_fk foreign key (source_conversation_id) references messaging_conversations(id) on delete set null,
  constraint mt_res_fk foreign key (source_reservation_id) references reservations(id) on delete set null
);

--> statement-breakpoint

create table if not exists manager_documents (
  id varchar(36) not null primary key,
  contact_id varchar(36),
  title varchar(255) not null,
  category varchar(64) not null default 'general',
  description text,
  file_name varchar(255),
  storage_path varchar(512),
  tags json,
  status varchar(32) not null default 'active',
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  key manager_documents_title_idx (title),
  key manager_documents_category_idx (category),
  key manager_documents_status_idx (status),
  constraint manager_documents_contact_id_manager_contacts_id_fk foreign key (contact_id) references manager_contacts(id) on delete set null
);
