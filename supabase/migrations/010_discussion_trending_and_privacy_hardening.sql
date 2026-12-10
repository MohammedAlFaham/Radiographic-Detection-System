-- NeuroForge / Step 6 / Migration 010
-- Aggregated Doctors' Corner trends and stricter patient-data heuristics.
-- Run after migrations 001-009. Creates no seed or sample content.

begin;

-- Browser validation is a first barrier. This database-side function remains
-- authoritative for inserts/updates that reach the underlying tables.
create or replace function app_private.contains_likely_patient_data(input_text text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(input_text, '') ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}'
      or coalesce(input_text, '') ~* '(^|[^0-9])[0-9]{8,}([^0-9]|$)'
      or coalesce(input_text, '') ~* '\+?([0-9][[:space:].()/-]*){10,15}'
      or coalesce(input_text, '') ~* 'patient[[:space:]]+name[[:space:]]+is'
      or coalesce(input_text, '') ~* 'name[[:space:]]+of[[:space:]]+(the[[:space:]]+)?patient'
      or coalesce(input_text, '') ~* 'hospital[[:space:]]+record[[:space:]]+number'
      or coalesce(input_text, '') ~* '(patient|medical|mrn)[[:space:]]*(id|number|no\.?|#)[[:space:]:-]*[A-Z0-9-]{5,}';
$$;

-- Tighten portal reads and owner delete actions so a suspended user cannot
-- continue using the Discussions data API directly after the server route blocks them.
drop policy if exists posts_select_portal_visible on public.posts;
create policy posts_select_portal_visible
on public.posts for select to authenticated
using (
  (app_private.is_active_portal_user() and (hidden is false or author_id = auth.uid()))
  or app_private.is_admin()
);

drop policy if exists posts_delete_owner_admin on public.posts;
create policy posts_delete_owner_admin
on public.posts for delete to authenticated
using ((author_id = auth.uid() and app_private.is_active_portal_user()) or app_private.is_admin());

drop policy if exists comments_select_visible_post on public.comments;
create policy comments_select_visible_post
on public.comments for select to authenticated
using (
  app_private.is_admin()
  or (
    app_private.is_active_portal_user()
    and (hidden is false or author_id = auth.uid())
    and exists (
      select 1 from public.posts p
       where p.id = comments.post_id
         and (p.hidden is false or p.author_id = auth.uid() or app_private.is_admin())
    )
  )
);

drop policy if exists comments_delete_owner_admin on public.comments;
create policy comments_delete_owner_admin
on public.comments for delete to authenticated
using ((author_id = auth.uid() and app_private.is_active_portal_user()) or app_private.is_admin());

-- A SECURITY DEFINER RPC returns only aggregate summaries. It never returns
-- reporters, report notes, author contact details, individual report rows or
-- the contents of comments. Only active portal accounts can call it.
create or replace function public.get_discussion_trending()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not app_private.is_active_portal_user() then
    raise exception 'An active, email-confirmed portal account is required.'
      using errcode = '42501';
  end if;

  with comment_counts as (
    select c.post_id, count(*)::integer as item_count
      from public.comments c
     where c.hidden is false
     group by c.post_id
  ),
  discussed as (
    select p.id, p.title, coalesce(cc.item_count, 0) as item_count
      from public.posts p
      left join comment_counts cc on cc.post_id = p.id
     where p.hidden is false
       and coalesce(cc.item_count, 0) > 0
     order by coalesce(cc.item_count, 0) desc, p.created_at desc
     limit 3
  ),
  upvoted as (
    select p.id, p.title, p.helpful_count as item_count
      from public.posts p
     where p.hidden is false
       and p.helpful_count > 0
     order by p.helpful_count desc, p.created_at desc
     limit 3
  ),
  confirmed as (
    select p.id, p.title, p.confirmation_count as item_count
      from public.posts p
     where p.hidden is false
       and p.confirmation_count > 0
     order by p.confirmation_count desc, p.created_at desc
     limit 3
  ),
  reports_by_tag as (
    select p.combination_tag as tag, count(*)::integer as item_count
      from public.content_reports cr
      left join public.comments c on c.id = cr.comment_id
      join public.posts p on p.id = coalesce(cr.post_id, c.post_id)
     where p.hidden is false
       and nullif(btrim(p.combination_tag), '') is not null
     group by p.combination_tag
     order by count(*) desc, p.combination_tag asc
     limit 5
  )
  select jsonb_build_object(
    'mostDiscussed', coalesce((
      select jsonb_agg(jsonb_build_object('postId', id, 'title', title, 'count', item_count) order by item_count desc, title asc) from discussed
    ), '[]'::jsonb),
    'mostUpvoted', coalesce((
      select jsonb_agg(jsonb_build_object('postId', id, 'title', title, 'count', item_count) order by item_count desc, title asc) from upvoted
    ), '[]'::jsonb),
    'mostConfirmed', coalesce((
      select jsonb_agg(jsonb_build_object('postId', id, 'title', title, 'count', item_count) order by item_count desc, title asc) from confirmed
    ), '[]'::jsonb),
    'frequentlyReportedCombinations', coalesce((
      select jsonb_agg(jsonb_build_object('tag', tag, 'reportCount', item_count) order by item_count desc, tag asc) from reports_by_tag
    ), '[]'::jsonb)
  ) into result;

  return result;
end;
$$;

revoke all on function public.get_discussion_trending() from public, anon;
grant execute on function public.get_discussion_trending() to authenticated;

commit;
