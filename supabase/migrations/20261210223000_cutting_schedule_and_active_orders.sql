begin;

alter table public.booking_items
  add column if not exists cutting_scheduled boolean not null default true;

grant update (cutting_scheduled) on public.booking_items to authenticated;

create or replace function public.update_cutting_schedule(
  p_shop_id uuid,
  p_booking_id uuid,
  p_scheduled boolean,
  p_cutting_date date
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if (select auth.uid()) is null
      or not (select private.is_shop_member(p_shop_id)) then
    raise exception 'You do not have permission to perform this operation'
      using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.bookings b
    where b.shop_id = p_shop_id and b.id = p_booking_id
  ) then
    raise exception 'Order was not found'
      using errcode = '23503';
  end if;

  update public.bookings
  set cutting_date = p_cutting_date
  where shop_id = p_shop_id and id = p_booking_id;

  update public.booking_items
  set cutting_scheduled = p_scheduled
  where shop_id = p_shop_id and booking_id = p_booking_id;
end;
$function$;

revoke all on function public.update_cutting_schedule(uuid, uuid, boolean, date)
  from public, anon;
grant execute on function public.update_cutting_schedule(uuid, uuid, boolean, date)
  to authenticated;

create or replace function public.search_orders_page(p_shop_id uuid, p_search text default ''::text, p_status text default 'Active'::text, p_delivery_date date default null::date, p_limit integer default 50, p_offset integer default 0)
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
      and (
        lower(coalesce(p_status, 'Active')) = 'all'
        or (lower(coalesce(p_status, 'Active')) = 'active'
            and b.status not in ('Delivered', 'Cancelled'))
        or lower(b.status::text) = lower(p_status)
      )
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

revoke all on function public.search_orders_page(uuid, text, text, date, integer, integer) from public, anon;
grant execute on function public.search_orders_page(uuid, text, text, date, integer, integer) to authenticated;

commit;
