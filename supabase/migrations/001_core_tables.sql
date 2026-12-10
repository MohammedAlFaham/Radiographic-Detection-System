-- NeuroForge / Step 2 / Migration 001
-- File: supabase/migrations/001_core_tables.sql
-- Core tables and indexes. Run this file first in Supabase SQL Editor.
-- This migration creates schema only; it inserts NO users, posts, reports, reviews or articles.

begin;

create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;

create sequence if not exists public.error_report_reference_seq start with 1 increment by 1 no minvalue no maxvalue;

-- -----------------------------------------------------------------------------
-- Accounts: public-safe profile information and private contact information.
-- auth.users remains the source of truth for passwords and email verification.
-- -----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 1 and 120),
  username text not null check (username ~ '^[A-Za-z0-9_]{4,20}$'),
  role text not null check (role in ('Doctor', 'Nurse', 'Radiologist', 'Other healthcare professional')),
  designation text not null check (length(btrim(designation)) between 1 and 120),
  hospital text not null check (length(btrim(hospital)) between 1 and 160),
  city text not null check (length(btrim(city)) between 1 and 100),
  state text not null check (length(btrim(state)) between 1 and 100),
  phone_visible boolean not null default false,
  avatar_path text,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'verified_doctor', 'verified_nurse')),
  is_admin boolean not null default false,
  suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower_uidx
  on public.profiles (lower(username));
create index if not exists profiles_verification_status_idx
  on public.profiles (verification_status);
create index if not exists profiles_created_at_idx
  on public.profiles (created_at desc);

create table if not exists public.profile_private (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null check (length(btrim(email)) > 0),
  phone text check (phone is null or phone ~ '^(\+91)?[6-9][0-9]{9}$'),
  registration_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists profile_private_email_lower_uidx
  on public.profile_private (lower(email));

-- -----------------------------------------------------------------------------
-- Doctors' Corner: posts, threaded comments, confirmations and helpful votes.
-- -----------------------------------------------------------------------------

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles (id) on delete set null default auth.uid(),
  title text not null check (length(btrim(title)) between 5 and 180),
  category text not null check (category in (
    'Unsupported Diseases',
    'Multiple Disease Combinations',
    'Model Errors',
    'AI Prediction Issues',
    'Suggestions for Improvement',
    'General Discussions'
  )),
  condition_seen text check (condition_seen is null or condition_seen in ('COVID-19', 'Pneumonia', 'TB', 'Other')),
  extra_disease text,
  combination_tag text,
  body text not null check (length(btrim(body)) between 10 and 12000),
  hidden boolean not null default false,
  pinned boolean not null default false,
  important_limitation boolean not null default false,
  confirmation_count integer not null default 0 check (confirmation_count >= 0),
  helpful_count integer not null default 0 check (helpful_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists posts_category_created_idx on public.posts (category, created_at desc);
create index if not exists posts_confirmation_count_idx on public.posts (confirmation_count desc);
create index if not exists posts_combination_tag_idx on public.posts (combination_tag) where combination_tag is not null;
create index if not exists posts_visible_pinned_idx on public.posts (pinned desc, created_at desc) where hidden = false;
create index if not exists posts_author_idx on public.posts (author_id, created_at desc);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null default auth.uid(),
  parent_comment_id uuid references public.comments (id) on delete set null,
  body text not null check (length(btrim(body)) between 1 and 5000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists comments_post_created_idx on public.comments (post_id, created_at asc);
create index if not exists comments_parent_idx on public.comments (parent_comment_id) where parent_comment_id is not null;
create index if not exists comments_author_idx on public.comments (author_id, created_at desc);

create table if not exists public.post_confirmations (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  constraint post_confirmations_one_per_user unique (post_id, user_id)
);
create index if not exists post_confirmations_post_idx on public.post_confirmations (post_id);

create table if not exists public.post_upvotes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  constraint post_upvotes_one_per_user unique (post_id, user_id)
);
create index if not exists post_upvotes_post_idx on public.post_upvotes (post_id);

-- One content report per reporter per item. Exactly one of post_id/comment_id is set.
create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  post_id uuid references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  reason text not null check (reason in (
    'Contains patient information', 'Inappropriate', 'Spam', 'Misinformation', 'Other'
  )),
  note text,
  status text not null default 'Open' check (status in ('Open', 'Dismissed')),
  created_at timestamptz not null default now(),
  constraint content_reports_exactly_one_target
    check (((post_id is not null)::integer + (comment_id is not null)::integer) = 1)
);
create unique index if not exists content_reports_one_post_per_reporter_uidx
  on public.content_reports (reporter_id, post_id) where post_id is not null;
create unique index if not exists content_reports_one_comment_per_reporter_uidx
  on public.content_reports (reporter_id, comment_id) where comment_id is not null;
create index if not exists content_reports_status_created_idx on public.content_reports (status, created_at desc);

-- -----------------------------------------------------------------------------
-- Error reports, doctor-confirmed scan reviews, notifications and Knowledge Hub.
-- No X-ray image or patient-identifying field exists in these tables.
-- -----------------------------------------------------------------------------

create table if not exists public.error_reports (
  id uuid primary key default gen_random_uuid(),
  reference_number text not null unique,
  reporter_id uuid references public.profiles (id) on delete set null default auth.uid(),
  error_type text not null check (error_type in (
    'Unsupported disease', 'Incorrect prediction', 'Unexpected system error', 'Suggestion'
  )),
  predicted text,
  actual text,
  description text not null check (length(btrim(description)) between 5 and 12000),
  status text not null default 'New' check (status in (
    'New', 'Under review', 'Confirmed limitation', 'Resolved', 'Added to improvement backlog'
  )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists error_reports_reporter_created_idx on public.error_reports (reporter_id, created_at desc);
create index if not exists error_reports_status_created_idx on public.error_reports (status, created_at desc);
create index if not exists error_reports_type_created_idx on public.error_reports (error_type, created_at desc);

create table if not exists public.scan_reviews (
  id uuid primary key default gen_random_uuid(),
  scan_id text not null unique check (length(btrim(scan_id)) between 1 and 100),
  predicted_class text not null check (predicted_class in ('Normal', 'Pneumonia', 'Tuberculosis', 'COVID-19')),
  model_confidence numeric(7,6) not null check (model_confidence >= 0 and model_confidence <= 1),
  confirmed_class text not null check (confirmed_class in (
    'Normal', 'Pneumonia', 'Tuberculosis', 'COVID-19', 'Other / not supported'
  )),
  doctor_id uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists scan_reviews_created_idx on public.scan_reviews (created_at desc);
create index if not exists scan_reviews_confirmed_created_idx on public.scan_reviews (confirmed_class, created_at desc);
create index if not exists scan_reviews_predicted_created_idx on public.scan_reviews (predicted_class, created_at desc);
create index if not exists scan_reviews_doctor_idx on public.scan_reviews (doctor_id, created_at desc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in (
    'comment_on_post', 'reply_to_comment', 'post_confirmation', 'high_risk_blind_spot',
    'error_report_status', 'important_model_limitation'
  )),
  link text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_unread_created_idx
  on public.notifications (user_id, is_read, created_at desc);

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 3 and 180),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  summary text not null check (length(btrim(summary)) between 10 and 500),
  body text not null check (length(btrim(body)) >= 20),
  category text not null check (category in (
    'AI Limitations', 'Disease Combinations', 'Model Information', 'Responsible Use of AI'
  )),
  read_time_minutes integer not null default 1 check (read_time_minutes between 1 and 120),
  published boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists articles_published_category_created_idx
  on public.articles (published, category, created_at desc);

-- Append-only audit history. Details must not contain patient data or raw private values.
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid, -- Retain the historical actor UUID even if the account is later deleted.
  action text not null,
  target_table text not null,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);
create index if not exists audit_log_admin_created_idx on public.audit_log (admin_id, created_at desc);
create index if not exists audit_log_target_idx on public.audit_log (target_table, target_id);

commit;
