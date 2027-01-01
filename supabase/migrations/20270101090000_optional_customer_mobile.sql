begin;

alter table public.customers
  alter column mobile drop not null;

do $migration$
declare
  function_definition text;
  updated_definition text;
begin
  function_definition := pg_catalog.pg_get_functiondef(
    'public.create_booking_with_customer(uuid,uuid,text,text,text,text,date,date,date,boolean,jsonb,numeric,numeric,text,uuid)'::regprocedure
  );

  updated_definition := pg_catalog.replace(function_definition,
    '        or p_mobile is null then',
    '        then');
  updated_definition := pg_catalog.replace(updated_definition,
    $old$    if exists (
      select 1 from public.customers c
      where c.shop_id = p_shop_id and c.mobile = btrim(p_mobile)
    ) then$old$,
    $new$    if nullif(btrim(p_mobile), '') is not null and exists (
      select 1 from public.customers c
      where c.shop_id = p_shop_id and c.mobile = btrim(p_mobile)
    ) then$new$);
  updated_definition := pg_catalog.replace(updated_definition,
    $old$values (p_shop_id, btrim(p_first_name), btrim(p_surname), btrim(p_mobile), nullif(btrim(p_address), ''))$old$,
    $new$values (p_shop_id, btrim(p_first_name), btrim(p_surname), nullif(btrim(p_mobile), ''), nullif(btrim(p_address), ''))$new$);

  if updated_definition = function_definition then
    raise exception 'Could not update create_booking_with_customer to allow an empty mobile number';
  end if;

  execute updated_definition;
end;
$migration$;

commit;
