-- NeuroForge / Step 2 / Migration 002
-- File: supabase/migrations/002_auth_and_security_functions.sql
-- Auth profile provisioning, role helpers, user-controlled-field protections,
-- username availability, phone visibility and privacy-input detection.

begin;

-- These helpers are kept in app_private, which should not be added to the
-- Supabase Data API's exposed schemas. Public RPC wrappers are created below.

create or replace function app_private.is_service_role()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.role() = 'service_role', false);
$$;

create or replace function app_private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.is_admin is true
      and p.suspended is false
  );
$$;

-- Permit manual owner-run SQL maintenance (including make_first_admin.sql),
-- but do not treat a SET ROLE authenticated/anon test session as the owner.
create or replace function app_private.is_database_admin_context()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select session_user in ('postgres', 'supabase_admin')
     and coalesce(current_setting('role', true), 'none') in ('none', 'postgres', 'supabase_admin');
$$;

create or replace function app_private.is_portal_user()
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
  );
$$;

create or replace function app_private.is_active_portal_user()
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
      and p.suspended is false
  );
$$;

create or replace function app_private.is_verified_doctor()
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
      and p.verification_status = 'verified_doctor'
      and p.suspended is false
  );
$$;

create or replace function app_private.is_verified_healthcare_professional()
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
      and p.verification_status in ('verified_doctor', 'verified_nurse')
      and p.suspended is false
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.is_admin();
$$;

-- Supabase Auth invokes this trigger after inserting auth.users. Only the
-- approved signup fields are read from raw_user_meta_data. The `role` field
-- means profession (Doctor/Nurse/Radiologist/Other), not admin permission.
-- Verification status, is_admin and suspended are never accepted from metadata.
create or replace function app_private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_phone text := nullif(btrim(metadata ->> 'phone'), '');
  v_username text := nullif(btrim(metadata ->> 'username'), '');
  v_full_name text := nullif(btrim(metadata ->> 'full_name'), '');
  v_hospital text := nullif(btrim(coalesce(metadata ->> 'hospital', metadata ->> 'hospital_or_clinic')), '');
begin
  if coalesce(metadata ->> 'terms_accepted', 'false') <> 'true' then
    raise exception 'Terms and Privacy Policy must be accepted before registration.'
      using errcode = '22023';
  end if;

  insert into public.profiles (
    id, full_name, username, role, designation, hospital, city, state, phone_visible
  ) values (
    new.id,
    v_full_name,
    v_username,
    nullif(btrim(metadata ->> 'role'), ''),
    nullif(btrim(metadata ->> 'designation'), ''),
    v_hospital,
    nullif(btrim(metadata ->> 'city'), ''),
    nullif(btrim(metadata ->> 'state'), ''),
    coalesce(metadata ->> 'phone_visible', 'false') = 'true'
  );

  insert into public.profile_private (id, email, phone, registration_number)
  values (
    new.id,
    lower(btrim(new.email)),
    v_phone,
    nullif(btrim(metadata ->> 'registration_number'), '')
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_neuroforge on auth.users;
create trigger on_auth_user_created_neuroforge
after insert on auth.users
for each row execute function app_private.handle_new_auth_user();

-- Keep the private email copy synchronized when Auth completes an email change.
create or replace function app_private.sync_private_email_from_auth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profile_private
       set email = lower(btrim(new.email)), updated_at = now()
     where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_email_changed_neuroforge on auth.users;
create trigger on_auth_email_changed_neuroforge
after update of email on auth.users
for each row execute function app_private.sync_private_email_from_auth();

-- Users may edit only their own ordinary profile fields. An admin may perform
-- verification, suspension and admin-flag changes. Service-role server code is
-- trusted, but its key must never be sent to a browser.
create or replace function app_private.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if app_private.is_service_role() or app_private.is_admin()
     or app_private.is_database_admin_context() then
    new.updated_at := now();
    return new;
  end if;

  if new.id is distinct from old.id
     or new.username is distinct from old.username
     or new.role is distinct from old.role
     or new.verification_status is distinct from old.verification_status
     or new.is_admin is distinct from old.is_admin
     or new.suspended is distinct from old.suspended
     or new.created_at is distinct from old.created_at then
    raise exception 'Users cannot change their username, role, verification status, admin flag or suspended flag.'
      using errcode = '42501';
  end if;

  if new.avatar_path is distinct from old.avatar_path
     and new.avatar_path is not null
     and split_part(new.avatar_path, '/', 1) <> auth.uid()::text then
    raise exception 'A profile photo must be stored in the current user''s own avatar folder.'
      using errcode = '42501';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_profile_privileged_fields on public.profiles;
create trigger protect_profile_privileged_fields
before update on public.profiles
for each row execute function app_private.protect_profile_privileged_fields();

-- Updated timestamps for private profile and article/report records.
create or replace function app_private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profile_private_set_updated_at on public.profile_private;
create trigger profile_private_set_updated_at
before update on public.profile_private
for each row execute function app_private.set_updated_at();

drop trigger if exists error_reports_set_updated_at on public.error_reports;
create trigger error_reports_set_updated_at
before update on public.error_reports
for each row execute function app_private.set_updated_at();

drop trigger if exists articles_set_updated_at on public.articles;
create trigger articles_set_updated_at
before update on public.articles
for each row execute function app_private.set_updated_at();

-- Returns only a boolean. Invalid username syntax is reported as unavailable.
create or replace function public.username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when candidate is null or candidate !~ '^[A-Za-z0-9_]{4,20}$' then false
    else not exists (
      select 1 from public.profiles p where lower(p.username) = lower(candidate)
    )
  end;
$$;

-- The owner can view their own phone. Admins can view any phone. Other users
-- can view it only when the owner opted in and the caller is a verified doctor
-- or verified nurse. Unauthorized callers receive NULL, not an error or PII.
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
  if user_id is null or auth.uid() is null then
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

-- Conservative server-side check for likely patient-identifying details.
-- It intentionally blocks likely phone/email/long-ID patterns and common
-- patient-name phrases. It is not a substitute for clinical moderation.
create or replace function app_private.contains_likely_patient_data(input_text text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(input_text, '') ~* '([+]91[[:space:]-]?)?[6-9][0-9]{9}'
      or coalesce(input_text, '') ~* '[0-9]{8,}'
      or coalesce(input_text, '') ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}'
      or coalesce(input_text, '') ~* 'patient[[:space:]]+name[[:space:]]+is'
      or coalesce(input_text, '') ~* 'name[[:space:]]+of[[:space:]]+patient'
      or coalesce(input_text, '') ~* 'hospital[[:space:]]+record[[:space:]]+number';
$$;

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
     'title', 'body', 'extra_disease', 'combination_tag', 'note',
     'predicted', 'actual', 'description'
   );

  if app_private.contains_likely_patient_data(v_text) then
    raise exception 'This text appears to contain personal or patient-identifying information. Remove it before submitting.'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

commit;
