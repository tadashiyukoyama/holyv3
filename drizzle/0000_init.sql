-- Initial schema for Holy Water Reservas (MySQL)

create table if not exists users (
  id varchar(36) not null primary key,
  email varchar(255) not null unique,
  password_hash varchar(255) not null,
  role varchar(32) not null default 'admin',
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp
);

--> statement-breakpoint

create table if not exists settings (
  `key` varchar(191) not null primary key,
  value text,
  updated_at timestamp not null default current_timestamp on update current_timestamp
);

--> statement-breakpoint

create table if not exists customers (
  id varchar(36) not null primary key,
  name varchar(255) not null,
  phone varchar(32),
  notes text,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  key customers_phone_idx (phone),
  key customers_name_idx (name)
);

--> statement-breakpoint

create table if not exists dining_rooms (
  id varchar(36) not null primary key,
  name varchar(255) not null,
  width int not null default 900,
  height int not null default 560,
  background text,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp
);

--> statement-breakpoint

create table if not exists tables (
  id varchar(36) not null primary key,
  room_id varchar(36),
  code varchar(64) not null,
  name varchar(255) not null,
  capacity int not null default 2,
  shape varchar(16) not null default 'round',
  status varchar(32) not null default 'available',
  is_active boolean not null default true,
  x int not null default 10,
  y int not null default 10,
  w int not null default 90,
  h int not null default 90,
  rotation int not null default 0,
  notes text,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  key tables_room_idx (room_id),
  key tables_code_idx (code),
  constraint tables_room_id_dining_rooms_id_fk foreign key (room_id) references dining_rooms(id) on delete set null
);

--> statement-breakpoint

create table if not exists reservations (
  id varchar(36) not null primary key,
  code varchar(64) not null,
  customer_id varchar(36),
  customer_name varchar(255) not null,
  customer_phone varchar(32),
  reservation_date date not null,
  reservation_time time not null,
  party_size int not null default 2,
  status varchar(32) not null default 'pending',
  table_id varchar(36),
  notes text,
  source varchar(32) not null default 'manual',
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  key reservations_date_idx (reservation_date),
  key reservations_table_idx (table_id),
  constraint reservations_customer_id_customers_id_fk foreign key (customer_id) references customers(id) on delete set null,
  constraint reservations_table_id_tables_id_fk foreign key (table_id) references tables(id) on delete set null
);

--> statement-breakpoint

create table if not exists waitlist (
  id varchar(36) not null primary key,
  customer_name varchar(255) not null,
  customer_phone varchar(32),
  party_size int not null default 2,
  status varchar(32) not null default 'waiting',
  notes text,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  key waitlist_status_idx (status)
);

--> statement-breakpoint

create table if not exists coupons (
  id varchar(36) not null primary key,
  code varchar(64) not null unique,
  description text,
  active boolean not null default true,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp
);

--> statement-breakpoint

create table if not exists restaurant_events (
  id varchar(36) not null primary key,
  title varchar(255) not null,
  event_date date not null,
  notes text,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp
);

--> statement-breakpoint

create table if not exists support_audit (
  id varchar(36) not null primary key,
  actor varchar(32) not null default 'system',
  action varchar(255) not null,
  payload json,
  created_at timestamp not null default current_timestamp
);

--> statement-breakpoint

create table if not exists support_messages (
  id varchar(36) not null primary key,
  session_id varchar(191) not null,
  role varchar(16) not null,
  content text not null,
  meta json,
  created_at timestamp not null default current_timestamp
);

--> statement-breakpoint

create table if not exists memory_short (
  id varchar(36) not null primary key,
  `key` varchar(191) not null,
  value text not null,
  created_at timestamp not null default current_timestamp
);

--> statement-breakpoint

create table if not exists memory_long (
  id varchar(36) not null primary key,
  `key` varchar(191) not null,
  value text not null,
  created_at timestamp not null default current_timestamp
);
