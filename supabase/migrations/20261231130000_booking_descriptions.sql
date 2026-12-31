grant update (notes) on public.bookings to authenticated;
grant update (instructions) on public.booking_items to authenticated;

create or replace function public.update_booking_garments(
  p_shop_id uuid,
  p_booking_id uuid,
  p_items jsonb
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  item jsonb;
  item_id uuid;
  updated_count integer;
  expected_count integer;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'A booking must have at least one garment.';
  end if;

  if not exists (
    select 1 from public.bookings b
    where b.id = p_booking_id and b.shop_id = p_shop_id
  ) then
    raise exception 'Booking was not found.';
  end if;

  select count(*) into expected_count
  from public.booking_items bi
  where bi.shop_id = p_shop_id and bi.booking_id = p_booking_id;

  if jsonb_array_length(p_items) <> expected_count then
    raise exception 'The garment list changed. Refresh the booking and try again.';
  end if;

  if (select count(distinct value->>'id') from jsonb_array_elements(p_items)) <> expected_count then
    raise exception 'The garment list contains duplicate items.';
  end if;

  for item in select value from jsonb_array_elements(p_items)
  loop
    item_id := (item->>'id')::uuid;
    if length(btrim(coalesce(item->>'garment_type_id', ''))) not between 1 and 80
      or length(btrim(coalesce(item->>'garment_name', ''))) not between 1 and 120
      or coalesce((item->>'quantity')::integer, 0) < 1 then
      raise exception 'Each garment needs a name and a quantity of at least one.';
    end if;

    update public.booking_items bi
    set garment_type_id = btrim(item->>'garment_type_id'),
        garment_name = btrim(item->>'garment_name'),
        quantity = (item->>'quantity')::integer,
        instructions = coalesce(item->>'instructions', '')
    where bi.id = item_id and bi.shop_id = p_shop_id and bi.booking_id = p_booking_id;
    get diagnostics updated_count = row_count;
    if updated_count <> 1 then
      raise exception 'A garment no longer belongs to this booking. Refresh and try again.';
    end if;
  end loop;
end;
$$;

revoke all on function public.update_booking_garments(uuid, uuid, jsonb) from public;
grant execute on function public.update_booking_garments(uuid, uuid, jsonb) to authenticated;
