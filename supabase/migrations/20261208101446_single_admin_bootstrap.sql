drop policy if exists "Owners can add staff memberships" on public.shop_memberships;
drop policy if exists "Owners can update staff memberships" on public.shop_memberships;
drop policy if exists "Owners can remove staff memberships" on public.shop_memberships;

revoke insert, update, delete on public.shop_memberships from authenticated;

alter table public.shop_memberships
  drop constraint if exists shop_memberships_role_check;

alter table public.shop_memberships
  add constraint shop_memberships_role_check check (role = 'owner');

create or replace function public.admin_signup_available()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*) from auth.users) = 0
    and not exists (select 1 from public.shop_memberships)
    and (select count(*) from public.shops) <= 1;
$$;

revoke all on function public.admin_signup_available() from public, anon, authenticated;
grant execute on function public.admin_signup_available() to anon, authenticated;

create or replace function public.bootstrap_initial_admin()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_user_count bigint;
  v_shop_count bigint;
  v_shop_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sign in before bootstrapping the administrator account' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('mm_stitching.initial_shop', 0)
  );

  if exists (select 1 from public.shop_memberships) then
    return null;
  end if;

  select count(*) into v_user_count from auth.users;
  if v_user_count <> 1
      or not exists (select 1 from auth.users u where u.id = v_user_id) then
    return null;
  end if;

  select count(*) into v_shop_count from public.shops;
  if v_shop_count > 1 then
    return null;
  elsif v_shop_count = 1 then
    select s.id into v_shop_id from public.shops s limit 1;
  else
    insert into public.shops (name)
      values ('M.M Stitching')
      returning id into v_shop_id;
  end if;

  insert into public.profiles (id, full_name)
    select u.id, nullif(u.raw_user_meta_data ->> 'full_name', '')
    from auth.users u
    where u.id = v_user_id
    on conflict (id) do nothing;

  insert into public.shop_memberships (shop_id, user_id, role)
    values (v_shop_id, v_user_id, 'owner');

  insert into public.shop_settings (shop_id)
    values (v_shop_id)
    on conflict (shop_id) do nothing;

  return v_shop_id;
end;
$$;

revoke all on function public.bootstrap_initial_admin() from public, anon, authenticated;
grant execute on function public.bootstrap_initial_admin() to authenticated;

create or replace function private.enforce_single_admin_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('mm_stitching.initial_shop', 0)
  );

  if exists (select 1 from auth.users) then
    raise exception 'Only one administrator account can be registered'
      using errcode = '23505';
  end if;

  return new;
end;
$$;

revoke all on function private.enforce_single_admin_auth_user() from public, anon, authenticated;
grant usage on schema private to supabase_auth_admin;
grant execute on function private.enforce_single_admin_auth_user() to supabase_auth_admin;

create trigger mm_stitching_single_admin_auth_user
  before insert on auth.users
  for each row execute function private.enforce_single_admin_auth_user();