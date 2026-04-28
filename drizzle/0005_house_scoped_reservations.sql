-- House scoped reservations and waitlist

alter table dining_rooms add column house_key varchar(32) null after name;

--> statement-breakpoint

alter table reservations add column room_id varchar(36) null after customer_phone;

--> statement-breakpoint

alter table waitlist add column room_id varchar(36) null after customer_phone;

--> statement-breakpoint

create unique index dining_rooms_house_key_uq on dining_rooms (house_key);

--> statement-breakpoint

create index reservations_room_idx on reservations (room_id);

--> statement-breakpoint

create index waitlist_room_idx on waitlist (room_id);
