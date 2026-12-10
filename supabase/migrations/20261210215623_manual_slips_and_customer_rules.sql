begin;

alter table public.bookings
  add column if not exists manual_slip_number text;

alter table public.bookings
  drop constraint if exists bookings_manual_slip_number_check;

alter table public.bookings
  add constraint bookings_manual_slip_number_check
  check (manual_slip_number is null or length(btrim(manual_slip_number)) between 1 and 40);

create unique index if not exists bookings_shop_manual_slip_unique
  on public.bookings (shop_id, lower(btrim(manual_slip_number)))
  where manual_slip_number is not null;

create or replace function public.create_booking_with_customer(
  p_shop_id uuid,
  p_customer_id uuid,
  p_first_name text,
  p_surname text,
  p_mobile text,
  p_address text,
  p_booking_date date,
  p_delivery_date date,
  p_trial_date date,
  p_is_urgent boolean,
  p_items jsonb,
  p_discount_amount numeric,
  p_advance_amount numeric,
  p_manual_slip_number text,
  p_idempotency_key uuid
)
returns table(booking_id uuid, slip_number bigint, customer_id uuid, bill_book_number bigint)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_customer_id uuid;
  v_booking_id uuid;
  v_slip_number bigint;
  v_bill_book_number bigint;
  v_gross numeric(12,2);
  v_discount numeric(12,2);
  v_net numeric(12,2);
  v_advance numeric(12,2);
  v_manual_slip text;
begin
  if (select auth.uid()) is null or not (select private.is_shop_member(p_shop_id)) then
    raise exception 'Not authorized for this shop' using errcode = '42501';
  end if;
  if p_idempotency_key is null then
    raise exception 'An idempotency key is required' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_shop_id::text || ':' || p_idempotency_key::text, 0)
  );

  select b.id, b.slip_number, b.customer_id, i.bill_book_number
    into v_booking_id, v_slip_number, v_customer_id, v_bill_book_number
  from public.bookings b
  join public.invoices i on i.shop_id = b.shop_id and i.booking_id = b.id
  where b.shop_id = p_shop_id and b.idempotency_key = p_idempotency_key;
  if found then
    return query select v_booking_id, v_slip_number, v_customer_id, v_bill_book_number;
    return;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'At least one booking item is required' using errcode = '22023';
  end if;
  if p_discount_amount is null or p_advance_amount is null then
    raise exception 'Discount and advance amounts are required' using errcode = '22023';
  end if;

  v_manual_slip := nullif(btrim(p_manual_slip_number), '');
  if v_manual_slip is not null and length(v_manual_slip) > 40 then
    raise exception 'Order slip number must be 40 characters or fewer' using errcode = '22023';
  end if;
  if v_manual_slip is not null and exists (
    select 1 from public.bookings b
    where b.shop_id = p_shop_id
      and b.manual_slip_number is not null
      and lower(btrim(b.manual_slip_number)) = lower(v_manual_slip)
  ) then
    raise exception 'This order slip number is already used' using errcode = '23505';
  end if;

  select coalesce(sum((item ->> 'quantity')::integer * round((item ->> 'unit_price')::numeric, 2)), 0)::numeric(12,2)
    into v_gross
  from jsonb_array_elements(p_items) as entry(item);
  v_discount := round(p_discount_amount, 2);
  v_net := v_gross - v_discount;
  v_advance := round(p_advance_amount, 2);
  if v_gross = 'NaN'::numeric or v_discount = 'NaN'::numeric or v_advance = 'NaN'::numeric
      or v_discount < 0 or v_discount > v_gross or v_net < 0
      or v_advance < 0 or v_advance > v_net then
    raise exception 'Invalid booking total, discount or advance amount' using errcode = '22023';
  end if;

  if p_customer_id is null then
    if length(btrim(coalesce(p_first_name, ''))) = 0
        or length(btrim(coalesce(p_surname, ''))) = 0
        or p_mobile is null then
      raise exception 'Customer name and mobile are required' using errcode = '22023';
    end if;
    if exists (
      select 1 from public.customers c
      where c.shop_id = p_shop_id and c.mobile = btrim(p_mobile)
    ) then
      raise exception 'A customer already uses this mobile number; select that customer instead'
        using errcode = '23505';
    end if;
    insert into public.customers (shop_id, first_name, surname, mobile, address)
    values (p_shop_id, btrim(p_first_name), btrim(p_surname), btrim(p_mobile), nullif(btrim(p_address), ''))
    returning id into v_customer_id;
  else
    select c.id into v_customer_id
    from public.customers c
    where c.shop_id = p_shop_id and c.id = p_customer_id;
    if not found then
      raise exception 'Customer does not belong to this shop' using errcode = '23503';
    end if;
  end if;

  select b.booking_id, b.slip_number
    into v_booking_id, v_slip_number
  from public.create_booking(
    p_shop_id,
    v_customer_id,
    p_booking_date,
    p_delivery_date,
    p_is_urgent,
    p_items,
    v_advance,
    p_idempotency_key
  ) as b;

  update public.bookings as b
  set trial_date = p_trial_date,
      total_amount = v_net,
      manual_slip_number = v_manual_slip
  where b.shop_id = p_shop_id and b.id = v_booking_id;

  update public.invoices as i
  set discount_amount = v_discount,
      total_amount = v_net
  where i.shop_id = p_shop_id and i.booking_id = v_booking_id
  returning i.bill_book_number into v_bill_book_number;

  return query select v_booking_id, v_slip_number, v_customer_id, v_bill_book_number;
end;
$function$;

revoke all on function public.create_booking_with_customer(
  uuid, uuid, text, text, text, text, date, date, date, boolean, jsonb, numeric, numeric, text, uuid
) from public, anon;
grant execute on function public.create_booking_with_customer(
  uuid, uuid, text, text, text, text, date, date, date, boolean, jsonb, numeric, numeric, text, uuid
) to authenticated;

create or replace function public.search_orders_page(p_shop_id uuid, p_search text default ''::text, p_status text default 'All'::text, p_delivery_date date default null::date, p_limit integer default 50, p_offset integer default 0)
returns table(order_id uuid, total_records bigint)
language sql stable
set search_path to 'public'
as $function$
  with matched as (
    select b.id, b.booking_date, b.slip_number
    from public.bookings b
    join public.customers c on c.id = b.customer_id and c.shop_id = b.shop_id
    left join public.invoices i on i.booking_id = b.id and i.shop_id = b.shop_id
    where b.shop_id = p_shop_id
      and (lower(coalesce(p_status, 'All')) = 'all' or lower(b.status::text) = lower(p_status))
      and (p_delivery_date is null or b.delivery_date = p_delivery_date)
      and (
        trim(coalesce(p_search, '')) = ''
        or strpos(lower(concat_ws(' ',
          c.first_name, c.surname, c.mobile, c.id::text, c.serial_number::text,
          'MM-' || b.slip_number::text, coalesce(b.manual_slip_number, ''), i.bill_book_number::text
        )), lower(trim(p_search))) > 0
      )
  )
  select m.id, count(*) over()
  from matched m
  order by m.booking_date desc, m.slip_number desc, m.id
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$function$;

create or replace function public.search_customers_page_v2(p_shop_id uuid, p_search text default ''::text, p_field text default 'All'::text, p_limit integer default 50, p_offset integer default 0)
returns table(customer_id uuid, serial_number bigint, first_name text, surname text, mobile text, address text, total_records bigint)
language sql stable
set search_path to 'public'
as $function$
  with search_input as (
    select lower(trim(coalesce(p_search, ''))) as term
  ),
  matched as (
    select c.*
    from public.customers c
    cross join search_input s
    where c.shop_id = p_shop_id
      and (
        s.term = ''
        or case p_field
          when 'First Name' then strpos(lower(c.first_name), s.term) > 0
          when 'Surname' then strpos(lower(c.surname), s.term) > 0
          when 'Mobile' then strpos(c.mobile, s.term) > 0
          when 'Customer ID' then strpos(c.id::text, s.term) > 0
          when 'Serial Number' then strpos(c.serial_number::text, s.term) > 0
          else (
            p_field = 'All'
            and strpos(lower(concat_ws(' ', c.first_name, c.surname, c.mobile, c.id::text, c.serial_number::text)), s.term) > 0
          )
          or exists (
            select 1
            from public.bookings b
            left join public.invoices i on i.booking_id = b.id and i.shop_id = b.shop_id
            where b.shop_id = c.shop_id
              and b.customer_id = c.id
              and (
                strpos(lower('MM-' || b.slip_number::text), s.term) > 0
                or strpos(lower(coalesce(b.manual_slip_number, '')), s.term) > 0
                or strpos(coalesce(i.bill_book_number::text, ''), s.term) > 0
              )
          )
        end
      )
  )
  select m.id, m.serial_number::bigint, m.first_name::text, m.surname::text, m.mobile::text, m.address::text, count(*) over()
  from matched m
  order by m.serial_number desc, m.id
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$function$;

commit;
