-- NeuroForge / Step 2 / Migration 006
-- File: supabase/migrations/006_storage_avatars.sql
-- Private profile-avatar bucket, restricted to image/jpeg, image/png and image/webp.
-- Maximum upload size: 2 MB. Files must live under <auth.uid()>/<filename>.

begin;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'avatars',
  'avatars',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = 2097152,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']::text[];

-- All confirmed portal users may read profile photos while signed in.
-- There is deliberately no anon/public read policy.
drop policy if exists avatars_read_confirmed_portal_users on storage.objects;
create policy avatars_read_confirmed_portal_users
on storage.objects for select to authenticated
using (
  bucket_id = 'avatars'
  and app_private.is_portal_user()
);

-- A user may create files only inside their own UUID folder.
drop policy if exists avatars_insert_own_folder on storage.objects;
create policy avatars_insert_own_folder
on storage.objects for insert to authenticated
with check (
  bucket_id = 'avatars'
  and app_private.is_active_portal_user()
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- A user may replace/update only files in their own UUID folder.
drop policy if exists avatars_update_own_folder on storage.objects;
create policy avatars_update_own_folder
on storage.objects for update to authenticated
using (
  bucket_id = 'avatars'
  and app_private.is_active_portal_user()
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'avatars'
  and app_private.is_active_portal_user()
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- A user may delete only files in their own UUID folder. Admin removal of
-- another user's photo must go through a server-side service-role operation.
drop policy if exists avatars_delete_own_folder on storage.objects;
create policy avatars_delete_own_folder
on storage.objects for delete to authenticated
using (
  bucket_id = 'avatars'
  and app_private.is_active_portal_user()
  and (storage.foldername(name))[1] = auth.uid()::text
);

commit;
