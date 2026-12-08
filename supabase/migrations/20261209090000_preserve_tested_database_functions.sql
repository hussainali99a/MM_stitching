-- Preserve tested functions only; no business data copied.
BEGIN;

CREATE OR REPLACE FUNCTION public.create_booking(p_shop_id uuid, p_customer_id uuid, p_booking_date date, p_delivery_date date, p_is_urgent boolean, p_items jsonb, p_advance_amount numeric, p_idempotency_key uuid)
 RETURNS TABLE(booking_id uuid, slip_number bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    from public.shops s where s.id = p_shop_id for no key update;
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

    if jsonb_typeof(v_item -> 'customizations') = 'object'
        and v_item -> 'customizations' <> '{}'::jsonb then
      insert into public.garment_customizations (
        shop_id, booking_item_id, customization_type, details
      )
      values (
        p_shop_id, v_item_id, 'Tailoring', v_item -> 'customizations'
      );
    end if;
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
$function$;

CREATE OR REPLACE FUNCTION public.create_booking_with_customer(p_shop_id uuid, p_customer_id uuid, p_first_name text, p_surname text, p_mobile text, p_address text, p_booking_date date, p_delivery_date date, p_trial_date date, p_is_urgent boolean, p_items jsonb, p_discount_amount numeric, p_advance_amount numeric, p_idempotency_key uuid)
 RETURNS TABLE(booking_id uuid, slip_number bigint, customer_id uuid, bill_book_number bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.get_dashboard_preview(p_shop_id uuid, p_today date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
    with order_details as (
        select
            b.id,
            b.slip_number,
            b.booking_date,
            b.delivery_date,
            coalesce(b.cutting_date, b.delivery_date) as cutting_date,
            b.status,
            concat_ws(
                ' ',
                c.first_name,
                c.surname
            ) as customer_name
        from public.bookings b
        join public.customers c
            on c.id = b.customer_id
            and c.shop_id = b.shop_id
        where b.shop_id = p_shop_id
    ),

    today_rows as (
        select *
        from order_details
        where delivery_date = p_today
        and status not in ('Delivered', 'Cancelled')
        order by slip_number desc, id
        limit 50
    ),

    recent_rows as (
        select *
        from order_details
        order by booking_date desc, slip_number desc, id
        limit 5
    ),

    upcoming_rows as (
        select *
        from order_details
        where delivery_date between p_today and p_today + 7
        and status not in ('Delivered', 'Cancelled')
        order by delivery_date, slip_number, id
        limit 4
    ),

    overdue_rows as (
        select
            bi.id as garment_id,
            bi.garment_name,
            b.customer_name,
            b.cutting_date,
            b.slip_number
        from public.booking_items bi
        join order_details b
            on b.id = bi.booking_id
        where bi.shop_id = p_shop_id
        and bi.cutting_status = 'Pending'
        and b.status not in ('Delivered', 'Cancelled')
        and b.cutting_date < p_today
        order by b.cutting_date, bi.id
        limit 4
    )

    select jsonb_build_object(
        'today_deliveries',
        coalesce((
            select jsonb_agg(
                to_jsonb(t) || jsonb_build_object(
                    'garments', coalesce((
                        select jsonb_agg(
                            bi.garment_name order by bi.id
                        )
                        from public.booking_items bi
                        where bi.booking_id = t.id
                        and bi.shop_id = p_shop_id
                    ), '[]'::jsonb)
                )
                order by t.slip_number desc, t.id
            )
            from today_rows t
        ), '[]'::jsonb),

        'recent_bookings',
        coalesce((
            select jsonb_agg(
                to_jsonb(r) || jsonb_build_object(
                    'garments', coalesce((
                        select jsonb_agg(
                            bi.garment_name order by bi.id
                        )
                        from public.booking_items bi
                        where bi.booking_id = r.id
                        and bi.shop_id = p_shop_id
                    ), '[]'::jsonb)
                )
                order by r.booking_date desc,
                         r.slip_number desc, r.id
            )
            from recent_rows r
        ), '[]'::jsonb),

        'upcoming_deliveries',
        coalesce((
            select jsonb_agg(
                to_jsonb(u)
                order by u.delivery_date,
                         u.slip_number, u.id
            )
            from upcoming_rows u
        ), '[]'::jsonb),

        'overdue_cutting',
        coalesce((
            select jsonb_agg(
                to_jsonb(o)
                order by o.cutting_date, o.garment_id
            )
            from overdue_rows o
        ), '[]'::jsonb)
    );
$function$;

CREATE OR REPLACE FUNCTION public.get_dashboard_summary(p_shop_id uuid, p_today date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
    with booking_summary as (
        select
            count(*) filter (
                where status not in ('Delivered', 'Cancelled')
            ) as active_orders,

            count(*) filter (
                where status = 'Pending'
            ) as pending_orders,

            count(*) filter (
                where delivery_date = p_today
                and status not in ('Delivered', 'Cancelled')
            ) as today_deliveries,

            count(*) filter (
                where delivery_date < p_today
                and status not in ('Delivered', 'Cancelled')
            ) as overdue_deliveries,

            count(*) filter (
                where status = 'Ready'
            ) as ready_orders

        from public.bookings
        where shop_id = p_shop_id
    ),

    cutting_summary as (
        select
            count(*) filter (
                where coalesce(
                    b.cutting_date, b.delivery_date
                ) = p_today
            ) as today_cutting,

            count(*) filter (
                where coalesce(
                    b.cutting_date, b.delivery_date
                ) < p_today
            ) as overdue_cutting

        from public.booking_items bi
        join public.bookings b
            on b.id = bi.booking_id
            and b.shop_id = bi.shop_id

        where bi.shop_id = p_shop_id
        and bi.cutting_status = 'Pending'
        and b.status not in ('Delivered', 'Cancelled')
    ),

    financial_summary as (
        select
            coalesce(sum(
                case
                    when b.status <> 'Cancelled'
                    then coalesce(
                        i.balance_amount,
                        b.total_amount
                    )
                    else 0
                end
            ), 0) as outstanding,

            coalesce(sum(i.paid_amount), 0)
                as payments_collected

        from public.bookings b
        left join public.invoices i
            on i.booking_id = b.id
            and i.shop_id = b.shop_id

        where b.shop_id = p_shop_id
    )

    select jsonb_build_object(
        'total_customers', (
            select count(*)
            from public.customers
            where shop_id = p_shop_id
        ),
        'active_orders', b.active_orders,
        'pending_orders', b.pending_orders,
        'today_deliveries', b.today_deliveries,
        'overdue_deliveries', b.overdue_deliveries,
        'ready_orders', b.ready_orders,
        'today_cutting', c.today_cutting,
        'overdue_cutting', c.overdue_cutting,
        'outstanding', f.outstanding,
        'payments_collected', f.payments_collected
    )
    from booking_summary b
    cross join cutting_summary c
    cross join financial_summary f;
$function$;

CREATE OR REPLACE FUNCTION public.search_customers_page(p_shop_id uuid, p_search text DEFAULT ''::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS SETOF customers
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
    select c.*
    from public.customers c
    where c.shop_id = p_shop_id
    and (
        coalesce(trim(p_search), '') = ''
        or concat_ws(
            ' ',
            c.first_name,
            c.surname,
            c.mobile,
            c.id::text,
            c.serial_number::text
        ) ilike '%' || trim(p_search) || '%'
        or exists (
            select 1
            from public.bookings b
            where b.shop_id = c.shop_id
            and b.customer_id = c.id
            and concat(
                'MM-', b.slip_number::text
            ) ilike '%' || trim(p_search) || '%'
        )
    )
    order by c.serial_number desc, c.id
    limit least(greatest(coalesce(p_limit, 50), 1), 100)
    offset greatest(coalesce(p_offset, 0), 0);
$function$;

CREATE OR REPLACE FUNCTION public.search_customers_page_v2(p_shop_id uuid, p_search text DEFAULT ''::text, p_field text DEFAULT 'All'::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS TABLE(customer_id uuid, serial_number bigint, first_name text, surname text, mobile text, address text, total_records bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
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
                when 'First Name' then
                    strpos(lower(c.first_name), s.term) > 0
                when 'Surname' then
                    strpos(lower(c.surname), s.term) > 0
                when 'Mobile' then
                    strpos(c.mobile, s.term) > 0
                when 'Customer ID' then
                    strpos(c.id::text, s.term) > 0
                when 'Serial Number' then
                    strpos(c.serial_number::text, s.term) > 0
                else
                    (
                        p_field = 'All'
                        and strpos(
                            lower(concat_ws(
                                ' ',
                                c.first_name,
                                c.surname,
                                c.mobile,
                                c.id::text,
                                c.serial_number::text
                            )),
                            s.term
                        ) > 0
                    )
                    or exists (
                        select 1
                        from public.bookings b
                        left join public.invoices i
                            on i.booking_id = b.id
                            and i.shop_id = b.shop_id
                        where b.shop_id = c.shop_id
                        and b.customer_id = c.id
                        and (
                            strpos(
                                lower('MM-' || b.slip_number::text),
                                s.term
                            ) > 0
                            or strpos(
                                coalesce(i.bill_book_number::text, ''),
                                s.term
                            ) > 0
                        )
                    )
            end
        )
    )
    select
        m.id,
        m.serial_number::bigint,
        m.first_name::text,
        m.surname::text,
        m.mobile::text,
        m.address::text,
        count(*) over()
    from matched m
    order by m.serial_number desc, m.id
    limit least(greatest(coalesce(p_limit, 50), 1), 100)
    offset greatest(coalesce(p_offset, 0), 0);
$function$;

CREATE OR REPLACE FUNCTION public.search_orders_page(p_shop_id uuid, p_search text DEFAULT ''::text, p_status text DEFAULT 'All'::text, p_delivery_date date DEFAULT NULL::date, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS TABLE(order_id uuid, total_records bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
    with matched as (
        select
            b.id,
            b.booking_date,
            b.slip_number
        from public.bookings b
        join public.customers c
            on c.id = b.customer_id
            and c.shop_id = b.shop_id
        left join public.invoices i
            on i.booking_id = b.id
            and i.shop_id = b.shop_id
        where b.shop_id = p_shop_id

        and (
            lower(coalesce(p_status, 'All')) = 'all'
            or lower(b.status::text) = lower(p_status)
        )

        and (
            p_delivery_date is null
            or b.delivery_date = p_delivery_date
        )

        and (
            trim(coalesce(p_search, '')) = ''
            or strpos(
                lower(concat_ws(
                    ' ',
                    c.first_name,
                    c.surname,
                    c.mobile,
                    c.id::text,
                    c.serial_number::text,
                    'MM-' || b.slip_number::text,
                    i.bill_book_number::text
                )),
                lower(trim(p_search))
            ) > 0
        )
    )
    select
        m.id,
        count(*) over()
    from matched m
    order by
        m.booking_date desc,
        m.slip_number desc,
        m.id
    limit least(
        greatest(coalesce(p_limit, 50), 1),
        100
    )
    offset greatest(coalesce(p_offset, 0), 0);
$function$;

REVOKE EXECUTE ON FUNCTION public.create_booking(uuid, uuid, date, date, boolean, jsonb, numeric, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booking(uuid, uuid, date, date, boolean, jsonb, numeric, uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.create_booking_with_customer(uuid, uuid, text, text, text, text, date, date, date, boolean, jsonb, numeric, numeric, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booking_with_customer(uuid, uuid, text, text, text, text, date, date, date, boolean, jsonb, numeric, numeric, uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_dashboard_preview(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_dashboard_preview(uuid, date) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_dashboard_summary(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_dashboard_summary(uuid, date) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.search_customers_page(uuid, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_customers_page(uuid, text, integer, integer) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.search_customers_page_v2(uuid, text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_customers_page_v2(uuid, text, text, integer, integer) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.search_orders_page(uuid, text, text, date, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_orders_page(uuid, text, text, date, integer, integer) TO authenticated;
COMMIT;
