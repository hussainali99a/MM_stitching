create or replace function public.update_order_bill_charges(
  p_shop_id uuid,
  p_booking_id uuid,
  p_items jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_invoice_id uuid;
  v_discount numeric(12,2);
  v_paid numeric(12,2);
  v_subtotal numeric(14,2);
  v_total numeric(14,2);
  v_item_count integer;
  v_update_count integer;
begin
  if not private.is_shop_member(p_shop_id) then
    raise exception 'Shop membership required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Bill charges must be an array' using errcode = '22023';
  end if;

  select i.id, i.discount_amount, i.paid_amount
    into v_invoice_id, v_discount, v_paid
  from public.invoices i
  where i.shop_id = p_shop_id and i.booking_id = p_booking_id
  for update;
  if v_invoice_id is null then
    raise exception 'Order bill not found' using errcode = 'P0002';
  end if;

  select count(*) into v_item_count
  from public.booking_items bi
  where bi.shop_id = p_shop_id and bi.booking_id = p_booking_id;
  if jsonb_array_length(p_items) <> v_item_count then
    raise exception 'Bill must include every garment in the order' using errcode = '22023';
  end if;

  with requested as (
    select (entry->>'booking_item_id')::uuid as booking_item_id,
           (entry->>'unit_price')::numeric as unit_price,
           entry->'charge_details' as charge_details
    from jsonb_array_elements(p_items) entry
  ), updated as (
    update public.booking_items bi
    set unit_price = requested.unit_price
    from requested
    where bi.shop_id = p_shop_id
      and bi.booking_id = p_booking_id
      and bi.id = requested.booking_item_id
      and requested.unit_price >= 0
      and requested.unit_price <> 'NaN'::numeric
      and jsonb_typeof(requested.charge_details) = 'object'
    returning bi.id
  )
  select count(*) into v_update_count from updated;
  if v_update_count <> v_item_count then
    raise exception 'Invalid or incomplete garment charges' using errcode = '22023';
  end if;

  update public.garment_customizations gc
  set details = gc.details || requested.charge_details
  from (
    select (entry->>'booking_item_id')::uuid as booking_item_id,
           entry->'charge_details' as charge_details
    from jsonb_array_elements(p_items) entry
  ) requested
  join public.booking_items bi
    on bi.shop_id = p_shop_id and bi.id = requested.booking_item_id
  where gc.shop_id = p_shop_id and gc.booking_item_id = bi.id;

insert into public.garment_customizations (
    shop_id, booking_item_id, customization_type, details
  )
  select p_shop_id,
         (entry->>'booking_item_id')::uuid,
         'Bill charges',
         entry->'charge_details'
  from jsonb_array_elements(p_items) entry
  where (
    coalesce((entry->'charge_details'->>'makkhiCharge')::numeric, 0) > 0
    or coalesce((entry->'charge_details'->>'embroideryCharge')::numeric, 0) > 0
    or coalesce((entry->'charge_details'->>'cuffCharge')::numeric, 0) > 0
    or coalesce((entry->'charge_details'->>'additionalCharge')::numeric, 0) > 0
  ) and not exists (
    select 1
    from public.garment_customizations gc
    where gc.shop_id = p_shop_id
      and gc.booking_item_id = (entry->>'booking_item_id')::uuid
  );

  update public.invoice_items ii
  set unit_price = bi.unit_price
  from public.booking_items bi
  where ii.shop_id = p_shop_id
    and ii.invoice_id = v_invoice_id
    and ii.booking_item_id = bi.id
    and bi.booking_id = p_booking_id;

  select coalesce(sum(bi.quantity * bi.unit_price), 0)
    into v_subtotal
  from public.booking_items bi
  where bi.shop_id = p_shop_id and bi.booking_id = p_booking_id;
  v_total := greatest(v_subtotal - coalesce(v_discount, 0), 0);
  if v_total < coalesce(v_paid, 0) then
    raise exception 'Order total cannot be less than the amount already paid' using errcode = '23514';
  end if;

  update public.invoices
  set total_amount = v_total
  where shop_id = p_shop_id and id = v_invoice_id;
  update public.bookings
  set total_amount = v_total
  where shop_id = p_shop_id and id = p_booking_id;
end;
$function$;

revoke all on function public.update_order_bill_charges(uuid, uuid, jsonb) from public, anon;
grant execute on function public.update_order_bill_charges(uuid, uuid, jsonb) to authenticated;
