-- NeuroForge / Step 6 / Discussion privacy detector tests.
-- Run in Supabase SQL Editor after migrations 001-010.
-- These tests insert no application-table rows or persistent sample content; the trigger probe uses a temporary table only.

do $$
begin
  if not app_private.contains_likely_patient_data('Contact me at person@example.com') then
    raise exception 'FAIL: email address was not detected';
  end if;
  if not app_private.contains_likely_patient_data('Call 9876543210 for details') then
    raise exception 'FAIL: phone number was not detected';
  end if;
  if not app_private.contains_likely_patient_data('Record 123456789012') then
    raise exception 'FAIL: long ID-like digit string was not detected';
  end if;
  if not app_private.contains_likely_patient_data('The patient name is John') then
    raise exception 'FAIL: patient-name phrase was not detected';
  end if;
  if not app_private.contains_likely_patient_data('Hospital record number: ABC123456') then
    raise exception 'FAIL: hospital record number was not detected';
  end if;
  if app_private.contains_likely_patient_data('An anonymised discussion about model limitations.') then
    raise exception 'FAIL: ordinary discussion text was incorrectly blocked';
  end if;
  raise notice 'PASS: server-side discussion privacy detector tests completed';
end;
$$;

-- Confirm the posts/comments triggers still use the detector. This catalog
-- check is non-destructive and does not add sample rows.
do $$
declare
  posts_trigger_count integer;
  comments_trigger_count integer;
begin
  select count(*) into posts_trigger_count
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'posts'
     and not t.tgisinternal and t.tgname = 'posts_reject_patient_data';
  select count(*) into comments_trigger_count
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'comments'
     and not t.tgisinternal and t.tgname = 'comments_reject_patient_data';
  if posts_trigger_count <> 1 or comments_trigger_count <> 1 then
    raise exception 'FAIL: posts/comments database privacy triggers are missing';
  end if;
  raise notice 'PASS: database privacy triggers exist on posts and comments';
end;
$$;

-- Exercise the same trigger function against a temporary table. The temporary
-- table and its test rows disappear automatically when this SQL session ends.
begin;

create temporary table discussion_privacy_trigger_probe (
  title text,
  body text,
  extra_disease text,
  combination_tag text,
  note text,
  predicted text,
  actual text,
  description text
) on commit drop;

create trigger discussion_privacy_probe_guard
before insert or update on discussion_privacy_trigger_probe
for each row execute function app_private.reject_likely_patient_data();

do $$
begin
  begin
    insert into pg_temp.discussion_privacy_trigger_probe (title, body)
    values ('An anonymised title', 'Please contact person@example.com');
    raise exception 'FAIL: trigger allowed text containing an email address';
  exception when sqlstate '22023' then
    null;
  end;

  begin
    insert into pg_temp.discussion_privacy_trigger_probe (title, body)
    values ('An anonymised title', 'The patient name is John');
    raise exception 'FAIL: trigger allowed patient-name disclosure';
  exception when sqlstate '22023' then
    null;
  end;

  begin
    insert into pg_temp.discussion_privacy_trigger_probe (title, body)
    values ('An anonymised title', 'Call +91 (98765) 43210');
    raise exception 'FAIL: trigger allowed a formatted phone number';
  exception when sqlstate '22023' then
    null;
  end;

  begin
    insert into pg_temp.discussion_privacy_trigger_probe (title, body)
    values ('An anonymised title', 'Record 123456789012');
    raise exception 'FAIL: trigger allowed a long ID-like number';
  exception when sqlstate '22023' then
    null;
  end;

  begin
    insert into pg_temp.discussion_privacy_trigger_probe (title, body)
    values ('An anonymised title', 'The X-ray showed an uncertain model pattern.');
  exception when others then
    raise exception 'FAIL: trigger rejected ordinary anonymised text';
  end;

  raise notice 'PASS: database trigger blocked personal data and allowed anonymised text';
end;
$$;

commit;
