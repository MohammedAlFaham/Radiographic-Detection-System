-- NeuroForge / Step 3 / Migration 008
-- File: supabase/migrations/008_secure_avatar_access.sql
-- Avatar uploads/removals are performed only by the validated server action.
-- Reads are allowed only to active, email-confirmed portal users.

begin;

drop policy if exists avatars_read_confirmed_portal_users on storage.objects;
create policy avatars_read_active_portal_users
on storage.objects for select to authenticated
using (
  bucket_id = 'avatars'
  and app_private.is_active_portal_user()
);

-- Remove client-side write policies. The account actions use the server-only
-- Supabase secret for the Storage write after decoding, validating, square-
-- cropping and re-encoding the image. This prevents direct upload bypasses.
drop policy if exists avatars_insert_own_folder on storage.objects;
drop policy if exists avatars_update_own_folder on storage.objects;
drop policy if exists avatars_delete_own_folder on storage.objects;

revoke insert, update, delete on table storage.objects from authenticated;

commit;
