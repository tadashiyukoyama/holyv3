-- Coupon rules for percentage discounts and birthday free-bill policy

alter table coupons add column coupon_type varchar(32) not null default 'percentage';

--> statement-breakpoint

alter table coupons add column discount_percent int not null default 0;

--> statement-breakpoint

alter table coupons add column minimum_party_size int not null default 0;

--> statement-breakpoint

alter table coupons add column applies_to_birthday boolean not null default false;

--> statement-breakpoint

update coupons
set
  coupon_type = case
    when lower(coalesce(description, '')) like '%anivers%' then 'birthday_free_bill'
    else 'percentage'
  end,
  discount_percent = case
    when lower(coalesce(description, '')) regexp '[0-9]+%'
      then cast(regexp_replace(coalesce(description, ''), '[^0-9]', '') as unsigned)
    when lower(coalesce(description, '')) like '%anivers%' then 100
    else discount_percent
  end,
  minimum_party_size = case
    when lower(coalesce(description, '')) like '%anivers%' then greatest(minimum_party_size, 15)
    else minimum_party_size
  end,
  applies_to_birthday = case
    when lower(coalesce(description, '')) like '%anivers%' then true
    else applies_to_birthday
  end;

--> statement-breakpoint

insert into coupons (id, code, description, coupon_type, discount_percent, minimum_party_size, applies_to_birthday, active, created_at, updated_at)
select
  uuid(),
  'ANIVERSARIO15',
  'Aniversariante ganha a propria conta gratis com reserva de 15 pessoas ou mais',
  'birthday_free_bill',
  100,
  15,
  true,
  true,
  current_timestamp,
  current_timestamp
where not exists (select 1 from coupons where code = 'ANIVERSARIO15');