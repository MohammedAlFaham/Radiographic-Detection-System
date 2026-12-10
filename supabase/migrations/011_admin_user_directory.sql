-- NeuroForge / Step 9 / Migration 011
-- Admin-only user directory RPC and least-privilege admin update grants.
-- Run after migrations 001-010. No rows are inserted.

begin;

-- Normal authenticated users still cannot select registration_number directly.
-- The SECURITY DEFINER RPC checks the caller's active admin role before returning
-- private fields from profile_private.
create or replace function public.admin_list_users(
  p_search text default null,
  p_filter text default 'all',
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  user_id uuid,
  full_name text,
  username text,
  email text,
  phone text,
  registration_number text,
  role text,
  designation text,
  hospital text,
  city text,
  state text,
  verification_status text,
  suspended boolean,
  is_admin boolean,
  avatar_path text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
  v_filter text := coalesce(nullif(btrim(p_filter), ''), 'all');
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 100));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
begin
  if not app_private.is_admin() then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  if v_filter not in ('all', 'unverified', 'verified_doctor', 'verified_nurse', 'suspended', 'admins') then
    raise exception 'Invalid user filter.' using errcode = '22023';
  end if;

  return query
  select
    p.id,
    p.full_name,
    p.username,
    pp.email,
    pp.phone,
    pp.registration_number,
    p.role,
    p.designation,
    p.hospital,
    p.city,
    p.state,
    p.verification_status,
    p.suspended,
    p.is_admin,
    p.avatar_path,
    p.created_at
  from public.profiles p
  left join public.profile_private pp on pp.id = p.id
  where
    (v_search is null
      or p.full_name ilike '%' || v_search || '%'
      or p.username ilike '%' || v_search || '%'
      or coalesce(pp.email, '') ilike '%' || v_search || '%')
    and case v_filter
      when 'unverified' then p.verification_status = 'unverified'
      when 'verified_doctor' then p.verification_status = 'verified_doctor'
      when 'verified_nurse' then p.verification_status = 'verified_nurse'
      when 'suspended' then p.suspended is true
      when 'admins' then p.is_admin is true
      else true
    end
  order by p.created_at desc
  limit v_limit offset v_offset;
end;
$$;

revoke all on function public.admin_list_users(text, text, integer, integer) from public, anon;
grant execute on function public.admin_list_users(text, text, integer, integer) to authenticated;

-- The normal profile grants from migration 009 intentionally do not include
-- these protected columns. Granting the columns to authenticated is safe only
-- in combination with the admin-only RLS policy and BEFORE UPDATE guard from
-- migrations 002/005; non-admin self-updates are rejected by that trigger.
grant update (verification_status, is_admin, suspended) on public.profiles to authenticated;

comment on function public.admin_list_users(text, text, integer, integer) is
  'Returns private contact and registration fields only to an active admin. Never expose this RPC from a client-side browser call.';

commit;
