-- NeuroForge / Step 11 / Migration 012
-- Harden authenticated role helpers and apply the patient-data filter to Knowledge Hub articles.
-- Run once after migrations 001-011. No data is inserted.

begin;

-- Admin status is valid only for a confirmed, active Auth identity. This is
-- checked inside RLS/SECURITY DEFINER functions, not merely in the UI.
create or replace function app_private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1
      from auth.users u
      join public.profiles p on p.id = u.id
     where u.id = auth.uid()
       and u.email_confirmed_at is not null
       and p.is_admin is true
       and p.suspended is false
  );
$$;

-- A portal session must be confirmed and active. This closes direct Data API
-- read access for a suspended user's still-valid JWT, as well as page access.
create or replace function app_private.is_portal_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.is_active_portal_user();
$$;

-- Suspended or unconfirmed users cannot retrieve even their own phone through
-- the convenience RPC. Active owners and admins retain the documented access.
-- A suspended user must not keep changing private profile fields by calling
-- the Data API directly with an old authenticated session. Owners retain their
-- phone update permission while active; administrators retain their workflow.
drop policy if exists profile_private_update_owner_admin on public.profile_private;
create policy profile_private_update_owner_admin
on public.profile_private for update to authenticated
using ((id = auth.uid() and app_private.is_active_portal_user()) or app_private.is_admin())
with check ((id = auth.uid() and app_private.is_active_portal_user()) or app_private.is_admin());

create or replace function public.get_visible_phone(user_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_phone text;
  v_phone_visible boolean;
begin
  if user_id is null or auth.uid() is null or not app_private.is_active_portal_user() then
    return null;
  end if;

  if user_id = auth.uid() or app_private.is_admin() then
    select pp.phone into v_phone
      from public.profile_private pp
     where pp.id = user_id;
    return v_phone;
  end if;

  if not app_private.is_verified_healthcare_professional() then
    return null;
  end if;

  select p.phone_visible into v_phone_visible
    from public.profiles p
   where p.id = user_id;
  if v_phone_visible is not true then
    return null;
  end if;

  select pp.phone into v_phone
    from public.profile_private pp
   where pp.id = user_id;
  return v_phone;
end;
$$;

-- Extend the server-side PII screening to admin-authored Knowledge Hub content.
-- React already escapes text; this database check prevents likely patient PII
-- from being stored in articles and later rendered to portal users.
create or replace function app_private.reject_likely_patient_data()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_text text;
begin
  select string_agg(value, ' ')
    into v_text
    from jsonb_each_text(to_jsonb(new)) as fields(key, value)
   where key in (
     'title', 'slug', 'summary', 'body', 'category',
     'extra_disease', 'combination_tag', 'note', 'predicted', 'actual', 'description'
   );

  if app_private.contains_likely_patient_data(v_text) then
    raise exception 'This text appears to contain personal or patient-identifying information. Remove it before submitting.'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists articles_reject_patient_data on public.articles;
create trigger articles_reject_patient_data
before insert or update on public.articles
for each row execute function app_private.reject_likely_patient_data();

commit;
