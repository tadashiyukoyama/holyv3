-- Customer history and sector context for the premium central

alter table customers add column company varchar(255) null after name;
--> statement-breakpoint

alter table customers add column history_summary text null after notes;
--> statement-breakpoint

alter table customers add column last_contact_at timestamp null after updated_at;
--> statement-breakpoint

alter table customers add column last_channel varchar(32) null after last_contact_at;
--> statement-breakpoint

alter table customers add column last_sector varchar(32) null after last_channel;
--> statement-breakpoint

create index customers_company_idx on customers (company);
--> statement-breakpoint

create index customers_last_contact_idx on customers (last_contact_at);
--> statement-breakpoint

alter table messaging_conversations add column service_sector varchar(32) null after status;
--> statement-breakpoint

alter table messaging_conversations add column priority varchar(16) not null default 'normal' after service_sector;
--> statement-breakpoint

create index messaging_conversations_service_sector_idx on messaging_conversations (service_sector);
