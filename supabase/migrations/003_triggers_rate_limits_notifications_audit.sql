-- NeuroForge / Step 2 / Migration 003
-- File: supabase/migrations/003_triggers_rate_limits_notifications_audit.sql
-- Server-side validation, rate limits, counts, notifications and admin audit trail.

begin;

-- -----------------------------------------------------------------------------
-- Enforce the one-level reply rule: a reply's parent must be a top-level
-- comment on the same post. Replies to replies are rejected.
-- -----------------------------------------------------------------------------

create or replace function app_private.validate_comment_parent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent_post_id uuid;
  v_parent_parent_id uuid;
begin
  if new.parent_comment_id is null then
    return new;
  end if;

  select c.post_id, c.parent_comment_id
    into v_parent_post_id, v_parent_parent_id
    from public.comments c
   where c.id = new.parent_comment_id;

  if not found then
    raise exception 'The parent comment does not exist.' using errcode = '23503';
  end if;

  if v_parent_post_id is distinct from new.post_id then
    raise exception 'A reply must belong to the same discussion as its parent.' using errcode = '23514';
  end if;

  if v_parent_parent_id is not null then
    raise exception 'Only one reply level is supported.' using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists comments_validate_parent on public.comments;
create trigger comments_validate_parent
before insert or update of post_id, parent_comment_id on public.comments
for each row execute function app_private.validate_comment_parent();

-- -----------------------------------------------------------------------------
-- Per-user rolling one-hour rate limits. Advisory transaction locks prevent
-- simultaneous requests from racing past the limit.
-- Limits from the specification: 5 posts, 5 error reports, 20 comments/hour.
-- -----------------------------------------------------------------------------

create or replace function app_private.enforce_hourly_user_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_count bigint;
  v_limit integer;
  v_label text;
begin
  if tg_table_name = 'posts' then
    v_user_id := new.author_id;
    v_limit := 5;
    v_label := 'posts';
  elsif tg_table_name = 'comments' then
    v_user_id := new.author_id;
    v_limit := 20;
    v_label := 'comments';
  elsif tg_table_name = 'error_reports' then
    v_user_id := new.reporter_id;
    v_limit := 5;
    v_label := 'AI error reports';
  else
    raise exception 'Rate-limit trigger attached to an unsupported table.';
  end if;

  if v_user_id is null or v_user_id is distinct from auth.uid()
     or not app_private.is_active_portal_user() then
    raise exception 'A confirmed, active account is required.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':' || tg_table_name, 0)
  );

  if tg_table_name = 'posts' then
    select count(*) into v_count
      from public.posts p
     where p.author_id = v_user_id
       and p.created_at >= now() - interval '1 hour';
  elsif tg_table_name = 'comments' then
    select count(*) into v_count
      from public.comments c
     where c.author_id = v_user_id
       and c.created_at >= now() - interval '1 hour';
  else
    select count(*) into v_count
      from public.error_reports r
     where r.reporter_id = v_user_id
       and r.created_at >= now() - interval '1 hour';
  end if;

  if v_count >= v_limit then
    raise exception 'Hourly limit reached: no more than % % per user per hour.', v_limit, v_label
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists posts_hourly_rate_limit on public.posts;
create trigger posts_hourly_rate_limit
before insert on public.posts
for each row execute function app_private.enforce_hourly_user_rate_limit();

drop trigger if exists comments_hourly_rate_limit on public.comments;
create trigger comments_hourly_rate_limit
before insert on public.comments
for each row execute function app_private.enforce_hourly_user_rate_limit();

drop trigger if exists error_reports_hourly_rate_limit on public.error_reports;
create trigger error_reports_hourly_rate_limit
before insert on public.error_reports
for each row execute function app_private.enforce_hourly_user_rate_limit();

-- -----------------------------------------------------------------------------
-- Reject likely patient-identifying data in user-generated text, on the server.
-- Browser-side warnings will be added in the application step as a second layer.
-- -----------------------------------------------------------------------------

drop trigger if exists posts_reject_patient_data on public.posts;
create trigger posts_reject_patient_data
before insert or update on public.posts
for each row execute function app_private.reject_likely_patient_data();

drop trigger if exists comments_reject_patient_data on public.comments;
create trigger comments_reject_patient_data
before insert or update on public.comments
for each row execute function app_private.reject_likely_patient_data();

drop trigger if exists content_reports_reject_patient_data on public.content_reports;
create trigger content_reports_reject_patient_data
before insert or update on public.content_reports
for each row execute function app_private.reject_likely_patient_data();

drop trigger if exists error_reports_reject_patient_data on public.error_reports;
create trigger error_reports_reject_patient_data
before insert or update on public.error_reports
for each row execute function app_private.reject_likely_patient_data();

-- -----------------------------------------------------------------------------
-- RDS-0001, RDS-0002... reference numbers are assigned atomically by sequence.
-- -----------------------------------------------------------------------------

create or replace function app_private.assign_error_report_reference()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_number bigint;
begin
  if new.reference_number is null or btrim(new.reference_number) = '' then
    v_number := nextval('public.error_report_reference_seq');
    new.reference_number := 'RDS-' || case
      when v_number < 10000 then lpad(v_number::text, 4, '0')
      else v_number::text
    end;
  end if;
  return new;
end;
$$;

drop trigger if exists error_reports_assign_reference on public.error_reports;
create trigger error_reports_assign_reference
before insert on public.error_reports
for each row execute function app_private.assign_error_report_reference();

-- -----------------------------------------------------------------------------
-- Maintain post confirmation/helpful counts. Reaching five confirmations
-- automatically pins the discussion and notifies active, email-confirmed users.
-- -----------------------------------------------------------------------------

create or replace function app_private.sync_post_action_counts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_post_id uuid;
  v_user_id uuid;
  v_delta integer;
  v_old_count integer;
  v_new_count integer;
begin
  if tg_op = 'INSERT' then
    v_post_id := new.post_id;
    v_user_id := new.user_id;
    v_delta := 1;
  else
    v_post_id := old.post_id;
    v_user_id := old.user_id;
    v_delta := -1;
  end if;

  if tg_table_name = 'post_confirmations' then
    select p.confirmation_count into v_old_count
      from public.posts p where p.id = v_post_id;
    if not found then
      if tg_op = 'DELETE' then return old; else return new; end if;
    end if;

    update public.posts p
       set confirmation_count = greatest(0, p.confirmation_count + v_delta),
           pinned = case
             when v_delta = 1 and p.confirmation_count + 1 >= 5 then true
             else p.pinned
           end
     where p.id = v_post_id
     returning p.confirmation_count into v_new_count;

    if v_delta = 1 and v_old_count < 5 and v_new_count >= 5 then
      insert into public.notifications (user_id, type, link)
      select p.id, 'high_risk_blind_spot', '/portal/discussions/' || v_post_id::text
        from public.profiles p
        join auth.users u on u.id = p.id
       where u.email_confirmed_at is not null
         and p.suspended is false
         and p.id <> v_user_id;
    end if;
  else
    update public.posts p
       set helpful_count = greatest(0, p.helpful_count + v_delta)
     where p.id = v_post_id;
  end if;

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

drop trigger if exists post_confirmations_sync_count on public.post_confirmations;
create trigger post_confirmations_sync_count
after insert or delete on public.post_confirmations
for each row execute function app_private.sync_post_action_counts();

drop trigger if exists post_upvotes_sync_count on public.post_upvotes;
create trigger post_upvotes_sync_count
after insert or delete on public.post_upvotes
for each row execute function app_private.sync_post_action_counts();

-- -----------------------------------------------------------------------------
-- Notifications. These triggers write only platform event metadata and links;
-- they never copy post text, medical details or patient data into notifications.
-- -----------------------------------------------------------------------------

create or replace function app_private.notify_new_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_post_author uuid;
  v_parent_author uuid;
begin
  select p.author_id into v_post_author
    from public.posts p where p.id = new.post_id;

  if new.parent_comment_id is not null then
    select c.author_id into v_parent_author
      from public.comments c where c.id = new.parent_comment_id;
  end if;

  if v_parent_author is not null and v_parent_author <> new.author_id then
    insert into public.notifications (user_id, type, link)
    values (v_parent_author, 'reply_to_comment', '/portal/discussions/' || new.post_id::text);
  end if;

  if v_post_author is not null
     and v_post_author <> new.author_id
     and v_post_author is distinct from v_parent_author then
    insert into public.notifications (user_id, type, link)
    values (v_post_author, 'comment_on_post', '/portal/discussions/' || new.post_id::text);
  end if;

  return new;
end;
$$;

drop trigger if exists comments_notify_author on public.comments;
create trigger comments_notify_author
after insert on public.comments
for each row execute function app_private.notify_new_comment();

create or replace function app_private.notify_post_confirmation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author_id uuid;
begin
  select p.author_id into v_author_id
    from public.posts p where p.id = new.post_id;

  if v_author_id is not null and v_author_id <> new.user_id then
    insert into public.notifications (user_id, type, link)
    values (v_author_id, 'post_confirmation', '/portal/discussions/' || new.post_id::text);
  end if;
  return new;
end;
$$;

drop trigger if exists confirmations_notify_author on public.post_confirmations;
create trigger confirmations_notify_author
after insert on public.post_confirmations
for each row execute function app_private.notify_post_confirmation();

create or replace function app_private.notify_error_report_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status and new.reporter_id is not null then
    insert into public.notifications (user_id, type, link)
    values (new.reporter_id, 'error_report_status', '/portal/my-reports');
  end if;
  return new;
end;
$$;

drop trigger if exists error_reports_notify_status on public.error_reports;
create trigger error_reports_notify_status
after update of status on public.error_reports
for each row execute function app_private.notify_error_report_status();

create or replace function app_private.notify_important_limitation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.important_limitation is true and old.important_limitation is false then
    insert into public.notifications (user_id, type, link)
    select p.id, 'important_model_limitation', '/portal/discussions/' || new.id::text
      from public.profiles p
      join auth.users u on u.id = p.id
     where u.email_confirmed_at is not null
       and p.suspended is false
       and (auth.uid() is null or p.id <> auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists posts_notify_important_limitation on public.posts;
create trigger posts_notify_important_limitation
after update of important_limitation on public.posts
for each row execute function app_private.notify_important_limitation();

-- -----------------------------------------------------------------------------
-- Audit every admin mutation to sensitive records. Only changed column names
-- are recorded; values such as email, phone, registration number and content
-- are deliberately not copied into audit details.
-- -----------------------------------------------------------------------------

create or replace function app_private.audit_admin_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
  v_changed text[] := array[]::text[];
  v_target_id text;
  v_action text;
begin
  if not app_private.is_admin() and not app_private.is_service_role()
     and not (tg_table_name = 'profiles' and tg_op = 'UPDATE' and old.is_admin is true) then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
    v_changed := array['deleted'];
  else
    v_row := to_jsonb(new);
    if tg_op = 'UPDATE' then
      select coalesce(array_agg(k order by k), array[]::text[])
        into v_changed
        from jsonb_object_keys(to_jsonb(new)) as fields(k)
       where to_jsonb(old) -> k is distinct from to_jsonb(new) -> k;
    else
      v_changed := array['created'];
    end if;
  end if;

  v_target_id := coalesce(v_row ->> 'id', v_row ->> 'scan_id', v_row ->> 'slug');
  v_action := lower(tg_table_name) || '.' || lower(tg_op);

  insert into public.audit_log (admin_id, action, target_table, target_id, details)
  values (
    auth.uid(),
    v_action,
    tg_table_name,
    v_target_id,
    jsonb_build_object('changed_fields', to_jsonb(v_changed))
  );

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

drop trigger if exists profiles_audit_admin_mutation on public.profiles;
create trigger profiles_audit_admin_mutation
after update on public.profiles
for each row execute function app_private.audit_admin_mutation();

drop trigger if exists profile_private_audit_admin_mutation on public.profile_private;
create trigger profile_private_audit_admin_mutation
after update on public.profile_private
for each row execute function app_private.audit_admin_mutation();

drop trigger if exists posts_audit_admin_mutation on public.posts;
create trigger posts_audit_admin_mutation
after insert or update or delete on public.posts
for each row execute function app_private.audit_admin_mutation();

drop trigger if exists comments_audit_admin_mutation on public.comments;
create trigger comments_audit_admin_mutation
after insert or update or delete on public.comments
for each row execute function app_private.audit_admin_mutation();

drop trigger if exists content_reports_audit_admin_mutation on public.content_reports;
create trigger content_reports_audit_admin_mutation
after update on public.content_reports
for each row execute function app_private.audit_admin_mutation();

drop trigger if exists error_reports_audit_admin_mutation on public.error_reports;
create trigger error_reports_audit_admin_mutation
after update on public.error_reports
for each row execute function app_private.audit_admin_mutation();

drop trigger if exists scan_reviews_audit_admin_mutation on public.scan_reviews;
create trigger scan_reviews_audit_admin_mutation
after update on public.scan_reviews
for each row execute function app_private.audit_admin_mutation();

drop trigger if exists articles_audit_admin_mutation on public.articles;
create trigger articles_audit_admin_mutation
after insert or update or delete on public.articles
for each row execute function app_private.audit_admin_mutation();

-- Audit history is append-only. Keep admin_id as a historical UUID (without an
-- ON DELETE action) so deleting an account never rewrites old audit records.
create or replace function app_private.prevent_audit_log_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if app_private.is_database_admin_context() then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  raise exception 'Audit log entries are append-only and cannot be changed or deleted.'
    using errcode = '42501';
end;
$$;

drop trigger if exists audit_log_append_only on public.audit_log;
create trigger audit_log_append_only
before update or delete on public.audit_log
for each row execute function app_private.prevent_audit_log_mutation();

-- Only admins (or trusted server-side service-role code) may correct a review.
create or replace function app_private.guard_scan_review_correction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not app_private.is_admin() and not app_private.is_service_role() then
    raise exception 'Doctor reviews are immutable. Only an admin may correct a review.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists scan_reviews_admin_only_update on public.scan_reviews;
create trigger scan_reviews_admin_only_update
before update on public.scan_reviews
for each row execute function app_private.guard_scan_review_correction();

commit;
