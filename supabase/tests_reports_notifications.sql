-- NeuroForge / Step 8 / Report and notification database checks.
-- Run in Supabase SQL Editor after migrations 001-010.
-- These checks insert no application records and create no sample content.

do $$
declare
  required_triggers text[][] := array[
    array['error_reports', 'error_reports_assign_reference'],
    array['error_reports', 'error_reports_hourly_rate_limit'],
    array['error_reports', 'error_reports_reject_patient_data'],
    array['comments', 'comments_notify_author'],
    array['post_confirmations', 'confirmations_notify_author'],
    array['error_reports', 'error_reports_notify_status'],
    array['posts', 'posts_notify_important_limitation'],
    array['post_confirmations', 'post_confirmations_sync_count']
  ];
  item text[];
  found_count integer;
  notification_rls boolean;
begin
  if to_regclass('public.error_report_reference_seq') is null then
    raise exception 'FAIL: RDS error-report reference sequence is missing';
  end if;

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
      raise exception 'FAIL: required trigger %.% is missing', item[1], item[2];
    end if;
  end loop;

  select c.relrowsecurity into notification_rls
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'notifications';
  if notification_rls is distinct from true then
    raise exception 'FAIL: Row Level Security is not enabled on notifications';
  end if;

  if not exists (
    select 1 from pg_policies
     where schemaname = 'public' and tablename = 'notifications'
       and policyname = 'notifications_select_owner'
       and cmd = 'SELECT'
  ) then
    raise exception 'FAIL: owner-only notification read policy is missing';
  end if;

  if not exists (
    select 1 from pg_policies
     where schemaname = 'public' and tablename = 'notifications'
       and policyname = 'notifications_update_owner'
       and cmd = 'UPDATE'
  ) then
    raise exception 'FAIL: owner-only notification update policy is missing';
  end if;

  raise notice 'PASS: report reference, rate-limit, privacy, notification and RLS checks passed';
end;
$$;

-- Confirm every notification event type used by the project remains in the
-- notifications table CHECK constraint. This does not add rows.
do $$
declare
  definition text;
begin
  select pg_get_constraintdef(c.oid) into definition
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
   where n.nspname = 'public'
     and t.relname = 'notifications'
     and c.conname = 'notifications_type_check';

  if definition is null then
    raise exception 'FAIL: notifications type constraint was not found';
  end if;
  if definition not like '%comment_on_post%'
     or definition not like '%reply_to_comment%'
     or definition not like '%post_confirmation%'
     or definition not like '%high_risk_blind_spot%'
     or definition not like '%error_report_status%'
     or definition not like '%important_model_limitation%' then
    raise exception 'FAIL: one or more notification event types are missing';
  end if;
  raise notice 'PASS: all required notification event types are present';
end;
$$;
