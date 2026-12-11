begin;

alter table public.customers
  drop constraint if exists customers_mobile_check;

alter table public.customers
  alter column mobile drop not null;

alter table public.customers
  add constraint customers_mobile_check
  check (mobile is null or mobile ~ '^[0-9+() -]{7,20}$');

create or replace function public.save_old_register_record(
  p_shop_id uuid,
  p_record_id uuid,
  p_customer_id uuid,
  p_old_slip_number text,
  p_first_name text,
  p_surname text,
  p_mobile text,
  p_address text,
  p_garment_type_id text,
  p_garment_type text,
  p_garment_description text,
  p_measurement_mode text,
  p_measurement_unit text,
  p_measurement_fields jsonb,
  p_historical_notes text
)
returns table(record_id uuid, customer_id uuid)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_record_id uuid;
  v_customer_id uuid;
  v_old_slip text;
  v_first_name text;
  v_surname text;
  v_mobile text;
  v_address text;
begin
  if (select auth.uid()) is null or not (select private.is_shop_member(p_shop_id)) then
    raise exception 'Not authorized for this shop' using errcode = '42501';
  end if;

  v_old_slip := btrim(p_old_slip_number);
  v_first_name := btrim(p_first_name);
  v_surname := btrim(p_surname);
  v_mobile := nullif(regexp_replace(coalesce(p_mobile, ''), '[^0-9]', '', 'g'), '');
  v_address := nullif(btrim(p_address), '');

  if length(v_old_slip) < 1 or length(v_old_slip) > 40 then
    raise exception 'Original old slip number must contain 1 to 40 characters' using errcode = '22023';
  end if;
  if length(v_first_name) < 1 or length(v_first_name) > 100
      or length(v_surname) < 1 or length(v_surname) > 100 then
    raise exception 'First name and surname are required' using errcode = '22023';
  end if;
  if v_mobile is not null and v_mobile !~ '^[0-9+() -]{7,20}$' then
    raise exception 'Enter a valid mobile number' using errcode = '22023';
  end if;
  if p_measurement_fields is not null
      and jsonb_typeof(p_measurement_fields) <> 'array' then
    raise exception 'Measurement fields must be a JSON array' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.old_register_records r
    where r.shop_id = p_shop_id
      and lower(btrim(r.old_slip_number)) = lower(v_old_slip)
      and (p_record_id is null or r.id <> p_record_id)
  ) then
    raise exception 'That old slip number already exists in this shop.'
      using errcode = '23505';
  end if;

  if p_customer_id is not null then
    select c.id
      into v_customer_id
    from public.customers c
    where c.shop_id = p_shop_id and c.id = p_customer_id;
    if not found then
      raise exception 'Customer does not belong to this shop' using errcode = '23503';
    end if;
  elsif v_mobile is not null then
    if (
      select count(*)
      from public.customers c
      where c.shop_id = p_shop_id
        and regexp_replace(coalesce(c.mobile, ''), '[^0-9]', '', 'g') = v_mobile
        and lower(c.first_name) = lower(v_first_name)
        and lower(c.surname) = lower(v_surname)
    ) = 1 then
      select c.id
        into v_customer_id
      from public.customers c
      where c.shop_id = p_shop_id
        and regexp_replace(coalesce(c.mobile, ''), '[^0-9]', '', 'g') = v_mobile
        and lower(c.first_name) = lower(v_first_name)
        and lower(c.surname) = lower(v_surname);
    end if;
  end if;

  if v_customer_id is null then
    if v_mobile is null or not exists (
      select 1
      from public.customers c
      where c.shop_id = p_shop_id
        and regexp_replace(coalesce(c.mobile, ''), '[^0-9]', '', 'g') = v_mobile
    ) then
      insert into public.customers (
        shop_id, first_name, surname, mobile, address
      )
      values (
        p_shop_id, v_first_name, v_surname, v_mobile, v_address
      )
      returning id into v_customer_id;
    else
      insert into public.customers (
        shop_id, first_name, surname, mobile, address
      )
      values (
        p_shop_id, v_first_name, v_surname, null, v_address
      )
      returning id into v_customer_id;
    end if;
  end if;

  if p_record_id is null then
    insert into public.old_register_records (
      shop_id, customer_id, old_slip_number, first_name, surname, mobile, address,
      garment_type_id, garment_type, garment_description,
      measurement_mode, measurement_unit, measurement_fields, historical_notes
    )
    values (
      p_shop_id, v_customer_id, v_old_slip, v_first_name, v_surname, v_mobile, v_address,
      p_garment_type_id, nullif(btrim(p_garment_type), ''),
      nullif(btrim(p_garment_description), ''),
      p_measurement_mode, p_measurement_unit,
      coalesce(p_measurement_fields, '[]'::jsonb),
      nullif(btrim(p_historical_notes), '')
    )
    returning id into v_record_id;
  else
    update public.old_register_records r
    set
      customer_id = v_customer_id,
      old_slip_number = v_old_slip,
      first_name = v_first_name,
      surname = v_surname,
      mobile = v_mobile,
      address = v_address,
      garment_type_id = p_garment_type_id,
      garment_type = nullif(btrim(p_garment_type), ''),
      garment_description = nullif(btrim(p_garment_description), ''),
      measurement_mode = p_measurement_mode,
      measurement_unit = p_measurement_unit,
      measurement_fields = coalesce(p_measurement_fields, '[]'::jsonb),
      historical_notes = nullif(btrim(p_historical_notes), '')
    where r.shop_id = p_shop_id and r.id = p_record_id
    returning r.id into v_record_id;
    if v_record_id is null then
      raise exception 'Old record does not belong to this shop' using errcode = '23503';
    end if;
  end if;

  return query select v_record_id, v_customer_id;
end;
$function$;

revoke all on function public.save_old_register_record(
  uuid, uuid, uuid, text, text, text, text, text, text, text, text, text, text, jsonb, text
) from public, anon;
grant execute on function public.save_old_register_record(
  uuid, uuid, uuid, text, text, text, text, text, text, text, text, text, text, jsonb, text
) to authenticated;

create or replace function public.search_customers_page_v2(
  p_shop_id uuid,
  p_search text default '',
  p_field text default 'All',
  p_limit integer default 50,
  p_offset integer default 0
)
returns table(
  customer_id uuid,
  serial_number bigint,
  first_name text,
  surname text,
  mobile text,
  address text,
  total_records bigint
)
language sql stable
set search_path = 'public'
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
        or (
          p_field = 'First Name'
          and strpos(lower(c.first_name), s.term) > 0
        )
        or (
          p_field = 'First Name'
          and exists (
            select 1
            from public.old_register_records r
            where r.shop_id = c.shop_id
              and r.customer_id = c.id
              and strpos(lower(r.first_name), s.term) > 0
          )
        )
        or (
          p_field = 'Surname'
          and strpos(lower(c.surname), s.term) > 0
        )
        or (
          p_field = 'Surname'
          and exists (
            select 1
            from public.old_register_records r
            where r.shop_id = c.shop_id
              and r.customer_id = c.id
              and strpos(lower(r.surname), s.term) > 0
          )
        )
        or (
          p_field = 'Mobile'
          and c.mobile is not null
          and strpos(c.mobile, s.term) > 0
        )
        or (
          p_field = 'Mobile'
          and exists (
            select 1
            from public.old_register_records r
            where r.shop_id = c.shop_id
              and r.customer_id = c.id
              and r.mobile is not null
              and strpos(r.mobile, s.term) > 0
          )
        )
        or (
          p_field = 'Customer ID'
          and strpos(c.id::text, s.term) > 0
        )
        or (
          p_field = 'Serial Number'
          and strpos(c.serial_number::text, s.term) > 0
        )
        or (
          p_field in ('All', 'Slip / Bill Number')
          and (
            strpos(lower(concat_ws(' ',
              c.first_name,
              c.surname,
              coalesce(c.mobile, ''),
              c.id::text,
              c.serial_number::text
            )), s.term) > 0
            or exists (
              select 1
              from public.old_register_records r
              where r.shop_id = c.shop_id
                and r.customer_id = c.id
                and (
                  strpos(lower(r.old_slip_number), s.term) > 0
                  or strpos(lower(r.first_name), s.term) > 0
                  or strpos(lower(r.surname), s.term) > 0
                  or strpos(lower(coalesce(r.mobile, '')), s.term) > 0
                )
            )
            or exists (
              select 1
              from public.bookings b
              left join public.invoices i
                on i.booking_id = b.id and i.shop_id = b.shop_id
              where b.shop_id = c.shop_id
                and b.customer_id = c.id
                and (
                  strpos(lower('MM-' || b.slip_number::text), s.term) > 0
                  or strpos(lower(coalesce(b.manual_slip_number, '')), s.term) > 0
                  or strpos(coalesce(i.bill_book_number::text, ''), s.term) > 0
                )
            )
          )
        )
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

revoke all on function public.search_customers_page_v2(
  uuid, text, text, integer, integer
) from public, anon;
grant execute on function public.search_customers_page_v2(
  uuid, text, text, integer, integer
) to authenticated;

-- Backfill existing historical records into the existing customer identity table.
-- Identity is reused only when mobile, first name and surname agree uniquely.
do $$
declare
  r record;
  v_customer_id uuid;
  v_match_count integer;
begin
  for r in
    select *
    from public.old_register_records
    where customer_id is null
    order by created_at, id
  loop
    v_customer_id := null;

    if r.mobile is not null then
      select count(*)
        into v_match_count
      from public.customers c
      where c.shop_id = r.shop_id
        and regexp_replace(coalesce(c.mobile, ''), '[^0-9]', '', 'g') =
            regexp_replace(coalesce(r.mobile, ''), '[^0-9]', '', 'g')
        and lower(c.first_name) = lower(r.first_name)
        and lower(c.surname) = lower(r.surname);

      if v_match_count = 1 then
        select c.id
          into v_customer_id
        from public.customers c
        where c.shop_id = r.shop_id
          and regexp_replace(coalesce(c.mobile, ''), '[^0-9]', '', 'g') =
              regexp_replace(coalesce(r.mobile, ''), '[^0-9]', '', 'g')
          and lower(c.first_name) = lower(r.first_name)
          and lower(c.surname) = lower(r.surname);
      end if;
    end if;

    if v_customer_id is null then
      if r.mobile is null or not exists (
        select 1
        from public.customers c
        where c.shop_id = r.shop_id
          and regexp_replace(coalesce(c.mobile, ''), '[^0-9]', '', 'g') =
              regexp_replace(coalesce(r.mobile, ''), '[^0-9]', '', 'g')
      ) then
        insert into public.customers (
          shop_id, first_name, surname, mobile, address
        )
        values (
          r.shop_id,
          btrim(r.first_name),
          btrim(r.surname),
          nullif(regexp_replace(coalesce(r.mobile, ''), '[^0-9]', '', 'g'), ''),
          nullif(btrim(r.address), '')
        )
        returning id into v_customer_id;
      else
        insert into public.customers (
          shop_id, first_name, surname, mobile, address
        )
        values (
          r.shop_id,
          btrim(r.first_name),
          btrim(r.surname),
          null,
          nullif(btrim(r.address), '')
        )
        returning id into v_customer_id;
      end if;
    end if;

    update public.old_register_records
    set customer_id = v_customer_id
    where id = r.id and shop_id = r.shop_id;
  end loop;
end;
$$;

commit;
