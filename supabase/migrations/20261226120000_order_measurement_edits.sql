alter table public.booking_items
  add column measurement_override jsonb
  check (measurement_override is null or jsonb_typeof(measurement_override) = 'array');

grant update (measurement_mode, measurement_unit, measurement_override)
  on public.booking_items to authenticated;
