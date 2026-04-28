-- Tables merge / split support

create table if not exists table_groups (
  id varchar(36) not null primary key,
  room_id varchar(36),
  anchor_table_id varchar(36) not null,
  name varchar(255) not null,
  snapshot json,
  created_at timestamp not null default current_timestamp,
  updated_at timestamp not null default current_timestamp on update current_timestamp,
  key table_groups_room_idx (room_id),
  key table_groups_anchor_idx (anchor_table_id),
  constraint table_groups_room_id_dining_rooms_id_fk foreign key (room_id) references dining_rooms(id) on delete set null
);

--> statement-breakpoint

alter table tables add column group_id varchar(36) null;

--> statement-breakpoint

alter table tables add column merge_role varchar(16) not null default 'single';

--> statement-breakpoint

alter table tables add key tables_group_idx (group_id);

--> statement-breakpoint

alter table tables add constraint tables_group_id_table_groups_id_fk foreign key (group_id) references table_groups(id) on delete set null;