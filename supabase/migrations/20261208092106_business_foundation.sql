create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 160),
  contact text,
  address text,
  slip_prefix text not null default 'MM' check (length(btrim(slip_prefix)) between 1 and 12),
  next_slip_number bigint not null default 1001 check (next_slip_number > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.shop_memberships (
  shop_id uuid not null references public.shops (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete restrict,
  role text not null check (role in ('owner', 'staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (shop_id, user_id)
);

create index shop_memberships_user_idx on public.shop_memberships (user_id, is_active);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  first_name text not null check (length(btrim(first_name)) between 1 and 100),
  surname text not null check (length(btrim(surname)) between 1 and 100),
  mobile text not null check (mobile ~ '^[0-9+() -]{7,20}$'),
  address text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, mobile)
);

create index customers_shop_name_idx on public.customers (shop_id, lower(surname), lower(first_name));
create index customers_shop_mobile_idx on public.customers (shop_id, mobile);

create table public.garment_categories (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  garment_type_id text not null check (length(btrim(garment_type_id)) between 1 and 80),
  name text not null check (length(btrim(name)) between 1 and 120),
  default_charge numeric(12,2) not null default 0 check (default_charge >= 0 and default_charge <> 'NaN'::numeric),
  measurement_fields jsonb not null default '[]'::jsonb check (jsonb_typeof(measurement_fields) = 'array'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, garment_type_id),
  unique (shop_id, name)
);

create table public.measurement_templates (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  garment_category_id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 120),
  measurement_mode text not null default 'Normal' check (measurement_mode in ('Normal', 'Sample')),
  measurement_unit text not null default 'Inches' check (measurement_unit in ('Inches', 'Centimeters')),
  fields jsonb not null default '[]'::jsonb check (jsonb_typeof(fields) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id),
  foreign key (shop_id, garment_category_id)
    references public.garment_categories (shop_id, id) on delete restrict
);

create table public.measurement_profiles (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  customer_id uuid not null,
  garment_category_id uuid not null,
  measurement_mode text not null check (measurement_mode in ('Normal', 'Sample')),
  measurement_unit text not null check (measurement_unit in ('Inches', 'Centimeters')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, customer_id, garment_category_id, measurement_mode, measurement_unit),
  foreign key (shop_id, customer_id) references public.customers (shop_id, id) on delete restrict,
  foreign key (shop_id, garment_category_id) references public.garment_categories (shop_id, id) on delete restrict
);

create index measurement_profiles_customer_idx on public.measurement_profiles (shop_id, customer_id);

create table public.measurement_versions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  measurement_profile_id uuid not null,
  version_number integer not null check (version_number > 0),
  garment_name text not null check (length(btrim(garment_name)) between 1 and 120),
  measurement_mode text not null check (measurement_mode in ('Normal', 'Sample')),
  measurement_unit text not null check (measurement_unit in ('Inches', 'Centimeters')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, measurement_profile_id, version_number),
  foreign key (shop_id, measurement_profile_id) references public.measurement_profiles (shop_id, id) on delete restrict
);

create table public.measurement_values (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  measurement_version_id uuid not null,
  field_key text not null check (length(btrim(field_key)) between 1 and 120),
  field_label text not null check (length(btrim(field_label)) between 1 and 120),
  value numeric(10,2) check (value is null or (value >= 0 and value <> 'NaN'::numeric)),
  created_at timestamptz not null default now(),
  unique (shop_id, measurement_version_id, field_key),
  foreign key (shop_id, measurement_version_id) references public.measurement_versions (shop_id, id) on delete restrict
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  customer_id uuid not null,
  slip_number bigint not null check (slip_number > 0),
  idempotency_key uuid not null,
  booking_date date not null default current_date,
  delivery_date date not null,
  is_urgent boolean not null default false,
  cutting_date date,
  status text not null default 'Pending'
    check (status in ('Pending', 'In Progress', 'Ready', 'Delivered', 'Cancelled')),
  total_amount numeric(12,2) not null check (total_amount >= 0 and total_amount <> 'NaN'::numeric),
  notes text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, slip_number),
  unique (shop_id, idempotency_key),
  foreign key (shop_id, customer_id) references public.customers (shop_id, id) on delete restrict,
  check (delivery_date >= booking_date)
);

create index bookings_shop_date_idx on public.bookings (shop_id, booking_date desc);
create index bookings_shop_delivery_idx on public.bookings (shop_id, delivery_date, status);
create index bookings_shop_customer_idx on public.bookings (shop_id, customer_id, booking_date desc);
create index bookings_shop_status_idx on public.bookings (shop_id, status);

create table public.booking_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  booking_id uuid not null,
  garment_category_id uuid,
  garment_type_id text not null check (length(btrim(garment_type_id)) between 1 and 80),
  garment_name text not null check (length(btrim(garment_name)) between 1 and 120),
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0 and unit_price <> 'NaN'::numeric),
  subtotal numeric(14,2) generated always as (quantity * unit_price) stored,
  measurement_mode text not null check (measurement_mode in ('Normal', 'Sample')),
  measurement_unit text not null check (measurement_unit in ('Inches', 'Centimeters')),
  fitting text not null check (fitting in ('Slim Fit', 'Medium Fit', 'Loose Fit')),
  instructions text not null default '',
  button_option text check (button_option in ('Normal Button', 'Fancy Button', 'Clip Button')),
  cutting_status text not null default 'Pending' check (cutting_status in ('Pending', 'Completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id),
  foreign key (shop_id, booking_id) references public.bookings (shop_id, id) on delete restrict,
  foreign key (shop_id, garment_category_id) references public.garment_categories (shop_id, id) on delete restrict
);

create index booking_items_shop_booking_idx on public.booking_items (shop_id, booking_id);

create table public.booking_measurement_snapshots (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  booking_item_id uuid not null,
  measurement_version_id uuid,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'array'),
  created_at timestamptz not null default now(),
  unique (shop_id, booking_item_id),
  foreign key (shop_id, booking_item_id) references public.booking_items (shop_id, id) on delete restrict,
  foreign key (shop_id, measurement_version_id) references public.measurement_versions (shop_id, id) on delete restrict
);

create table public.garment_customizations (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  booking_item_id uuid not null,
  customization_type text not null check (length(btrim(customization_type)) between 1 and 100),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id),
  foreign key (shop_id, booking_item_id) references public.booking_items (shop_id, id) on delete restrict
);

create index garment_customizations_booking_item_idx on public.garment_customizations (shop_id, booking_item_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  booking_id uuid not null,
  old_status text check (old_status in ('Pending', 'In Progress', 'Ready', 'Delivered', 'Cancelled')),
  new_status text not null check (new_status in ('Pending', 'In Progress', 'Ready', 'Delivered', 'Cancelled')),
  changed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (shop_id, booking_id) references public.bookings (shop_id, id) on delete restrict
);

create index order_status_history_booking_idx on public.order_status_history (shop_id, booking_id, created_at desc);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  booking_id uuid not null,
  total_amount numeric(12,2) not null check (total_amount >= 0 and total_amount <> 'NaN'::numeric),
  paid_amount numeric(12,2) not null default 0
    check (paid_amount >= 0 and paid_amount <= total_amount and paid_amount <> 'NaN'::numeric),
  balance_amount numeric(12,2) generated always as (total_amount - paid_amount) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, booking_id),
  foreign key (shop_id, booking_id) references public.bookings (shop_id, id) on delete restrict
);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  invoice_id uuid not null,
  booking_item_id uuid not null,
  description text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0 and unit_price <> 'NaN'::numeric),
  subtotal numeric(14,2) generated always as (quantity * unit_price) stored,
  created_at timestamptz not null default now(),
  foreign key (shop_id, invoice_id) references public.invoices (shop_id, id) on delete restrict,
  foreign key (shop_id, booking_item_id) references public.booking_items (shop_id, id) on delete restrict
);

create index invoice_items_invoice_idx on public.invoice_items (shop_id, invoice_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  invoice_id uuid not null,
  amount numeric(12,2) not null check (amount > 0 and amount <> 'NaN'::numeric),
  payment_method text not null default 'Cash'
    check (payment_method in ('Cash', 'UPI', 'Card', 'Bank Transfer', 'Other')),
  reference text,
  received_by uuid references auth.users (id) on delete set null,
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (shop_id, invoice_id) references public.invoices (shop_id, id) on delete restrict
);

create index payments_invoice_idx on public.payments (shop_id, invoice_id, received_at desc);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  user_id uuid references auth.users (id) on delete set null,
  full_name text not null check (length(btrim(full_name)) between 1 and 160),
  mobile text,
  job_title text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id)
);

create index employees_shop_active_idx on public.employees (shop_id, is_active, full_name);

create table public.inventory (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 160),
  sku text,
  quantity numeric(12,2) not null default 0 check (quantity >= 0 and quantity <> 'NaN'::numeric),
  unit text not null default 'piece' check (length(btrim(unit)) between 1 and 30),
  unit_cost numeric(12,2) not null default 0 check (unit_cost >= 0 and unit_cost <> 'NaN'::numeric),
  reorder_level numeric(12,2) not null default 0 check (reorder_level >= 0 and reorder_level <> 'NaN'::numeric),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, sku)
);

create index inventory_shop_name_idx on public.inventory (shop_id, lower(name));

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  description text not null check (length(btrim(description)) between 1 and 240),
  category text not null check (length(btrim(category)) between 1 and 100),
  amount numeric(12,2) not null check (amount > 0 and amount <> 'NaN'::numeric),
  expense_date date not null default current_date,
  notes text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, id)
);

create index expenses_shop_date_idx on public.expenses (shop_id, expense_date desc);

create table public.shop_settings (
  shop_id uuid primary key references public.shops (id) on delete restrict,
  default_delivery_days integer not null default 15 check (default_delivery_days between 1 and 365),
  default_cutting_days integer not null default 3 check (default_cutting_days between 0 and 365),
  measurement_unit text not null default 'Inches' check (measurement_unit in ('Inches', 'Centimeters')),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  actor_id uuid references auth.users (id) on delete set null,
  table_name text not null,
  record_id uuid,
  operation text not null check (operation in ('INSERT', 'UPDATE', 'DELETE')),
  changed_fields text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index audit_logs_shop_created_idx on public.audit_logs (shop_id, created_at desc);

create or replace function private.is_shop_member(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.shop_memberships m
    where m.shop_id = p_shop_id
      and m.user_id = (select auth.uid())
      and m.is_active
  );
$$;

create or replace function private.is_shop_owner(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.shop_memberships m
    where m.shop_id = p_shop_id
      and m.user_id = (select auth.uid())
      and m.is_active
      and m.role = 'owner'
  );
$$;

revoke all on function private.is_shop_member(uuid) from public, anon;
revoke all on function private.is_shop_owner(uuid) from public, anon;
grant execute on function private.is_shop_member(uuid) to authenticated;
grant execute on function private.is_shop_owner(uuid) to authenticated;

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function private.set_booking_delivery_date()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_delivery_days integer;
  v_cutting_days integer;
begin
  select ss.default_delivery_days, ss.default_cutting_days
    into v_delivery_days, v_cutting_days
    from public.shop_settings ss
    where ss.shop_id = new.shop_id;

  if new.delivery_date is null then
    new.delivery_date := new.booking_date + coalesce(v_delivery_days, 15);
  end if;
  if new.cutting_date is null then
    new.cutting_date := new.delivery_date - coalesce(v_cutting_days, 3);
  end if;
  return new;
end;
$$;

create or replace function private.prevent_immutable_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Historical records are immutable' using errcode = '55000';
end;
$$;

create or replace function private.record_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status is distinct from new.status then
    insert into public.order_status_history (shop_id, booking_id, old_status, new_status, changed_by)
    values (new.shop_id, new.id, old.status, new.status, (select auth.uid()));
  end if;
  return new;
end;
$$;

create or replace function private.record_audit_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_shop_id uuid;
  v_record_id uuid;
  v_changed_fields text[] := '{}';
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    v_shop_id := (v_new ->> 'shop_id')::uuid;
    v_record_id := coalesce((v_new ->> 'id')::uuid, (v_new ->> 'user_id')::uuid, (v_new ->> 'shop_id')::uuid);
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    v_shop_id := (v_new ->> 'shop_id')::uuid;
    v_record_id := coalesce((v_new ->> 'id')::uuid, (v_new ->> 'user_id')::uuid, (v_new ->> 'shop_id')::uuid);
    select coalesce(array_agg(n.key), '{}')
      into v_changed_fields
      from jsonb_each(v_new) n
      where n.value is distinct from (v_old -> n.key);
  else
    v_old := to_jsonb(old);
    v_shop_id := (v_old ->> 'shop_id')::uuid;
    v_record_id := coalesce((v_old ->> 'id')::uuid, (v_old ->> 'user_id')::uuid, (v_old ->> 'shop_id')::uuid);
  end if;

  insert into public.audit_logs (shop_id, actor_id, table_name, record_id, operation, changed_fields)
  values (v_shop_id, (select auth.uid()), tg_table_name, v_record_id, tg_op, v_changed_fields);

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create or replace function private.apply_payment_to_invoice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.invoices
    set paid_amount = paid_amount + new.amount
    where shop_id = new.shop_id and id = new.invoice_id;
  if not found then
    raise exception 'Invoice not found for payment' using errcode = '23503';
  end if;
  return new;
end;
$$;

revoke all on function private.touch_updated_at() from public, anon, authenticated;
revoke all on function private.set_booking_delivery_date() from public, anon, authenticated;
revoke all on function private.prevent_immutable_change() from public, anon, authenticated;
revoke all on function private.record_status_change() from public, anon, authenticated;
revoke all on function private.record_audit_change() from public, anon, authenticated;
revoke all on function private.apply_payment_to_invoice() from public, anon, authenticated;

create trigger profiles_touch_updated_at before update on public.profiles
  for each row execute function private.touch_updated_at();
create trigger shops_touch_updated_at before update on public.shops
  for each row execute function private.touch_updated_at();
create trigger memberships_touch_updated_at before update on public.shop_memberships
  for each row execute function private.touch_updated_at();
create trigger customers_touch_updated_at before update on public.customers
  for each row execute function private.touch_updated_at();
create trigger categories_touch_updated_at before update on public.garment_categories
  for each row execute function private.touch_updated_at();
create trigger templates_touch_updated_at before update on public.measurement_templates
  for each row execute function private.touch_updated_at();
create trigger measurement_profiles_touch_updated_at before update on public.measurement_profiles
  for each row execute function private.touch_updated_at();
create trigger bookings_delivery_date before insert on public.bookings
  for each row execute function private.set_booking_delivery_date();
create trigger bookings_touch_updated_at before update on public.bookings
  for each row execute function private.touch_updated_at();
create trigger bookings_status_history after update on public.bookings
  for each row execute function private.record_status_change();
create trigger booking_items_touch_updated_at before update on public.booking_items
  for each row execute function private.touch_updated_at();
create trigger snapshots_immutable before update or delete on public.booking_measurement_snapshots
  for each row execute function private.prevent_immutable_change();
create trigger measurement_versions_immutable before update or delete on public.measurement_versions
  for each row execute function private.prevent_immutable_change();
create trigger measurements_immutable before update or delete on public.measurement_values
  for each row execute function private.prevent_immutable_change();
create trigger customizations_touch_updated_at before update on public.garment_customizations
  for each row execute function private.touch_updated_at();
create trigger invoices_touch_updated_at before update on public.invoices
  for each row execute function private.touch_updated_at();
create trigger payments_update_invoice after insert on public.payments
  for each row execute function private.apply_payment_to_invoice();
create trigger employees_touch_updated_at before update on public.employees
  for each row execute function private.touch_updated_at();
create trigger inventory_touch_updated_at before update on public.inventory
  for each row execute function private.touch_updated_at();
create trigger expenses_touch_updated_at before update on public.expenses
  for each row execute function private.touch_updated_at();
create trigger settings_touch_updated_at before update on public.shop_settings
  for each row execute function private.touch_updated_at();

create trigger customers_audit after insert or update or delete on public.customers
  for each row execute function private.record_audit_change();
create trigger memberships_audit after insert or update or delete on public.shop_memberships
  for each row execute function private.record_audit_change();
create trigger customizations_audit after insert or update or delete on public.garment_customizations
  for each row execute function private.record_audit_change();
create trigger bookings_audit after insert or update or delete on public.bookings
  for each row execute function private.record_audit_change();
create trigger payments_audit after insert or update or delete on public.payments
  for each row execute function private.record_audit_change();
create trigger employees_audit after insert or update or delete on public.employees
  for each row execute function private.record_audit_change();
create trigger inventory_audit after insert or update or delete on public.inventory
  for each row execute function private.record_audit_change();
create trigger expenses_audit after insert or update or delete on public.expenses
  for each row execute function private.record_audit_change();
create trigger settings_audit after insert or update or delete on public.shop_settings
  for each row execute function private.record_audit_change();

alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.shop_memberships enable row level security;
alter table public.customers enable row level security;
alter table public.garment_categories enable row level security;
alter table public.measurement_templates enable row level security;
alter table public.measurement_profiles enable row level security;
alter table public.measurement_versions enable row level security;
alter table public.measurement_values enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_items enable row level security;
alter table public.booking_measurement_snapshots enable row level security;
alter table public.garment_customizations enable row level security;
alter table public.order_status_history enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments enable row level security;
alter table public.employees enable row level security;
alter table public.inventory enable row level security;
alter table public.expenses enable row level security;
alter table public.shop_settings enable row level security;
alter table public.audit_logs enable row level security;

create policy "Profiles are readable by their user" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Users create their own profile" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "Users update their own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Shop members can read their shop" on public.shops
  for select to authenticated using ((select private.is_shop_member(id)));
create policy "Members can read shop memberships" on public.shop_memberships
  for select to authenticated using (user_id = (select auth.uid()) or (select private.is_shop_member(shop_id)));
create policy "Owners can add staff memberships" on public.shop_memberships
  for insert to authenticated with check ((select private.is_shop_owner(shop_id)) and role = 'staff');
create policy "Owners can update staff memberships" on public.shop_memberships
  for update to authenticated using ((select private.is_shop_owner(shop_id)) and role = 'staff')
  with check ((select private.is_shop_owner(shop_id)) and role = 'staff');
create policy "Owners can remove staff memberships" on public.shop_memberships
  for delete to authenticated using ((select private.is_shop_owner(shop_id)) and role = 'staff');

create policy "Members can read customers" on public.customers
  for select to authenticated using ((select private.is_shop_member(shop_id)));
create policy "Members can create customers" on public.customers
  for insert to authenticated with check ((select private.is_shop_member(shop_id)));
create policy "Members can update customers" on public.customers
  for update to authenticated using ((select private.is_shop_member(shop_id)))
  with check ((select private.is_shop_member(shop_id)));
create policy "Members can delete unreferenced customers" on public.customers
  for delete to authenticated using ((select private.is_shop_member(shop_id)));

create policy "Members manage garment categories" on public.garment_categories
  for all to authenticated using ((select private.is_shop_member(shop_id)))
  with check ((select private.is_shop_member(shop_id)));
create policy "Members manage measurement templates" on public.measurement_templates
  for all to authenticated using ((select private.is_shop_member(shop_id)))
  with check ((select private.is_shop_member(shop_id)));
create policy "Members manage measurement profiles" on public.measurement_profiles
  for all to authenticated using ((select private.is_shop_member(shop_id)))
  with check ((select private.is_shop_member(shop_id)));
create policy "Members can read measurement versions" on public.measurement_versions
  for select to authenticated using ((select private.is_shop_member(shop_id)));
create policy "Members can create measurement versions" on public.measurement_versions
  for insert to authenticated with check ((select private.is_shop_member(shop_id)));
create policy "Members can read measurement values" on public.measurement_values
  for select to authenticated using ((select private.is_shop_member(shop_id)));
create policy "Members can create measurement values" on public.measurement_values
  for insert to authenticated with check ((select private.is_shop_member(shop_id)));

create policy "Members can read bookings" on public.bookings
  for select to authenticated using ((select private.is_shop_member(shop_id)));
create policy "Members can update bookings" on public.bookings
  for update to authenticated using ((select private.is_shop_member(shop_id)))
  with check ((select private.is_shop_member(shop_id)));
create policy "Members can read booking items" on public.booking_items
  for select to authenticated using ((select private.is_shop_member(shop_id)));
create policy "Members update booking cutting status" on public.booking_items
  for update to authenticated using ((select private.is_shop_member(shop_id)))
  with check ((select private.is_shop_member(shop_id)));
create policy "Members can read immutable measurement snapshots" on public.booking_measurement_snapshots
  for select to authenticated using ((select private.is_shop_member(shop_id)));
create policy "Members manage garment customizations" on public.garment_customizations
  for all to authenticated using ((select private.is_shop_member(shop_id)))
  with check ((select private.is_shop_member(shop_id)));
create policy "Members can read order status history" on public.order_status_history
  for select to authenticated using ((select private.is_shop_member(shop_id)));
create policy "Members can read invoices" on public.invoices
  for select to authenticated using ((select private.is_shop_member(shop_id)));
create policy "Members can read invoice items" on public.invoice_items
  for select to authenticated using ((select private.is_shop_member(shop_id)));
create policy "Members can read payments" on public.payments
  for select to authenticated using ((select private.is_shop_member(shop_id)));
create policy "Members can record payments" on public.payments
  for insert to authenticated with check ((select private.is_shop_member(shop_id)));

create policy "Members can read employees" on public.employees
  for select to authenticated using ((select private.is_shop_member(shop_id)));
create policy "Owners manage employees" on public.employees
  for insert to authenticated with check ((select private.is_shop_owner(shop_id)));
create policy "Owners update employees" on public.employees
  for update to authenticated using ((select private.is_shop_owner(shop_id)))
  with check ((select private.is_shop_owner(shop_id)));
create policy "Owners delete employees" on public.employees
  for delete to authenticated using ((select private.is_shop_owner(shop_id)));

create policy "Members manage inventory" on public.inventory
  for all to authenticated using ((select private.is_shop_member(shop_id)))
  with check ((select private.is_shop_member(shop_id)));
create policy "Members manage expenses" on public.expenses
  for all to authenticated using ((select private.is_shop_member(shop_id)))
  with check ((select private.is_shop_member(shop_id)));
create policy "Members can read shop settings" on public.shop_settings
  for select to authenticated using ((select private.is_shop_member(shop_id)));
create policy "Owners update shop settings" on public.shop_settings
  for update to authenticated using ((select private.is_shop_owner(shop_id)))
  with check ((select private.is_shop_owner(shop_id)));
create policy "Owners can read audit logs" on public.audit_logs
  for select to authenticated using ((select private.is_shop_owner(shop_id)));

revoke all on table
  public.profiles, public.shops, public.shop_memberships, public.customers,
  public.garment_categories, public.measurement_templates, public.measurement_profiles,
  public.measurement_versions, public.measurement_values, public.bookings,
  public.booking_items, public.booking_measurement_snapshots, public.garment_customizations,
  public.order_status_history, public.invoices, public.invoice_items, public.payments,
  public.employees, public.inventory, public.expenses, public.shop_settings, public.audit_logs
from public, anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select on public.shops to authenticated;
grant select, insert, update, delete on public.shop_memberships to authenticated;
grant select, insert, update, delete on public.customers to authenticated;
grant select, insert, update, delete on public.garment_categories to authenticated;
grant select, insert, update, delete on public.measurement_templates to authenticated;
grant select, insert, update, delete on public.measurement_profiles to authenticated;
grant select, insert on public.measurement_versions to authenticated;
grant select, insert on public.measurement_values to authenticated;
grant select, update (delivery_date, is_urgent, cutting_date, status, notes) on public.bookings to authenticated;
grant select on public.booking_items, public.booking_measurement_snapshots, public.order_status_history,
  public.invoices, public.invoice_items to authenticated;
grant update (cutting_status) on public.booking_items to authenticated;
grant select, insert, update, delete on public.garment_customizations to authenticated;
grant select, insert on public.payments to authenticated;
grant select, insert, update, delete on public.inventory, public.expenses to authenticated;
grant select on public.employees, public.shop_settings, public.audit_logs to authenticated;
grant insert, update, delete on public.employees to authenticated;
grant update on public.shop_settings to authenticated;

create or replace function public.create_booking(
  p_shop_id uuid,
  p_customer_id uuid,
  p_booking_date date,
  p_delivery_date date,
  p_is_urgent boolean,
  p_items jsonb,
  p_advance_amount numeric,
  p_idempotency_key uuid
)
returns table (booking_id uuid, slip_number bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_next_slip bigint;
  v_booking_id uuid;
  v_booking_slip bigint;
  v_total numeric(12,2);
  v_invoice_id uuid;
  v_item jsonb;
  v_item_id uuid;
  v_category_id uuid;
  v_delivery_days integer;
  v_cutting_days integer;
  v_advance numeric(12,2);
begin
  if (select auth.uid()) is null or not (select private.is_shop_member(p_shop_id)) then
    raise exception 'Not authorized for this shop' using errcode = '42501';
  end if;
  if p_idempotency_key is null then
    raise exception 'An idempotency key is required' using errcode = '22023';
  end if;
  if p_advance_amount is null then
    raise exception 'An advance amount is required' using errcode = '22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'At least one booking item is required' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.customers c where c.shop_id = p_shop_id and c.id = p_customer_id
  ) then
    raise exception 'Customer does not belong to this shop' using errcode = '23503';
  end if;

  select s.next_slip_number into v_next_slip
    from public.shops s where s.id = p_shop_id for update;
  if not found then
    raise exception 'Shop not found' using errcode = '23503';
  end if;
  select ss.default_delivery_days, ss.default_cutting_days
    into v_delivery_days, v_cutting_days
    from public.shop_settings ss where ss.shop_id = p_shop_id;
  if not found then
    raise exception 'Shop settings are not configured' using errcode = 'P0002';
  end if;

  select b.id, b.slip_number into v_booking_id, v_booking_slip
    from public.bookings b
    where b.shop_id = p_shop_id and b.idempotency_key = p_idempotency_key;
  if found then
    return query select v_booking_id, v_booking_slip;
    return;
  end if;

  select coalesce(sum((item ->> 'quantity')::integer * round((item ->> 'unit_price')::numeric, 2)), 0)::numeric(12,2)
    into v_total
    from jsonb_array_elements(p_items) as entry(item);
  v_advance := round(p_advance_amount, 2);
  if v_total = 'NaN'::numeric or v_advance = 'NaN'::numeric
      or v_total < 0 or v_advance < 0 or v_advance > v_total then
    raise exception 'Invalid booking total or advance amount' using errcode = '22023';
  end if;

  update public.shops set next_slip_number = v_next_slip + 1 where id = p_shop_id;
  v_booking_slip := v_next_slip;

  insert into public.bookings (
    shop_id, customer_id, slip_number, idempotency_key, booking_date,
    delivery_date, is_urgent, cutting_date, total_amount, created_by
  )
  values (
    p_shop_id, p_customer_id, v_booking_slip, p_idempotency_key, coalesce(p_booking_date, current_date),
    coalesce(p_delivery_date, coalesce(p_booking_date, current_date) + v_delivery_days),
    coalesce(p_is_urgent, false),
    coalesce(p_delivery_date, coalesce(p_booking_date, current_date) + v_delivery_days) - v_cutting_days,
    v_total, (select auth.uid())
  )
  returning id into v_booking_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    select gc.id into v_category_id
      from public.garment_categories gc
      where gc.shop_id = p_shop_id and gc.garment_type_id = (v_item ->> 'garment_type_id');
    if not found then
      insert into public.garment_categories (
        shop_id, garment_type_id, name, default_charge, measurement_fields
      )
      values (
        p_shop_id, v_item ->> 'garment_type_id', v_item ->> 'garment_name',
        (v_item ->> 'unit_price')::numeric, coalesce(v_item -> 'measurements', '[]'::jsonb)
      )
      on conflict (shop_id, garment_type_id) do nothing;
      select gc.id into v_category_id
        from public.garment_categories gc
        where gc.shop_id = p_shop_id and gc.garment_type_id = (v_item ->> 'garment_type_id');
    end if;

    insert into public.booking_items (
      shop_id, booking_id, garment_category_id, garment_name, quantity, unit_price,
      garment_type_id, measurement_mode, measurement_unit, fitting, instructions, button_option
    )
    values (
      p_shop_id, v_booking_id, v_category_id,
      v_item ->> 'garment_name', (v_item ->> 'quantity')::integer, (v_item ->> 'unit_price')::numeric,
      v_item ->> 'garment_type_id',
      v_item ->> 'measurement_mode', v_item ->> 'measurement_unit', v_item ->> 'fitting',
      coalesce(v_item ->> 'instructions', ''), nullif(v_item ->> 'button_option', '')
    )
    returning id into v_item_id;

    insert into public.booking_measurement_snapshots (
      shop_id, booking_item_id, measurement_version_id, snapshot
    )
    values (
      p_shop_id, v_item_id, nullif(v_item ->> 'measurement_version_id', '')::uuid,
      coalesce(v_item -> 'measurements', '[]'::jsonb)
    );
  end loop;

  insert into public.invoices (shop_id, booking_id, total_amount)
    values (p_shop_id, v_booking_id, v_total)
    returning id into v_invoice_id;

  insert into public.invoice_items (shop_id, invoice_id, booking_item_id, description, quantity, unit_price)
    select bi.shop_id, v_invoice_id, bi.id, bi.garment_name, bi.quantity, bi.unit_price
      from public.booking_items bi
      where bi.shop_id = p_shop_id and bi.booking_id = v_booking_id;

  if v_advance > 0 then
    insert into public.payments (shop_id, invoice_id, amount, received_by)
      values (p_shop_id, v_invoice_id, v_advance, (select auth.uid()));
  end if;

  return query select v_booking_id, v_booking_slip;
end;
$$;

revoke all on function public.create_booking(uuid, uuid, date, date, boolean, jsonb, numeric, uuid) from public, anon;
grant execute on function public.create_booking(uuid, uuid, date, date, boolean, jsonb, numeric, uuid) to authenticated;

create or replace function public.provision_initial_shop(p_owner_id uuid, p_shop_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('mm_stitching.initial_shop', 0));
  if exists (select 1 from public.shops) then
    raise exception 'Initial shop has already been provisioned' using errcode = '23505';
  end if;
  if p_owner_id is null or not exists (select 1 from auth.users u where u.id = p_owner_id) then
    raise exception 'An existing authenticated owner is required' using errcode = '23503';
  end if;

  insert into public.shops (name) values (p_shop_name) returning id into v_shop_id;
  insert into public.profiles (id, full_name)
    select u.id, nullif(u.raw_user_meta_data ->> 'full_name', '')
    from auth.users u where u.id = p_owner_id
    on conflict (id) do nothing;
  insert into public.shop_memberships (shop_id, user_id, role)
    values (v_shop_id, p_owner_id, 'owner');
  insert into public.shop_settings (shop_id) values (v_shop_id);
  return v_shop_id;
end;
$$;

revoke all on function public.provision_initial_shop(uuid, text) from public, anon, authenticated;
grant execute on function public.provision_initial_shop(uuid, text) to service_role;

create or replace function public.create_measurement_version(
  p_shop_id uuid,
  p_customer_id uuid,
  p_garment_type_id text,
  p_garment_name text,
  p_measurement_mode text,
  p_measurement_unit text,
  p_fields jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category_id uuid;
  v_profile_id uuid;
  v_version_id uuid;
  v_version_number integer;
  v_field jsonb;
begin
  if (select auth.uid()) is null or not (select private.is_shop_member(p_shop_id)) then
    raise exception 'Not authorized for this shop' using errcode = '42501';
  end if;
  if p_fields is null or jsonb_typeof(p_fields) <> 'array' then
    raise exception 'Measurement fields must be an array' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.customers c where c.shop_id = p_shop_id and c.id = p_customer_id
  ) then
    raise exception 'Customer does not belong to this shop' using errcode = '23503';
  end if;

  insert into public.garment_categories (shop_id, garment_type_id, name)
  values (p_shop_id, p_garment_type_id, p_garment_name)
  on conflict (shop_id, garment_type_id) do nothing;
  select gc.id into v_category_id
    from public.garment_categories gc
    where gc.shop_id = p_shop_id and gc.garment_type_id = p_garment_type_id;

  insert into public.measurement_profiles (
    shop_id, customer_id, garment_category_id, measurement_mode, measurement_unit
  )
  values (p_shop_id, p_customer_id, v_category_id, p_measurement_mode, p_measurement_unit)
  on conflict (shop_id, customer_id, garment_category_id, measurement_mode, measurement_unit) do nothing;
  select mp.id into v_profile_id
    from public.measurement_profiles mp
    where mp.shop_id = p_shop_id
      and mp.customer_id = p_customer_id
      and mp.garment_category_id = v_category_id
      and mp.measurement_mode = p_measurement_mode
      and mp.measurement_unit = p_measurement_unit
    for update;

  select coalesce(max(mv.version_number), 0) + 1 into v_version_number
    from public.measurement_versions mv
    where mv.shop_id = p_shop_id and mv.measurement_profile_id = v_profile_id;
  insert into public.measurement_versions (
    shop_id, measurement_profile_id, version_number, garment_name, measurement_mode,
    measurement_unit, created_by
  )
  values (
    p_shop_id, v_profile_id, v_version_number, p_garment_name, p_measurement_mode,
    p_measurement_unit, (select auth.uid())
  )
  returning id into v_version_id;

  for v_field in select value from jsonb_array_elements(p_fields)
  loop
    insert into public.measurement_values (
      shop_id, measurement_version_id, field_key, field_label, value
    )
    values (
      p_shop_id, v_version_id, v_field ->> 'key', v_field ->> 'label',
      nullif(v_field ->> 'value', '')::numeric
    );
  end loop;

  return v_version_id;
end;
$$;

revoke all on function public.create_measurement_version(uuid, uuid, text, text, text, text, jsonb) from public, anon;
grant execute on function public.create_measurement_version(uuid, uuid, text, text, text, text, jsonb) to authenticated;

create or replace function public.update_shop_settings(
  p_shop_id uuid,
  p_name text,
  p_contact text,
  p_address text,
  p_default_delivery_days integer,
  p_default_cutting_days integer,
  p_measurement_unit text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select private.is_shop_owner(p_shop_id)) then
    raise exception 'Only the shop owner can update settings' using errcode = '42501';
  end if;

  update public.shops
    set name = p_name, contact = p_contact, address = p_address
    where id = p_shop_id;
  update public.shop_settings
    set default_delivery_days = p_default_delivery_days,
        default_cutting_days = p_default_cutting_days,
        measurement_unit = p_measurement_unit
    where shop_id = p_shop_id;
  if not found then
    raise exception 'Shop settings were not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.update_shop_settings(uuid, text, text, text, integer, integer, text) from public, anon;
grant execute on function public.update_shop_settings(uuid, text, text, text, integer, integer, text) to authenticated;