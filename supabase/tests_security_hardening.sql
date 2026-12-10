-- NeuroForge / Step 11 security hardening checks. Read-only: inserts no sample data.
do $$
declare
  missing text[] := array[]::text[];
  table_name text;
begin
  foreach table_name in array array[
    'profiles','profile_private','posts','comments','post_confirmations','post_upvotes',
    'content_reports','error_reports','scan_reviews','notifications','articles','audit_log'
  ] loop
    if not exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname=table_name and c.relrowsecurity) then
      missing := array_append(missing, table_name || ' (RLS disabled)');
    end if;
  end loop;
  if cardinality(missing) > 0 then raise exception 'RLS check failed: %', array_to_string(missing, ', '); end if;

  if to_regprocedure('app_private.protect_profile_privileged_fields()') is null then raise exception 'Profile privilege trigger function missing'; end if;
  if not exists (select 1 from pg_trigger where tgname='protect_profile_privileged_fields' and not tgisinternal) then raise exception 'Profile protected-column trigger missing'; end if;
  if to_regprocedure('public.get_model_metrics(timestamp with time zone)') is null then raise exception 'Metrics RPC missing'; end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='get_model_metrics' and p.prosecdef) then raise exception 'Metrics RPC must be SECURITY DEFINER'; end if;
  if to_regprocedure('public.get_visible_phone(uuid)') is null then raise exception 'Phone visibility RPC missing'; end if;
  if not exists (select 1 from pg_trigger where tgname='articles_reject_patient_data' and not tgisinternal) then raise exception 'Knowledge Hub patient-data trigger missing'; end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profile_private' and policyname='profile_private_update_owner_admin' and qual like '%is_active_portal_user%' and with_check like '%is_active_portal_user%') then raise exception 'Private profile update policy must block suspended owners'; end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='avatars_read_active_portal_users' and qual like '%is_active_portal_user%') then raise exception 'Avatar reads must require active portal status'; end if;
  if not exists (select 1 from pg_trigger where tgname='posts_hourly_rate_limit' and not tgisinternal) or not exists (select 1 from pg_trigger where tgname='comments_hourly_rate_limit' and not tgisinternal) or not exists (select 1 from pg_trigger where tgname='error_reports_hourly_rate_limit' and not tgisinternal) then raise exception 'One or more hourly rate-limit triggers are missing'; end if;
  if not exists (select 1 from storage.buckets where id='avatars' and public is false and file_size_limit <= 2097152) then raise exception 'Avatars bucket must be private and max 2MB'; end if;
  if exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname in ('avatars_insert_own_folder','avatars_update_own_folder','avatars_delete_own_folder')) then raise exception 'Direct authenticated avatar write policy still exists'; end if;
  raise notice 'Security catalog checks passed. Test account-specific role/RLS behaviour with the Step 11 manual matrix.';
end $$;
