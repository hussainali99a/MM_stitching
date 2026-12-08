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
  p_idempotency_key uuid
)
returns table(booking_id uuid, slip_number bigint, customer_id uuid, bill_book_number bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid;
  v_booking_id uuid;
  v_slip_number bigint;
  v_bill_book_number bigint;
  v_gross numeric(12,2);
  v_discount numeric(12,2);
  v_net numeric(12,2);
  v_advance numeric(12,2);
  v_delivery_days integer;
  v_effective_delivery_date date;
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
  select ss.default_delivery_days into v_delivery_days
  from public.shop_settings ss
  where ss.shop_id = p_shop_id;
  if not found then
    raise exception 'Shop settings are not configured' using errcode = 'P0002';
  end if;
  v_effective_delivery_date := case
    when coalesce(p_is_urgent, false) then coalesce(p_delivery_date, coalesce(p_booking_date, current_date) + v_delivery_days)
    else coalesce(p_booking_date, current_date) + v_delivery_days
  end;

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
    v_effective_delivery_date,
    p_is_urgent,
    p_items,
    v_advance,
    p_idempotency_key
  ) as b;

  update public.bookings as b
  set trial_date = p_trial_date,
      total_amount = v_net
  where b.shop_id = p_shop_id and b.id = v_booking_id;

  update public.invoices as i
  set discount_amount = v_discount,
      total_amount = v_net
  where i.shop_id = p_shop_id and i.booking_id = v_booking_id
  returning i.bill_book_number into v_bill_book_number;

  return query select v_booking_id, v_slip_number, v_customer_id, v_bill_book_number;
end;
$$;