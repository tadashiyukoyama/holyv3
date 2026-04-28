-- Reservation check-in and table allocation timer

alter table reservations add column table_assigned_at timestamp null after table_id;

--> statement-breakpoint

update reservations
set table_assigned_at = updated_at
where table_id is not null
  and status in ('pending', 'confirmed', 'checked_in')
  and table_assigned_at is null;
