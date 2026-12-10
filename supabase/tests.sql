-- NeuroForge database policy checks. These tests do NOT insert sample data.
-- File: supabase/tests.sql
-- Replace the UUID placeholders with real, email-confirmed test accounts:
--   1) a normal/unverified healthcare account (not admin)
--   2) a second account that is NOT a verified doctor (unverified or nurse)
-- Run after all numbered migrations and after the test accounts exist.
-- Each test runs in a transaction and rolls back.

-- First, find IDs for your test accounts (run this query separately and copy IDs):
-- select pp.email, p.id, p.role, p.verification_status, p.is_admin
-- from public.profiles p
-- join public.profile_private pp on pp.id = p.id
-- order by p.created_at;

-- TEST 1: A normal user cannot make themselves an admin.
begin;
select set_config('request.jwt.claim.sub', 'REPLACE_WITH_NORMAL_USER_UUID', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"REPLACE_WITH_NORMAL_USER_UUID","role":"authenticated"}',
  true
);
set local role authenticated;

do $$
declare
  v_blocked boolean := false;
begin
  begin
    update public.profiles
       set is_admin = true
     where id = auth.uid();
  exception
    when insufficient_privilege or raise_exception then
      v_blocked := true;
  end;

  if not v_blocked then
    raise exception 'FAIL: the normal user update was not rejected. Check profile trigger and privileges.';
  end if;
  raise notice 'PASS: a normal user cannot set is_admin.';
end;
$$;
rollback;

-- TEST 2: A non-doctor cannot call get_model_metrics.
begin;
select set_config('request.jwt.claim.sub', 'REPLACE_WITH_NON_DOCTOR_UUID', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"REPLACE_WITH_NON_DOCTOR_UUID","role":"authenticated"}',
  true
);
set local role authenticated;

do $$
declare
  v_blocked boolean := false;
begin
  begin
    perform public.get_model_metrics(null);
  exception
    when insufficient_privilege then
      v_blocked := true;
  end;

  if not v_blocked then
    raise exception 'FAIL: a non-doctor was able to call get_model_metrics.';
  end if;
  raise notice 'PASS: a non-doctor cannot call get_model_metrics.';
end;
$$;
rollback;

-- TEST 3: An anonymous visitor cannot read portal posts.
begin;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claim.role', 'anon', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

do $$
declare
  v_blocked boolean := false;
begin
  begin
    perform count(*) from public.posts;
  exception
    when insufficient_privilege then
      v_blocked := true;
  end;

  if not v_blocked then
    raise exception 'FAIL: anonymous visitor could read portal posts.';
  end if;
  raise notice 'PASS: an anonymous visitor cannot read portal posts.';
end;
$$;
rollback;

-- OPTIONAL MANUAL CHECKS (run as SQL Editor owner/postgres):
-- select count(*) from public.profiles;              -- zero until real users register
-- select count(*) from public.posts;                 -- zero until real users post
-- select count(*) from public.scan_reviews;           -- zero until verified doctors submit reviews
-- select count(*) from public.articles;               -- zero until admins publish articles
-- select public.username_available('neuroforge_demo'); -- true/false only; no account is created
