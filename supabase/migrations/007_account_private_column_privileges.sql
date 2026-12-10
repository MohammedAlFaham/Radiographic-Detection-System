-- NeuroForge / Step 3 / Migration 007
-- File: supabase/migrations/007_account_private_column_privileges.sql
-- Keep medical registration numbers inaccessible to authenticated Data API
-- clients, including their owners. Owners may read their own email and phone;
-- admin/server workflows retrieve registration numbers through server-only code.

begin;

revoke select on table public.profile_private from anon, authenticated;
grant select (id, email, phone) on table public.profile_private to authenticated;
grant update (phone) on table public.profile_private to authenticated;

-- RLS policy profile_private_select_owner_admin from migration 005 still applies:
-- these column grants do not let users read another user's private row.
-- service_role retains its privileged server-side access for controlled admin
-- operations; do not expose its key to browser code.

commit;
