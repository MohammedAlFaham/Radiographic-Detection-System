-- Do not invent article reading times from an assumed reading speed.
-- An administrator supplies the editorial read-time value when saving an article.
alter table public.articles
  drop constraint if exists articles_read_time_minutes_check;

alter table public.articles
  alter column read_time_minutes drop default;

alter table public.articles
  add constraint articles_read_time_minutes_positive_check
  check (read_time_minutes > 0);
