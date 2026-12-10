-- NeuroForge: manually promote your own already-registered account to the first admin.
-- File: supabase/make_first_admin.sql
-- IMPORTANT: Replace the placeholder email below with the exact email you used
-- to sign up and verify. Run this file ONCE, manually, in Supabase SQL Editor.
-- This script creates no account and inserts no sample data.

DO $$
DECLARE
  v_email text := 'REPLACE_WITH_YOUR_VERIFIED_SIGNUP_EMAIL@example.com'; -- EDIT THIS
  v_user_id uuid;
  v_admin_count bigint;
BEGIN
  IF v_email = 'REPLACE_WITH_YOUR_VERIFIED_SIGNUP_EMAIL@example.com'
     OR v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' THEN
    RAISE EXCEPTION 'Edit v_email in make_first_admin.sql before running this script.';
  END IF;

  SELECT count(*) INTO v_admin_count
    FROM public.profiles
   WHERE is_admin is true;

  IF v_admin_count > 0 THEN
    RAISE EXCEPTION 'An admin already exists. This bootstrap script is only for the first admin.';
  END IF;

  SELECT pp.id INTO v_user_id
    FROM public.profile_private pp
    JOIN auth.users u ON u.id = pp.id
   WHERE lower(pp.email) = lower(v_email)
     AND u.email_confirmed_at is not null;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No email-confirmed NeuroForge account found for %. Register and verify this email first.', v_email;
  END IF;

  UPDATE public.profiles
     SET is_admin = true,
         updated_at = now()
   WHERE id = v_user_id;

  INSERT INTO public.audit_log (admin_id, action, target_table, target_id, details)
  VALUES (
    v_user_id,
    'bootstrap.first_admin',
    'profiles',
    v_user_id::text,
    jsonb_build_object('method', 'manual SQL bootstrap')
  );
END;
$$;
