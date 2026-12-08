create table private.admin_invitations (
  email text primary key check (email = lower(btrim(email))),
  shop_id uuid not null references public.shops (id) on delete restrict,
  invited_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_by uuid unique references auth.users (id) on delete restrict,
  accepted_at timestamptz,
  check ((accepted_by is null) = (accepted_at is null))
);

alter table private.admin_invitations enable row level security;
revoke all on table private.admin_invitations from public, anon, authenticated, service_role;

create index admin_invitations_pending_expiry_idx
  on private.admin_invitations (expires_at)
  where accepted_at is null;

create or replace function public.create_admin_invitation(p_email text, p_invited_by uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(p_email));
  v_shop_id uuid;
  v_reserved_email text;
begin
  if v_email is null
      or length(v_email) > 254
      or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid email address' using errcode = '22023';
  end if;

  if p_invited_by is null then
    raise exception 'An authenticated administrator is required' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('mm_stitching.initial_shop', 0)
  );

  select m.shop_id into v_shop_id
  from public.shop_memberships m
  where m.user_id = p_invited_by
    and m.role = 'owner'
    and m.is_active
  order by m.created_at
  limit 1;

  if not found then
    raise exception 'Only an active administrator can invite accounts' using errcode = '42501';
  end if;

  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    raise exception 'An account already exists for this email address' using errcode = '23505';
  end if;

  insert into private.admin_invitations (email, shop_id, invited_by)
  values (v_email, v_shop_id, p_invited_by)
  on conflict (email) do update
    set shop_id = excluded.shop_id,
        invited_by = excluded.invited_by,
        created_at = now(),
        expires_at = now() + interval '7 days'
    where private.admin_invitations.accepted_at is null
      and private.admin_invitations.expires_at <= now()
  returning email into v_reserved_email;

  if not found then
    raise exception 'An invitation is already pending for this email address' using errcode = '23505';
  end if;
end;
$$;

revoke all on function public.create_admin_invitation(text, uuid) from public, anon, authenticated;
grant execute on function public.create_admin_invitation(text, uuid) to service_role;

create or replace function public.cancel_admin_invitation(p_email text, p_invited_by uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.admin_invitations i
  where i.email = lower(btrim(p_email))
    and i.invited_by = p_invited_by
    and i.accepted_at is null
    and not exists (
      select 1 from auth.users u where lower(u.email) = i.email
    );
end;
$$;

revoke all on function public.cancel_admin_invitation(text, uuid) from public, anon, authenticated;
grant execute on function public.cancel_admin_invitation(text, uuid) to service_role;

create or replace function public.accept_admin_invitation()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_email text;
  v_email_confirmed_at timestamptz;
  v_shop_id uuid;
  v_existing_shop_id uuid;
begin
  if v_user_id is null then
    raise exception 'Sign in with the invited email address' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('mm_stitching.initial_shop', 0)
  );

  select lower(btrim(u.email)), u.email_confirmed_at
    into v_email, v_email_confirmed_at
  from auth.users u
  where u.id = v_user_id;

  if not found or v_email_confirmed_at is null then
    raise exception 'Confirm the invited email address before continuing' using errcode = '42501';
  end if;

  select m.shop_id into v_existing_shop_id
  from public.shop_memberships m
  where m.user_id = v_user_id
    and m.role = 'owner'
    and m.is_active
  order by m.created_at
  limit 1;

  if found then
    if exists (
      select 1 from private.admin_invitations i
      where i.email = v_email
        and i.accepted_by = v_user_id
        and i.accepted_at is not null
    ) then
      return v_existing_shop_id;
    end if;
    return null;
  end if;

  select i.shop_id into v_shop_id
  from private.admin_invitations i
  where i.email = v_email
    and i.accepted_at is null
    and i.expires_at > now()
  for update;

  if not found or not exists (
    select 1 from public.shop_memberships m
    where m.shop_id = v_shop_id
      and m.role = 'owner'
      and m.is_active
  ) then
    return null;
  end if;

  insert into public.profiles (id, full_name)
    select u.id, nullif(u.raw_user_meta_data ->> 'full_name', '')
    from auth.users u
    where u.id = v_user_id
    on conflict (id) do nothing;

  insert into public.shop_memberships (shop_id, user_id, role, is_active)
  values (v_shop_id, v_user_id, 'owner', true)
  on conflict (shop_id, user_id) do update
    set role = 'owner',
        is_active = true,
        updated_at = now();

  update private.admin_invitations
  set accepted_by = v_user_id,
      accepted_at = now()
  where email = v_email
    and accepted_at is null;

  return v_shop_id;
end;
$$;

revoke all on function public.accept_admin_invitation() from public, anon, authenticated;
grant execute on function public.accept_admin_invitation() to authenticated;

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

  if exists (select 1 from auth.users)
      and not exists (
        select 1 from private.admin_invitations i
        where i.email = lower(btrim(new.email))
          and i.accepted_at is null
          and i.expires_at > now()
      ) then
    raise exception 'Only an administrator-invited account can be created'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function private.enforce_single_admin_auth_user() from public, anon, authenticated;
grant usage on schema private to supabase_auth_admin;
grant execute on function private.enforce_single_admin_auth_user() to supabase_auth_admin;