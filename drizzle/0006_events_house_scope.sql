-- House scoped events

alter table restaurant_events add column house_key varchar(32) null after event_date;

--> statement-breakpoint

create index restaurant_events_house_key_idx on restaurant_events (house_key);

