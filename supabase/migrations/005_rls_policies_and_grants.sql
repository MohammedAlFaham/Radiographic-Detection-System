-- NeuroForge / Step 2 / Migration 005
-- File: supabase/migrations/005_rls_policies_and_grants.sql
-- Row Level Security and least-privilege SQL grants for every public table.
-- No anon policies are created. Visitors are denied portal-table access.

begin;

-- Keep private implementation functions outside the Data API schema.
-- Authenticated users get schema usage only because RLS policies and Storage
-- policies call a small, explicit set of SECURITY DEFINER role-check helpers.
revoke all on schema app_private from public, anon;
grant usage on schema app_private to authenticated, service_role;
revoke execute on all functions in schema app_private from public, anon, authenticated;

grant execute on function app_private.is_portal_user() to authenticated;
grant execute on function app_private.is_active_portal_user() to authenticated;
grant execute on function app_private.is_verified_doctor() to authenticated;
grant execute on function app_private.is_verified_healthcare_professional() to authenticated;
grant execute on function app_private.is_admin() to authenticated;

-- Remove any broad/default grants before granting the minimum required below.
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated;

-- RLS is enabled on every application table. No policy means no rows/actions.
alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.post_confirmations enable row level security;
alter table public.post_upvotes enable row level security;
alter table public.content_reports enable row level security;
alter table public.error_reports enable row level security;
alter table public.scan_reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.articles enable row level security;
alter table public.audit_log enable row level security;

-- -----------------------------------------------------------------------------
-- Profiles. Other logged-in, email-confirmed portal users see only public-safe
-- profile fields. Email, phone and registration number remain in profile_private.
-- -----------------------------------------------------------------------------

drop policy if exists profiles_select_portal on public.profiles;
create policy profiles_select_portal
on public.profiles for select to authenticated
using (app_private.is_portal_user() or app_private.is_admin());

drop policy if exists profiles_update_self_or_admin on public.profiles;
create policy profiles_update_self_or_admin
on public.profiles for update to authenticated
using (
  (id = auth.uid() and app_private.is_portal_user())
  or app_private.is_admin()
)
with check (
  (id = auth.uid() and app_private.is_portal_user())
  or app_private.is_admin()
);

-- Private fields: owner and admins only. Auth email changes flow through Auth;
-- users may update their own phone, not their email or registration number.
drop policy if exists profile_private_select_owner_admin on public.profile_private;
create policy profile_private_select_owner_admin
on public.profile_private for select to authenticated
using (id = auth.uid() or app_private.is_admin());

drop policy if exists profile_private_update_owner_admin on public.profile_private;
create policy profile_private_update_owner_admin
on public.profile_private for update to authenticated
using (id = auth.uid() or app_private.is_admin())
with check (id = auth.uid() or app_private.is_admin());

-- Posts: all portal users can read visible discussions; only active users may
-- create them. Owners may delete their own posts; admins can moderate any post.
drop policy if exists posts_select_portal_visible on public.posts;
create policy posts_select_portal_visible
on public.posts for select to authenticated
using (
  (app_private.is_portal_user() and (hidden is false or author_id = auth.uid()))
  or app_private.is_admin()
);

drop policy if exists posts_insert_active_user on public.posts;
create policy posts_insert_active_user
on public.posts for insert to authenticated
with check (
  app_private.is_active_portal_user()
  and author_id = auth.uid()
  and hidden is false
  and pinned is false
  and important_limitation is false
);

drop policy if exists posts_delete_owner_admin on public.posts;
create policy posts_delete_owner_admin
on public.posts for delete to authenticated
using (author_id = auth.uid() or app_private.is_admin());

drop policy if exists posts_update_admin_only on public.posts;
create policy posts_update_admin_only
on public.posts for update to authenticated
using (app_private.is_admin())
with check (app_private.is_admin());

-- Comments: a comment can only be created by an active user and must reference
-- a post the caller is allowed to see. The trigger in migration 003 enforces
-- that replies have no more than one nesting level.
drop policy if exists comments_select_visible_post on public.comments;
create policy comments_select_visible_post
on public.comments for select to authenticated
using (
  app_private.is_admin()
  or (
    app_private.is_portal_user()
    and (hidden is false or author_id = auth.uid())
    and exists (
      select 1 from public.posts p
       where p.id = comments.post_id
         and (p.hidden is false or p.author_id = auth.uid() or app_private.is_admin())
    )
  )
);

drop policy if exists comments_insert_active_user on public.comments;
create policy comments_insert_active_user
on public.comments for insert to authenticated
with check (
  app_private.is_active_portal_user()
  and author_id = auth.uid()
  and exists (
    select 1 from public.posts p
     where p.id = comments.post_id
       and (p.hidden is false or p.author_id = auth.uid() or app_private.is_admin())
  )
);

drop policy if exists comments_delete_owner_admin on public.comments;
create policy comments_delete_owner_admin
on public.comments for delete to authenticated
using (author_id = auth.uid() or app_private.is_admin());

drop policy if exists comments_update_admin_only on public.comments;
create policy comments_update_admin_only
on public.comments for update to authenticated
using (app_private.is_admin())
with check (app_private.is_admin());

-- Confirm Observation (+1): the unique constraint in migration 001 guarantees
-- one confirmation per user per post. Counts are maintained by a trigger.
drop policy if exists confirmations_select_own_admin on public.post_confirmations;
create policy confirmations_select_own_admin
on public.post_confirmations for select to authenticated
using (user_id = auth.uid() or app_private.is_admin());

drop policy if exists confirmations_insert_active_user on public.post_confirmations;
create policy confirmations_insert_active_user
on public.post_confirmations for insert to authenticated
with check (
  app_private.is_active_portal_user()
  and user_id = auth.uid()
  and exists (select 1 from public.posts p where p.id = post_id and p.hidden is false)
);

drop policy if exists confirmations_delete_own_admin on public.post_confirmations;
create policy confirmations_delete_own_admin
on public.post_confirmations for delete to authenticated
using (user_id = auth.uid() or app_private.is_admin());

-- Helpful: one vote per user per post, maintained by the same count trigger.
drop policy if exists upvotes_select_own_admin on public.post_upvotes;
create policy upvotes_select_own_admin
on public.post_upvotes for select to authenticated
using (user_id = auth.uid() or app_private.is_admin());

drop policy if exists upvotes_insert_active_user on public.post_upvotes;
create policy upvotes_insert_active_user
on public.post_upvotes for insert to authenticated
with check (
  app_private.is_active_portal_user()
  and user_id = auth.uid()
  and exists (select 1 from public.posts p where p.id = post_id and p.hidden is false)
);

drop policy if exists upvotes_delete_own_admin on public.post_upvotes;
create policy upvotes_delete_own_admin
on public.post_upvotes for delete to authenticated
using (user_id = auth.uid() or app_private.is_admin());

-- Content reports are visible only to the reporter and admins. Partial unique
-- indexes enforce one report per reporter per post/comment.
drop policy if exists content_reports_select_reporter_admin on public.content_reports;
create policy content_reports_select_reporter_admin
on public.content_reports for select to authenticated
using (reporter_id = auth.uid() or app_private.is_admin());

drop policy if exists content_reports_insert_active_user on public.content_reports;
create policy content_reports_insert_active_user
on public.content_reports for insert to authenticated
with check (app_private.is_active_portal_user() and reporter_id = auth.uid());

drop policy if exists content_reports_update_admin_only on public.content_reports;
create policy content_reports_update_admin_only
on public.content_reports for update to authenticated
using (app_private.is_admin())
with check (app_private.is_admin());

-- AI error reports: owners see their own reports; only admins can change status.
drop policy if exists error_reports_select_reporter_admin on public.error_reports;
create policy error_reports_select_reporter_admin
on public.error_reports for select to authenticated
using (reporter_id = auth.uid() or app_private.is_admin());

drop policy if exists error_reports_insert_active_user on public.error_reports;
create policy error_reports_insert_active_user
on public.error_reports for insert to authenticated
with check (app_private.is_active_portal_user() and reporter_id = auth.uid());

drop policy if exists error_reports_update_admin_only on public.error_reports;
create policy error_reports_update_admin_only
on public.error_reports for update to authenticated
using (app_private.is_admin())
with check (app_private.is_admin());

-- Doctor-confirmed reviews: verified doctors may insert one review per scan.
-- Only admins can read individual rows, correct them, or inspect the review log.
drop policy if exists scan_reviews_select_admin_only on public.scan_reviews;
create policy scan_reviews_select_admin_only
on public.scan_reviews for select to authenticated
using (app_private.is_admin());

drop policy if exists scan_reviews_insert_verified_doctor on public.scan_reviews;
create policy scan_reviews_insert_verified_doctor
on public.scan_reviews for insert to authenticated
with check (
  app_private.is_verified_doctor()
  and doctor_id = auth.uid()
);

drop policy if exists scan_reviews_update_admin_only on public.scan_reviews;
create policy scan_reviews_update_admin_only
on public.scan_reviews for update to authenticated
using (app_private.is_admin())
with check (app_private.is_admin());

-- Notifications are private to their recipient. Clients can only mark their own
-- notifications read; inserts are trigger-generated.
drop policy if exists notifications_select_owner on public.notifications;
create policy notifications_select_owner
on public.notifications for select to authenticated
using (user_id = auth.uid() and app_private.is_portal_user());

drop policy if exists notifications_update_owner on public.notifications;
create policy notifications_update_owner
on public.notifications for update to authenticated
using (user_id = auth.uid() and app_private.is_portal_user())
with check (user_id = auth.uid() and app_private.is_portal_user());

-- Knowledge Hub: signed-in portal users see published articles. Admins manage
-- drafts and published articles; all mutations are audited by migration 003.
drop policy if exists articles_select_published_portal_admin on public.articles;
create policy articles_select_published_portal_admin
on public.articles for select to authenticated
using (
  (app_private.is_portal_user() and published is true)
  or app_private.is_admin()
);

drop policy if exists articles_insert_admin_only on public.articles;
create policy articles_insert_admin_only
on public.articles for insert to authenticated
with check (app_private.is_admin());

drop policy if exists articles_update_admin_only on public.articles;
create policy articles_update_admin_only
on public.articles for update to authenticated
using (app_private.is_admin())
with check (app_private.is_admin());

drop policy if exists articles_delete_admin_only on public.articles;
create policy articles_delete_admin_only
on public.articles for delete to authenticated
using (app_private.is_admin());

-- Audit log is admin-readable and immutable through normal table permissions.
-- Trigger functions and the guarded write_audit_log RPC are the only write paths.
drop policy if exists audit_log_select_admin_only on public.audit_log;
create policy audit_log_select_admin_only
on public.audit_log for select to authenticated
using (app_private.is_admin());

-- -----------------------------------------------------------------------------
-- Explicit table/column grants. RLS remains the final row-level boundary.
-- -----------------------------------------------------------------------------

grant select, update on public.profiles to authenticated;
grant select on public.profile_private to authenticated;
grant update (phone) on public.profile_private to authenticated;

grant select, delete on public.posts to authenticated;
grant insert (title, category, condition_seen, extra_disease, combination_tag, body)
  on public.posts to authenticated;
grant update (hidden, pinned, important_limitation) on public.posts to authenticated;

grant select, delete on public.comments to authenticated;
grant insert (post_id, parent_comment_id, body) on public.comments to authenticated;
grant update (hidden) on public.comments to authenticated;

grant select, insert (post_id), delete on public.post_confirmations to authenticated;
grant select, insert (post_id), delete on public.post_upvotes to authenticated;

grant select on public.content_reports to authenticated;
grant insert (post_id, comment_id, reason, note) on public.content_reports to authenticated;
grant update (status) on public.content_reports to authenticated;

grant select on public.error_reports to authenticated;
grant insert (error_type, predicted, actual, description) on public.error_reports to authenticated;
grant update (status) on public.error_reports to authenticated;

grant select on public.scan_reviews to authenticated;
grant insert (scan_id, predicted_class, model_confidence, confirmed_class)
  on public.scan_reviews to authenticated;
grant update (predicted_class, model_confidence, confirmed_class)
  on public.scan_reviews to authenticated;

grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;

grant select, insert, update, delete on public.articles to authenticated;
grant select on public.audit_log to authenticated;

-- Public username availability is intentionally a boolean-only RPC. The other
-- RPCs contain private/role-gated data and are callable only by authenticated users.
revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

revoke all on function public.get_visible_phone(uuid) from public, anon;
grant execute on function public.get_visible_phone(uuid) to authenticated;

revoke all on function public.get_model_metrics(timestamptz) from public, anon;
grant execute on function public.get_model_metrics(timestamptz) to authenticated;

revoke all on function public.write_audit_log(text, text, text, jsonb, uuid) from public, anon;
grant execute on function public.write_audit_log(text, text, text, jsonb, uuid) to authenticated, service_role;

commit;
