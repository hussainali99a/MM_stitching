create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.admin_users (
  id uuid primary key default gen_random_uuid(),
  username text not null,
  password_hash text not null,
  display_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint admin_users_username_key unique (username),
  constraint admin_users_username_format check (length(btrim(username)) between 3 and 100)
);

create table public.admin_sessions (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references public.admin_users(id) on delete restrict,
  token_hash text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  ip_hash text,
  user_agent text,
  constraint admin_sessions_token_hash_unique unique (token_hash)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid references public.admin_users(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  surname text not null,
  mobile text not null,
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customers_mobile_format check (mobile ~ '^[6-9][0-9]{9}$')
);

create table public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  note text not null,
  created_by_admin_id uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_notes_note_not_blank check (length(btrim(note)) > 0)
);

create table public.garments (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  name text not null,
  default_stitching_price numeric(12,2) not null default 0,
  illustration_path text,
  is_active boolean not null default true,
  sort_order integer not null,
  price_is_placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint garments_slug_unique unique (slug),
  constraint garments_price_nonnegative check (default_stitching_price >= 0),
  constraint garments_sort_order_nonnegative check (sort_order >= 0)
);

create table public.measurement_templates (
  id uuid primary key default gen_random_uuid(),
  garment_id uuid not null references public.garments(id) on delete restrict,
  field_key text not null,
  label text not null,
  sort_order integer not null,
  is_active boolean not null default true,
  constraint measurement_templates_unique_field unique (garment_id, field_key),
  constraint measurement_templates_sort_order_nonnegative check (sort_order >= 0)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  slip_number text not null,
  booking_date date not null,
  delivery_date date not null,
  status text not null default 'Pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_slip_number_unique unique (slip_number),
  constraint orders_status_check check (
    status in ('Pending', 'In Progress', 'Ready', 'Delivered', 'Cancelled')
  ),
  constraint orders_dates_check check (delivery_date >= booking_date)
);

create table public.measurement_profiles (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  garment_id uuid references public.garments(id) on delete restrict,
  garment_name_snapshot text not null,
  measurement_mode text not null,
  unit text not null,
  version_number integer not null,
  created_at timestamptz not null default now(),
  constraint measurement_profiles_mode_check check (
    measurement_mode in ('Normal', 'Sample')
  ),
  constraint measurement_profiles_unit_check check (
    unit in ('Inches', 'Centimetres')
  ),
  constraint measurement_profiles_version_positive check (version_number > 0),
  constraint measurement_profiles_customer_garment_version_unique
    unique (customer_id, garment_id, version_number)
);

create table public.measurement_values (
  id uuid primary key default gen_random_uuid(),
  measurement_profile_id uuid not null
    references public.measurement_profiles(id) on delete restrict,
  field_key text not null,
  field_label text not null,
  value numeric(12,3),
  created_at timestamptz not null default now(),
  constraint measurement_values_profile_field_unique
    unique (measurement_profile_id, field_key)
);

create table public.order_garments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  garment_id uuid references public.garments(id) on delete restrict,
  custom_garment_name text,
  quantity integer not null,
  unit_price numeric(12,2) not null,
  line_total numeric(12,2) not null,
  measurement_profile_id uuid
    references public.measurement_profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint order_garments_quantity_positive check (quantity > 0),
  constraint order_garments_unit_price_nonnegative check (unit_price >= 0),
  constraint order_garments_line_total_nonnegative check (line_total >= 0),
  constraint order_garments_line_total_matches
    check (line_total = quantity * unit_price)
);

create table public.garment_instructions (
  id uuid primary key default gen_random_uuid(),
  order_garment_id uuid not null
    references public.order_garments(id) on delete cascade,
  button_option text,
  fitting text not null,
  special_instructions text,
  sample_measurement_info jsonb,
  created_at timestamptz not null default now(),
  constraint garment_instructions_fitting_check check (
    fitting in ('Slim Fit', 'Medium Fit', 'Loose Fit')
  ),
  constraint garment_instructions_button_check check (
    button_option is null
    or button_option in ('Normal Button', 'Fancy Button', 'Clip Button')
  ),
  constraint garment_instructions_unique_garment
    unique (order_garment_id)
);

create table public.cutting_tasks (
  id uuid primary key default gen_random_uuid(),
  order_garment_id uuid not null
    references public.order_garments(id) on delete restrict,
  scheduled_date date not null,
  status text not null default 'Pending',
  completed_at timestamptz,
  completed_by_admin_id uuid references public.admin_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cutting_tasks_order_garment_unique unique (order_garment_id),
  constraint cutting_tasks_status_check check (status in ('Pending', 'Completed')),
  constraint cutting_tasks_completion_check check (
    (status = 'Completed' and completed_at is not null)
    or (status = 'Pending' and completed_at is null)
  )
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  amount numeric(12,2) not null,
  payment_date date not null,
  payment_method text not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payments_amount_positive check (amount > 0),
  constraint payments_method_check check (
    payment_method in ('Cash', 'UPI', 'Card', 'Bank Transfer', 'Other')
  )
);

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index customers_mobile_idx on public.customers (mobile);
create index customers_active_idx on public.customers (is_active);
create index orders_customer_idx on public.orders (customer_id);
create index orders_booking_date_idx on public.orders (booking_date);
create index orders_delivery_date_idx on public.orders (delivery_date);
create index order_garments_order_idx on public.order_garments (order_id);
create index measurement_profiles_customer_garment_idx
  on public.measurement_profiles (customer_id, garment_id);
create index cutting_tasks_scheduled_status_idx
  on public.cutting_tasks (scheduled_date, status);
create index payments_order_idx on public.payments (order_id);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

create trigger admin_users_updated_at
before update on public.admin_users
for each row execute function public.set_updated_at();

create trigger customers_updated_at
before update on public.customers
for each row execute function public.set_updated_at();

create trigger customer_notes_updated_at
before update on public.customer_notes
for each row execute function public.set_updated_at();

create trigger garments_updated_at
before update on public.garments
for each row execute function public.set_updated_at();

create trigger orders_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

create trigger order_garments_updated_at
before update on public.order_garments
for each row execute function public.set_updated_at();

create trigger cutting_tasks_updated_at
before update on public.cutting_tasks
for each row execute function public.set_updated_at();

create trigger payments_updated_at
before update on public.payments
for each row execute function public.set_updated_at();

create trigger app_settings_updated_at
before update on public.app_settings
for each row execute function public.set_updated_at();

create or replace function public.recalculate_pending_cutting_tasks()
returns trigger
language plpgsql
security invoker
as $$
begin
  if new.delivery_date is distinct from old.delivery_date then
    update public.cutting_tasks as task
    set scheduled_date = new.delivery_date - 3,
        updated_at = now()
    where task.status = 'Pending'
      and task.order_garment_id in (
        select garment.id
        from public.order_garments garment
        where garment.order_id = new.id
      );
  end if;
  return new;
end;
$$;

create trigger orders_recalculate_cutting
after update of delivery_date on public.orders
for each row execute function public.recalculate_pending_cutting_tasks();

insert into public.garments
  (slug, name, default_stitching_price, illustration_path, is_active, sort_order,
   price_is_placeholder)
values
  ('kurta', 'Kurta', 650.00, '/garments/kurta.svg', true, 1, true),
  ('saya', 'Saya', 600.00, '/garments/saya.svg', true, 2, true),
  ('trouser', 'Trouser', 600.00, '/garments/trouser.svg', true, 3, true),
  ('pant', 'Pant', 600.00, '/garments/pant.svg', true, 4, true),
  ('shirt', 'Shirt', 650.00, '/garments/shirt.svg', true, 5, true),
  ('safari-suit', 'Safari Suit', 1500.00, '/garments/safari-suit.svg', true, 6, true),
  ('pathani-suit', 'Pathani Suit', 1400.00, '/garments/pathani-suit.svg', true, 7, true),
  ('sherwani', 'Sherwani', 2200.00, '/garments/sherwani.svg', true, 8, true),
  ('coat-pant', 'Coat Pant', 2800.00, '/garments/coat-pant.svg', true, 9, true),
  ('2-piece-suit', '2 Piece Suit', 2600.00, '/garments/2-piece-suit.svg', true, 10, true),
  ('3-piece-suit', '3 Piece Suit', 3300.00, '/garments/3-piece-suit.svg', true, 11, true),
  ('perhan', 'Perhan', 900.00, '/garments/perhan.svg', true, 12, true),
  ('nehru-jacket', 'Nehru Jacket', 1200.00, '/garments/nehru-jacket.svg', true, 13, true),
  ('other-garments', 'Other Garments', 500.00, '/garments/other-garments.svg', true, 14, true);

insert into public.app_settings (key, value)
values
  ('shop', '{"shop_name":"M.M Stitching","contact":"","address":"","default_delivery_days":15,"measurement_unit":"Inches"}'::jsonb);

alter table public.admin_users enable row level security;
alter table public.admin_sessions enable row level security;
alter table public.audit_logs enable row level security;
alter table public.customers enable row level security;
alter table public.customer_notes enable row level security;
alter table public.garments enable row level security;
alter table public.measurement_templates enable row level security;
alter table public.orders enable row level security;
alter table public.order_garments enable row level security;
alter table public.garment_instructions enable row level security;
alter table public.measurement_profiles enable row level security;
alter table public.measurement_values enable row level security;
alter table public.cutting_tasks enable row level security;
alter table public.payments enable row level security;
alter table public.app_settings enable row level security;

revoke all on table
  public.admin_users,
  public.admin_sessions,
  public.audit_logs,
  public.customers,
  public.customer_notes,
  public.garments,
  public.measurement_templates,
  public.orders,
  public.order_garments,
  public.garment_instructions,
  public.measurement_profiles,
  public.measurement_values,
  public.cutting_tasks,
  public.payments,
  public.app_settings
from anon, authenticated;
