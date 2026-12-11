begin;

create table public.old_register_records (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  customer_id uuid,
  old_slip_number text not null check (length(btrim(old_slip_number)) between 1 and 40),
  first_name text not null check (length(btrim(first_name)) between 1 and 100),
  surname text not null check (length(btrim(surname)) between 1 and 100),
  mobile text,
  address text,
  garment_type_id text,
  garment_type text,
  garment_description text,
  measurement_mode text check (measurement_mode is null or measurement_mode in ('Normal', 'Sample')),
  measurement_unit text check (measurement_unit is null or measurement_unit in ('Inches', 'Centimeters')),
  measurement_fields jsonb not null default '[]'::jsonb check (jsonb_typeof(measurement_fields) = 'array'),
  historical_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id),
  foreign key (shop_id, customer_id) references public.customers (shop_id, id) on delete set null (customer_id)
);

create unique index old_register_records_shop_slip_unique
  on public.old_register_records (shop_id, lower(btrim(old_slip_number)));
create index old_register_records_shop_name_idx
  on public.old_register_records (shop_id, lower(surname), lower(first_name));
create index old_register_records_shop_customer_idx
  on public.old_register_records (shop_id, customer_id)
  where customer_id is not null;
create index old_register_records_shop_mobile_idx
  on public.old_register_records (shop_id, mobile)
  where mobile is not null;

create trigger old_register_records_touch_updated_at
  before update on public.old_register_records
  for each row execute function private.touch_updated_at();
create trigger old_register_records_audit
  after insert or update or delete on public.old_register_records
  for each row execute function private.record_audit_change();

alter table public.old_register_records enable row level security;

create policy "Members can read old register records" on public.old_register_records
  for select to authenticated using ((select private.is_shop_member(shop_id)));
create policy "Members can add old register records" on public.old_register_records
  for insert to authenticated with check ((select private.is_shop_member(shop_id)));
create policy "Members can update old register records" on public.old_register_records
  for update to authenticated using ((select private.is_shop_member(shop_id)))
  with check ((select private.is_shop_member(shop_id)));
create policy "Owners can delete old register records" on public.old_register_records
  for delete to authenticated using ((select private.is_shop_owner(shop_id)));

grant select, insert, update, delete on public.old_register_records to authenticated;

create or replace function public.search_old_register_page(
  p_shop_id uuid,
  p_search text default '',
  p_limit integer default 50,
  p_offset integer default 0
)
returns table(
  id uuid,
  customer_id uuid,
  old_slip_number text,
  first_name text,
  surname text,
  mobile text,
  address text,
  garment_type_id text,
  garment_type text,
  garment_description text,
  measurement_mode text,
  measurement_unit text,
  measurement_fields jsonb,
  historical_notes text,
  created_at timestamptz,
  updated_at timestamptz,
  total_records bigint
)
language sql stable
set search_path = ''
as $function$
  with search_input as (
    select lower(btrim(coalesce(p_search, ''))) as term
  ), matched as (
    select r.*
    from public.old_register_records r
    cross join search_input s
    where r.shop_id = p_shop_id
      and (
        s.term = ''
        or strpos(lower(r.old_slip_number), s.term) > 0
        or strpos(lower(r.first_name), s.term) > 0
        or strpos(lower(r.surname), s.term) > 0
        or strpos(lower(coalesce(r.mobile, '')), s.term) > 0
      )
  )
  select m.id, m.customer_id, m.old_slip_number, m.first_name, m.surname,
    m.mobile, m.address, m.garment_type_id, m.garment_type,
    m.garment_description, m.measurement_mode, m.measurement_unit,
    m.measurement_fields, m.historical_notes, m.created_at, m.updated_at,
    count(*) over()
  from matched m
  order by
    case when lower(btrim(m.old_slip_number)) = lower(btrim(coalesce(p_search, ''))) then 0 else 1 end,
    m.old_slip_number collate "C",
    m.id
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$function$;

revoke all on function public.search_old_register_page(uuid, text, integer, integer) from public, anon;
grant execute on function public.search_old_register_page(uuid, text, integer, integer) to authenticated;

commit;
