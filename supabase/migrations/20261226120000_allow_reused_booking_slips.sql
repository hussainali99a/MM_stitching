begin;

drop index if exists public.bookings_shop_manual_slip_unique;

do $migration$
declare
  function_definition text;
  duplicate_check_start integer;
  duplicate_check_end integer;
  end_marker constant text := '  end if;';
begin
  function_definition := pg_catalog.pg_get_functiondef(
    'public.create_booking_with_customer(uuid,uuid,text,text,text,text,date,date,date,boolean,jsonb,numeric,numeric,text,uuid)'::regprocedure
  );
  duplicate_check_start := pg_catalog.strpos(
    function_definition,
    '  if v_manual_slip is not null and exists ('
  );
  if duplicate_check_start = 0 then
    raise exception 'Could not locate the manual slip duplicate check';
  end if;
  duplicate_check_end := pg_catalog.strpos(
    pg_catalog.substr(function_definition, duplicate_check_start),
    end_marker
  );
  if duplicate_check_end = 0 then
    raise exception 'Could not locate the end of the manual slip duplicate check';
  end if;
  duplicate_check_end := duplicate_check_start + duplicate_check_end + pg_catalog.length(end_marker) - 1;
  function_definition := pg_catalog.substr(function_definition, 1, duplicate_check_start - 1)
    || pg_catalog.substr(function_definition, duplicate_check_end + 1);
  execute function_definition;
end;
$migration$;

commit;
