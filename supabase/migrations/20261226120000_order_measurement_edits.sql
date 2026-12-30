alter table public.booking_items
  add column if not exists measurement_override jsonb;

do $migration$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint c
    where c.conrelid = 'public.booking_items'::regclass
      and c.conname = 'booking_items_measurement_override_check'
  ) then
    alter table public.booking_items
      add constraint booking_items_measurement_override_check
      check (measurement_override is null or jsonb_typeof(measurement_override) = 'array');
  end if;
end;
$migration$;

grant update (measurement_mode, measurement_unit, measurement_override)
  on public.booking_items to authenticated;
