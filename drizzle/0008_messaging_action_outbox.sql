-- Persistent outbox for mutating / notification side effects

create table messaging_action_outbox (
  id varchar(36) not null primary key,
  action_type varchar(64) not null,
  status varchar(32) not null default 'queued',
  dedupe_key varchar(191) null,
  payload json null,
  attempt_count int not null default 0,
  last_error text null,
  available_at timestamp not null default current_timestamp,
  processed_at timestamp null,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp
);
--> statement-breakpoint

create unique index messaging_action_outbox_dedupe_uq on messaging_action_outbox (dedupe_key);
--> statement-breakpoint
create index messaging_action_outbox_action_idx on messaging_action_outbox (action_type);
--> statement-breakpoint
create index messaging_action_outbox_status_idx on messaging_action_outbox (status);
--> statement-breakpoint
create index messaging_action_outbox_available_idx on messaging_action_outbox (available_at);
