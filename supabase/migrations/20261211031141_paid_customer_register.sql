create or replace function public.search_paid_customer_page(
  p_shop_id uuid,
  p_search text default '',
  p_limit integer default 50,
  p_offset integer default 0
)
returns table(
  invoice_id uuid,
  booking_id uuid,
  customer_id uuid,
  slip_number text,
  bill_book_number bigint,
  first_name text,
  surname text,
  mobile text,
  order_status text,
  total_amount numeric,
  paid_amount numeric,
  paid_at timestamptz,
  payment_count bigint,
  total_records bigint
)
language sql stable
set search_path = ''
as $function$
  with matched as (
    select
      i.id as invoice_id,
      b.id as booking_id,
      b.customer_id,
      coalesce(nullif(btrim(b.manual_slip_number), ''), 'MM-' || b.slip_number::text) as slip_number,
      i.bill_book_number,
      c.first_name,
      c.surname,
      c.mobile,
      b.status as order_status,
      i.total_amount,
      i.paid_amount,
      payment_summary.paid_at,
      payment_summary.payment_count
    from public.invoices i
    join public.bookings b on b.shop_id = i.shop_id and b.id = i.booking_id
    join public.customers c on c.shop_id = b.shop_id and c.id = b.customer_id
    cross join lateral (
      select max(p.received_at) as paid_at, count(*) as payment_count
      from public.payments p
      where p.shop_id = i.shop_id and p.invoice_id = i.id
    ) payment_summary
    where i.shop_id = p_shop_id
      and i.paid_amount > 0
      and i.balance_amount <= 0
      and (
        btrim(coalesce(p_search, '')) = ''
        or strpos(lower(concat_ws(' ',
          c.first_name, c.surname, coalesce(c.mobile, ''),
          b.slip_number::text, coalesce(b.manual_slip_number, ''),
          i.bill_book_number::text
        )), lower(btrim(p_search))) > 0
      )
  )
  select
    m.invoice_id,
    m.booking_id,
    m.customer_id,
    m.slip_number,
    m.bill_book_number,
    m.first_name,
    m.surname,
    m.mobile,
    m.order_status,
    m.total_amount,
    m.paid_amount,
    m.paid_at,
    m.payment_count,
    count(*) over()
  from matched m
  order by m.paid_at desc nulls last, m.booking_id
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$function$;

revoke all on function public.search_paid_customer_page(uuid, text, integer, integer)
  from public, anon;
grant execute on function public.search_paid_customer_page(uuid, text, integer, integer)
  to authenticated;
