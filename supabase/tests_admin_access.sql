-- NeuroForge / Step 9 / Admin authorization verification.
-- This script inserts no sample records.
-- Replace the UUID with an existing, email-confirmed NORMAL DOCTOR account
-- whose profiles.is_admin=false and profiles.suspended=false.
-- Run in the Supabase SQL Editor after migration 011.

-- TEST 1: Admin private-directory RPC rejects an ordinary doctor.
begin;
select set_config('request.jwt.claim.sub', 'REPLACE_WITH_NORMAL_DOCTOR_UUID', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claims', '{"sub":"REPLACE_WITH_NORMAL_DOCTOR_UUID","role":"authenticated"}', true);
set local role authenticated;

do $$
declare
  v_blocked boolean := false;
begin
  begin
    perform * from public.admin_list_users(null, 'all', 10, 0);
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL: normal doctor could call admin_list_users.';
  end if;
  raise notice 'PASS: normal doctor receives Access denied from admin_list_users.';
end;
$$;
rollback;

-- TEST 2: Registration numbers are not selectable from the browser Data API.
do $$
begin
  if has_column_privilege('authenticated', 'public.profile_private', 'registration_number', 'SELECT') then
    raise exception 'FAIL: authenticated has direct SELECT permission on registration_number.';
  end if;
  raise notice 'PASS: registration_number is available only through the admin-checked RPC.';
end;
$$;

-- TEST 3: Admin mutations are covered by database audit triggers.
do $$
declare
  required_triggers text[][] := array[
    array['profiles', 'profiles_audit_admin_mutation'],
    array['profile_private', 'profile_private_audit_admin_mutation'],
    array['posts', 'posts_audit_admin_mutation'],
    array['comments', 'comments_audit_admin_mutation'],
    array['content_reports', 'content_reports_audit_admin_mutation'],
    array['error_reports', 'error_reports_audit_admin_mutation'],
    array['scan_reviews', 'scan_reviews_audit_admin_mutation'],
    array['articles', 'articles_audit_admin_mutation']
  ];
  item text[];
  found_count integer;
begin
  foreach item slice 1 in array required_triggers loop
    select count(*) into found_count
      from pg_trigger t
      join pg_class c on c.oid = t.tgrelid
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relname = item[1]
       and t.tgname = item[2]
       and not t.tgisinternal;
    if found_count <> 1 then
      raise exception 'FAIL: expected audit trigger %.% is missing.', item[1], item[2];
    end if;
  end loop;
  raise notice 'PASS: database audit triggers are installed for admin-managed tables.';
end;
$$;

-- TEST 4: The admin user directory function is only executable by authenticated callers;
-- its internal active-admin check remains the authorization boundary.
do $$
begin
  if not has_function_privilege('authenticated', 'public.admin_list_users(text,text,integer,integer)', 'EXECUTE') then
    raise exception 'FAIL: authenticated users cannot reach the RPC (the function performs its own admin check).';
  end if;
  if has_function_privilege('anon', 'public.admin_list_users(text,text,integer,integer)', 'EXECUTE') then
    raise exception 'FAIL: anonymous users can execute the admin user directory RPC.';
  end if;
  raise notice 'PASS: anonymous access is revoked; authenticated execution is protected inside the RPC.';
end;
$$;
