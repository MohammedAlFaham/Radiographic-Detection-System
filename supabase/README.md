# NeuroForge — Supabase database and account setup (final audit)

This folder contains the ordered SQL setup for PDF sections 4, 7, 8, 9 and 13, extended through the final audit of the website build.
It creates the schema and permissions only. It does **not** seed users, posts,
comments, reports, scan reviews, notifications or Knowledge Hub articles.

## Files and run order

Run the migrations in Supabase Dashboard → SQL Editor, one complete file at a
time, in this exact order. Wait for each query to finish successfully before
running the next one.

**Continuing from Step 2:** if you already successfully ran migrations `001`–`006` from the previous Step 2 package, do not run them again. Run any later migration not yet applied, through `013_editor_supplied_article_read_time.sql`. If this is a fresh Supabase project, run all thirteen in order. For a database already migrated through Step 10, apply migrations `012` and `013` if they have not already been applied; for a database already at migration 012, apply only migration `013`.

1. `migrations/001_core_tables.sql` — tables, constraints, unique rules and indexes.
2. `migrations/002_auth_and_security_functions.sql` — auth-profile trigger, role checks, protected profile fields, username/phone functions and PII text check.
3. `migrations/003_triggers_rate_limits_notifications_audit.sql` — one-level replies, per-user rate limits, RDS references, post counters, notifications and audit triggers.
4. `migrations/004_metrics_and_audit_rpc.sql` — verified-doctor/admin aggregate metrics and guarded audit writer.
5. `migrations/005_rls_policies_and_grants.sql` — RLS on every application table and least-privilege grants.
6. `migrations/006_storage_avatars.sql` — private `avatars` bucket and Storage object policies.
7. `migrations/007_account_private_column_privileges.sql` — authenticated users can read only their own email/phone; medical registration numbers are not selectable through the authenticated Data API.
8. `migrations/008_secure_avatar_access.sql` — server-only avatar writes and reads for active, confirmed portal users.
9. `migrations/009_profile_column_grants_and_role_rpc.sql` — restrict ordinary profile column access and add self-only admin/suspension checks.
10. `migrations/010_discussion_trending_and_privacy_hardening.sql` — aggregate-only discussion trends, patient-data detector hardening and suspended-user policies.
11. `migrations/011_admin_user_directory.sql` — admin-checked user directory RPC with private contact fields and narrowly granted admin profile update columns.
12. `migrations/012_security_hardening.sql` — require confirmed email and active state in role helpers, tighten private-phone access, and screen Knowledge Hub articles for likely patient data.
13. `migrations/013_editor_supplied_article_read_time.sql` — remove an assumed article reading-time default; admins enter the reading time when writing an article.

Do not paste all thirteen files into one editor tab as a single script. Running each
file separately makes a failure easier to identify. If a migration reports an
error, stop there and fix it before proceeding.

## Create the Supabase project

1. Open <https://supabase.com/dashboard> and sign in.
2. Choose **New project**, select your organization, enter a project name such as
   `neuroforge-radiographic-system`, set a strong database password, and select
   a region suitable for your users. Save the database password privately.
3. Wait until the project is ready, then open **SQL Editor** and run the thirteen
   migrations above in order.
4. Do not add `app_private` to the API's exposed schemas. It is for internal
   security helper functions called by policies and triggers.

## Auth settings to turn on

In the Supabase Dashboard, open **Authentication**:

- **Allow new users to sign up:** ON.
- **Email provider:** enabled.
- **Confirm Email / Email confirmations:** ON. This prevents a new email account
  from signing in before the verification link is used.
- **Minimum password length:** `8`, matching PDF section 7. Supabase recommends
  at least 8 characters. Use stronger character requirements if desired.
- **Anonymous sign-ins:** OFF. Public website visitors do not need anonymous
  Supabase accounts.
- Keep **Secure email change** enabled so an email address change is not applied until the required confirmation link(s) are used.

Under **Authentication → URL Configuration**:

- **Site URL:** `http://localhost:3000` during local development.
- **Additional Redirect URLs:** add `http://localhost:3000/**`.
- Before deployment, change Site URL to the real HTTPS website domain and add
  the exact production callback/redirect URL used by the application. Do not
  leave a broad wildcard for production unless there is a clear reason.

The Step 3 authentication implementation must use the same redirect URL in its
sign-up, email verification and password-recovery calls. Supabase uses Site URL
as the default redirect for confirmation and password reset.

## Copy the keys into `.env.local`

1. In the Supabase project, open the **Connect** dialog to copy the Project URL
   and browser-safe publishable key.
2. For all key types, open **Project Settings → API Keys**. Copy the elevated
   secret key only into the server-only variable.
3. Open the `neuroforge-foundation` project folder in VS Code. If not already
   present, create `.env.local` from `.env.example`.
4. Paste the values, without quotes, as shown below. Do not commit `.env.local`.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_LEGACY_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SECRET_OR_LEGACY_SERVICE_ROLE_KEY
```

**Key compatibility note (current Supabase dashboard):** Supabase is moving
from the legacy `anon` / `service_role` keys to `sb_publishable_...` /
`sb_secret_...` keys by the end of 2026. The variable names in this project are
kept compatible with the PDF's `anon` and `service_role` terminology. Put the
publishable key in `NEXT_PUBLIC_SUPABASE_ANON_KEY`; put the secret key in
`SUPABASE_SERVICE_ROLE_KEY`. The latter is SERVER ONLY: never prefix it with
`NEXT_PUBLIC_`, never import it into a Client Component, and never share it.

The publishable/anon key is designed for browser use and is still restricted by
RLS. The secret/service-role key bypasses RLS and must stay on the server.

## Bootstrap the first admin

Do not run `make_first_admin.sql` until you have registered your own account,
confirmed its email, and can see its profile row. Step 3 implements the
registration screen. After that:

1. Open `make_first_admin.sql`.
2. Replace `REPLACE_WITH_YOUR_VERIFIED_SIGNUP_EMAIL@example.com` with the exact
   email address of your own email-confirmed account.
3. Run the file once in SQL Editor.

The script refuses to run if an admin already exists. It promotes only the
matching, email-confirmed account and writes a bootstrap audit entry. Do not
make an account an admin by editing a row from the browser.

## Run the policy tests

`tests.sql` intentionally contains UUID placeholders and inserts no data.
After Step 3 creates at least two email-confirmed test accounts, first obtain
their IDs with the commented query at the top of `tests.sql`:

- A normal non-admin user for Test 1.
- An unverified user or verified nurse for Test 2 (any account that is not a
  verified doctor and not an admin).

Replace every matching UUID placeholder in `tests.sql`, then run the file in
SQL Editor. Each test rolls back and should print a `PASS` notice. Test 3 runs
as `anon` and expects permission denied when attempting to read portal posts.

## Important behaviour and boundaries

- RLS is enabled on all 12 public application tables. There are no anonymous
  policies for portal data. A visitor has no SELECT grant on portal tables.
- `verification_status`, `is_admin` and `suspended` are protected in a database
  trigger. The signup `role` field is only the professional category
  (Doctor/Nurse/Radiologist/Other healthcare professional), constrained by the
  database; it does not grant permissions. Signup metadata cannot set admin or
  verification flags. The auth trigger also requires `terms_accepted: true`,
  matching the required Terms checkbox; Step 3 must send it only after the user
  checks that box.
- User-generated text is checked for common likely patient identifiers
  (phone/email/long digit sequences and phrases). This is a conservative
  heuristic, not a guarantee that all identifying information is detected;
  the browser warning, server-side validation and human moderation remain needed.
- Rate limits are rolling one-hour limits per user: 5 posts, 20 comments and
  5 AI error reports. Advisory transaction locks prevent concurrent requests
  from racing past a limit.
- `scan_reviews` stores no X-ray image and no patient fields. Only verified
  doctors can insert a review. The unique `scan_id` prevents a second review.
  Doctors cannot update or delete a submitted review; admins can correct it and
  the correction is audited.
- `get_model_metrics(from_date)` returns aggregates only. It does not expose
  individual reviews. It checks that the caller is a verified doctor or admin.
- Under 30 reviews, metrics are suppressed and the function returns the exact
  `Not enough data yet (X of 30 reviews)` status. Per-class counts use confirmed
  class and fewer than 10 confirmed cases returns `Insufficient data`. A null
  metric represents division-by-zero `N/A` for the UI to display.
- Reviews confirmed as `Other / not supported` count as incorrect for overall
  accuracy and as false positives for any class predicted by the model.
- Avatar uploads are private, at most 2 MB, limited to JPEG/PNG/WebP and are
  decoded, square-cropped and re-encoded by the server action. Migration 008
  removes authenticated direct-write policies, and the Storage read policy is
  limited to active, email-confirmed portal users. The same-origin avatar route
  checks the current session and streams only the active profile photo.
- Migration 007 restricts authenticated column access to `profile_private.id`,
  `email` and `phone`. Medical registration numbers are not available via the
  authenticated Data API; migration 011 provides an active-admin-checked directory
  RPC that is called by the server-only admin data loader. Migration 008 makes avatar writes server-only and blocks suspended users
  from reading avatar objects. Migration 009 removes `is_admin` and `suspended`
  from ordinary profile SELECT grants, and limits users to editable profile columns.
  `public.is_admin()` and `public.is_suspended()` return only the caller's own
  authorization flags for server-side routing decisions.
- The service/secret key bypasses RLS. Keep it server-only. RLS is mandatory
  even when frontend routes hide content.

## No sample content

There are intentionally no seed statements. The first user, first post, first
report, first review, first notification and first article must all come from
real actions after the app's later steps are implemented.

## Step 8 report and notification verification

Migrations 001–010 include the report reference sequence, rate limits, patient-data triggers and notification triggers. Migration 011 adds the admin-only private user directory and admin update grants. Migration 012 further hardens role helpers and adds patient-data screening for articles. Migration 013 makes article reading time an editor-supplied value rather than an assumed default.

Run `supabase/tests_reports_notifications.sql` in the SQL Editor to verify that these objects and the notification RLS policies exist. The script does not add sample rows or any application data.


## Final security hardening and article read-time migration

If your project already has migrations 001–011, run `migrations/012_security_hardening.sql` and then `migrations/013_editor_supplied_article_read_time.sql`. It tightens the confirmed-email and active-account checks in the database role helpers, prevents suspended owners from updating private profile data, protects `get_visible_phone`, and adds the common patient-data detector to Knowledge Hub article writes. It does not seed data.

Run `tests_security_hardening.sql` after migration 012 and the article read-time migration 013. It checks RLS, protected profile trigger, the aggregate metrics RPC, phone helper, article privacy trigger, private-profile update policy, private avatar bucket and rate-limit triggers. It is a read-only catalog check. Account-specific behavior must also be tested with `docs/STEP_11_MANUAL_ROLE_TESTS.md`.

The Step 11 deployment guide is `../docs/STEP_11_SECURITY_REVIEW.md`; it covers Vercel variables, Supabase URL/email configuration, the first-admin bootstrap, free-tier pausing and production smoke tests.


Final audit database note: migration 013 must be applied after migration 012. Article reading time is supplied by the administrator; the application does not estimate it using an assumed reading speed.
