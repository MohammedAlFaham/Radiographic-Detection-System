-- NeuroForge / Step 3 / Migration 009
-- File: supabase/migrations/009_profile_column_grants_and_role_rpc.sql
-- Keep privileged account flags out of the authenticated Data API row shape.
-- Normal users may read portal-safe profile fields and update only their own
-- editable fields. Admin/suspended flags are returned only for auth.uid().

begin;

revoke select, update on table public.profiles from anon, authenticated;

grant select (
  id,
  full_name,
  username,
  role,
  designation,
  hospital,
  city,
  state,
  phone_visible,
  avatar_path,
  verification_status
) on table public.profiles to authenticated;

grant update (
  full_name,
  designation,
  hospital,
  city,
  state,
  phone_visible,
  avatar_path
) on table public.profiles to authenticated;

create or replace function public.is_suspended()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select p.suspended
      from public.profiles p
     where p.id = auth.uid()
  ), false);
$$;

revoke all on function public.is_suspended() from public, anon;
grant execute on function public.is_suspended() to authenticated;

commit;
