create or replace function public.create_booking(
  p_customer jsonb,
  p_booking jsonb,
  p_admin_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_customer public.customers%rowtype;
  v_order public.orders%rowtype;
  v_garment jsonb;
  v_field jsonb;
  v_garment_id uuid;
  v_profile_id uuid;
  v_requested_profile_id uuid;
  v_order_garment_id uuid;
  v_version integer;
  v_total numeric(12,2) := 0;
  v_advance numeric(12,2) := coalesce((p_booking->>'advance')::numeric, 0);
  v_slip_number text;
  v_max_slip integer;
begin
  if jsonb_typeof(p_booking->'garments') <> 'array'
     or jsonb_array_length(p_booking->'garments') = 0 then
    raise exception 'A booking must contain at least one garment.' using errcode = '22023';
  end if;

  select * into v_customer
  from public.customers
  where mobile = p_customer->>'mobile' and is_active = true
  order by created_at
  limit 1
  for update;

  if found then
    update public.customers
    set first_name = p_customer->>'firstName',
        surname = p_customer->>'surname',
        address = nullif(p_customer->>'address', '')
    where id = v_customer.id
    returning * into v_customer;
  else
    insert into public.customers (first_name, surname, mobile, address)
    values (
      p_customer->>'firstName',
      p_customer->>'surname',
      p_customer->>'mobile',
      nullif(p_customer->>'address', '')
    ) returning * into v_customer;
  end if;

  perform pg_advisory_xact_lock(hashtext('mm-stitching-order-slip'));
  select coalesce(max((regexp_match(slip_number, '([0-9]+)$'))[1]::integer), 1000)
    into v_max_slip
  from public.orders;
  v_slip_number := 'MM-' || (v_max_slip + 1)::text;

  insert into public.orders (customer_id, slip_number, booking_date, delivery_date, status)
  values (
    v_customer.id,
    v_slip_number,
    (p_booking->>'bookingDate')::date,
    (p_booking->>'deliveryDate')::date,
    'Pending'
  ) returning * into v_order;

  for v_garment in select value from jsonb_array_elements(p_booking->'garments')
  loop
    select id into v_garment_id
    from public.garments
    where slug = v_garment->>'slug' and is_active = true;
    if not found then
      raise exception 'The selected garment is unavailable.' using errcode = '23503';
    end if;

    v_profile_id := null;
    if coalesce(v_garment->>'measurementVersionId', '') ~* '^[0-9a-f-]{36}$' then
      v_requested_profile_id := (v_garment->>'measurementVersionId')::uuid;
      select id into v_profile_id
      from public.measurement_profiles
      where id = v_requested_profile_id
        and customer_id = v_customer.id
        and garment_id = v_garment_id;
      if v_profile_id is null then
        raise exception 'The saved measurement version does not belong to this customer and garment.' using errcode = '22023';
      end if;
    else
      select coalesce(max(version_number), 0) + 1 into v_version
      from public.measurement_profiles
      where customer_id = v_customer.id and garment_id = v_garment_id;

      insert into public.measurement_profiles (
        customer_id, garment_id, garment_name_snapshot, measurement_mode, unit, version_number
      ) values (
        v_customer.id,
        v_garment_id,
        coalesce(nullif(v_garment->>'customName', ''), v_garment->>'name'),
        v_garment->>'mode',
        case when v_garment->>'unit' = 'Centimeters' then 'Centimetres' else 'Inches' end,
        v_version
      ) returning id into v_profile_id;

      for v_field in select value from jsonb_array_elements(coalesce(v_garment->'fields', '[]'::jsonb))
      loop
        insert into public.measurement_values (
          measurement_profile_id, field_key, field_label, value
        ) values (
          v_profile_id,
          v_field->>'key',
          v_field->>'label',
          nullif(v_field->>'value', '')::numeric
        );
      end loop;
    end if;

    insert into public.order_garments (
      order_id, garment_id, custom_garment_name, quantity, unit_price, line_total, measurement_profile_id
    ) values (
      v_order.id,
      v_garment_id,
      case when v_garment->>'slug' = 'other-garments' then v_garment->>'name' else null end,
      (v_garment->>'quantity')::integer,
      (v_garment->>'charge')::numeric,
      ((v_garment->>'quantity')::integer * (v_garment->>'charge')::numeric),
      v_profile_id
    ) returning id into v_order_garment_id;

    insert into public.garment_instructions (
      order_garment_id, button_option, fitting, special_instructions,
      sample_measurement_info
    ) values (
      v_order_garment_id,
      nullif(v_garment->>'buttonOption', ''),
      v_garment->>'fitting',
      nullif(v_garment->>'instructions', ''),
      case when v_garment->>'mode' = 'Sample' then coalesce(v_garment->'sampleMeasurementInfo', '{}'::jsonb) else null end
    );

    insert into public.cutting_tasks (order_garment_id, scheduled_date, status)
    values (v_order_garment_id, v_order.delivery_date - 3, 'Pending');

    v_total := v_total + ((v_garment->>'quantity')::integer * (v_garment->>'charge')::numeric);
  end loop;

  if v_advance > 0 then
    insert into public.payments (order_id, amount, payment_date, payment_method, notes)
    values (
      v_order.id,
      v_advance,
      v_order.booking_date,
      coalesce(nullif(p_booking->>'paymentMethod', ''), 'Cash'),
      'Advance payment'
    );
  end if;

  return jsonb_build_object(
    'customerId', v_customer.id,
    'orderId', v_order.id,
    'slipNumber', v_order.slip_number,
    'total', v_total,
    'advance', v_advance,
    'balance', v_total - v_advance
  );
end;
$$;

revoke all on function public.create_booking(jsonb, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.create_booking(jsonb, jsonb, uuid) to service_role;

create or replace function public.save_measurement_version(
  p_customer jsonb,
  p_version jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_customer public.customers%rowtype;
  v_garment_id uuid;
  v_profile_id uuid;
  v_version_number integer;
  v_field jsonb;
begin
  select * into v_customer
  from public.customers
  where mobile = p_customer->>'mobile' and is_active = true
  order by created_at
  limit 1
  for update;

  if found then
    update public.customers
    set first_name = p_customer->>'firstName',
        surname = p_customer->>'surname',
        address = nullif(p_customer->>'address', '')
    where id = v_customer.id
    returning * into v_customer;
  else
    insert into public.customers (first_name, surname, mobile, address)
    values (
      p_customer->>'firstName', p_customer->>'surname',
      p_customer->>'mobile', nullif(p_customer->>'address', '')
    ) returning * into v_customer;
  end if;

  select id into v_garment_id from public.garments
  where slug = p_version->>'slug' and is_active = true;
  if v_garment_id is null then
    raise exception 'The selected garment is unavailable.' using errcode = '23503';
  end if;

  select coalesce(max(version_number), 0) + 1 into v_version_number
  from public.measurement_profiles
  where customer_id = v_customer.id and garment_id = v_garment_id;

  insert into public.measurement_profiles (
    customer_id, garment_id, garment_name_snapshot, measurement_mode, unit, version_number
  ) values (
    v_customer.id,
    v_garment_id,
    coalesce(nullif(p_version->>'customName', ''), p_version->>'name'),
    p_version->>'mode',
    case when p_version->>'unit' = 'Centimeters' then 'Centimetres' else 'Inches' end,
    v_version_number
  ) returning id into v_profile_id;

  for v_field in select value from jsonb_array_elements(coalesce(p_version->'fields', '[]'::jsonb))
  loop
    insert into public.measurement_values (
      measurement_profile_id, field_key, field_label, value
    ) values (
      v_profile_id, v_field->>'key', v_field->>'label', nullif(v_field->>'value', '')::numeric
    );
  end loop;

  return jsonb_build_object('customerId', v_customer.id, 'measurementVersionId', v_profile_id);
end;
$$;

revoke all on function public.save_measurement_version(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_measurement_version(jsonb, jsonb) to service_role;
