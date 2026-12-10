# NeuroForge — Radiographic Detection System

Team NeuroForge's Next.js application foundation through **Step 12 of 12**. The project is a screening-aid website; it is not a diagnostic service. The PDF `NeuroForge_Project_Context.pdf` remains the product source of truth.

## 1. Requirements (Windows)

- **Node.js 26 LTS** (includes npm): <https://nodejs.org/en/download/>
- **Visual Studio Code**: <https://code.visualstudio.com/>
- Git for Windows is recommended: <https://git-scm.com/download/win>
- A modern browser such as Chrome.

Verify installation in PowerShell:

```powershell
node --version
npm --version
```

## 2. Install and run

1. Extract the supplied ZIP.
2. Open the extracted `neuroforge-foundation` folder in VS Code.
3. Open **Terminal → New Terminal** and run:

```powershell
Copy-Item .env.example .env.local
npm install
npx shadcn@latest add button card input label separator
npm run dev
```

4. Open <http://localhost:3000>.

For checks:

```powershell
npm run typecheck
npm run lint
npm run build
```

The app can render its public foundation while Supabase variables are empty. Registration, login and protected portal routes require a configured Supabase project. Username-based login and account deletion also need the server-only Supabase secret key.

## 3. Supabase database (Steps 2–12)

Read [`supabase/README.md`](supabase/README.md). Run SQL migrations in **Supabase Dashboard → SQL Editor**, one complete file at a time, in numerical order. For a new project run all migrations `001`–`013`. If your database is already at Step 10 (migrations `001`–`011`), run migrations `012` and `013`. If migration 012 is already applied, run only `013_editor_supplied_article_read_time.sql`.

1. `supabase/migrations/001_core_tables.sql` — core tables, constraints and indexes.
2. `supabase/migrations/002_auth_and_security_functions.sql` — auth/profile creation, role helpers, protected profile fields and username/phone functions.
3. `supabase/migrations/003_triggers_rate_limits_notifications_audit.sql` — privacy filters, 5/20/5 hourly write limits, counters, report reference numbers, notifications and audit triggers.
4. `supabase/migrations/004_metrics_and_audit_rpc.sql` — verified-doctor/admin aggregate metrics and guarded audit writer.
5. `supabase/migrations/005_rls_policies_and_grants.sql` — RLS and least-privilege grants on application tables.
6. `supabase/migrations/006_storage_avatars.sql` — private avatar bucket and Storage policies.
7. `supabase/migrations/007_account_private_column_privileges.sql` — private profile column access.
8. `supabase/migrations/008_secure_avatar_access.sql` — server-only avatar writes and active-user reads.
9. `supabase/migrations/009_profile_column_grants_and_role_rpc.sql` — protected role/status reads and editable profile columns.
10. `supabase/migrations/010_discussion_trending_and_privacy_hardening.sql` — discussion trends and suspended-user privacy checks.
11. `supabase/migrations/011_admin_user_directory.sql` — admin-only private user directory RPC.
12. `supabase/migrations/012_security_hardening.sql` — confirmed-email/active-state role checks, phone visibility hardening, and Knowledge Hub patient-data screening.
13. `supabase/migrations/013_editor_supplied_article_read_time.sql` — require the admin author to supply article reading time rather than using an assumed default.

After migration 012, run `supabase/tests_security_hardening.sql`. Use [`docs/STEP_11_SECURITY_REVIEW.md`](docs/STEP_11_SECURITY_REVIEW.md) and [`docs/STEP_11_MANUAL_ROLE_TESTS.md`](docs/STEP_11_MANUAL_ROLE_TESTS.md) for the security review and role-by-role test process. The `make_first_admin.sql` script must be run manually only after your own account has been email-confirmed.

## 4. Environment variables

Copy `.env.example` to `.env.local`. Fill in your Supabase project URL and publishable key. Put the Supabase secret key only in `SUPABASE_SERVICE_ROLE_KEY` (server-only): it bypasses RLS and must never be sent to a browser or committed to Git.

```dotenv
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SB_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SB_SECRET_KEY

TM_MODEL_URL=https://teachablemachine.withgoogle.com/models/AQqUaahRs/
LOW_CONFIDENCE_THRESHOLD=0.70
# Required owner-selected limit; choose a positive value before enabling image uploads.
MAX_XRAY_IMAGE_MB=
MODEL_MODE=teachable
API_MODEL_URL=
DEMO_VIDEO_URL=

AUTH_CAPTCHA_ENABLED=false
NEXT_PUBLIC_AUTH_CAPTCHA_ENABLED=false
NEXT_PUBLIC_AUTH_CAPTCHA_PROVIDER=turnstile
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
NEXT_PUBLIC_HCAPTCHA_SITE_KEY=
```

The app accepts the current Supabase `sb_publishable_...` key in `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `sb_secret_...` in the server-only `SUPABASE_SERVICE_ROLE_KEY` variable. The variable names are retained for compatibility with the PDF's `anon` / `service_role` terminology.

## 5. Supabase Auth setup (Step 3)

In **Authentication → Providers → Email**:

- Enable email sign-ups and the Email provider.
- Turn **Confirm Email** ON.
- Set minimum password length to **8**.
- Keep anonymous sign-ins OFF.
- Keep secure email change enabled so changes require confirmation.

In **Authentication → URL Configuration**:

- Development Site URL: `http://localhost:3000`
- Development Additional Redirect URL: `http://localhost:3000/**`
- For production, set the HTTPS Site URL and add the exact production callback URL. Do not use a broad production wildcard.

Registration confirmation links return to `/auth/callback?next=/portal/complete-profile`. Password reset links return to `/auth/callback?next=/reset-password`. Add the corresponding origin/redirect URL in the Supabase dashboard.

### Optional CAPTCHA

CAPTCHA is off by default. To enable it:

1. Choose Cloudflare Turnstile or hCaptcha.
2. Add the provider's site key to the corresponding `NEXT_PUBLIC_..._SITE_KEY` variable.
3. Set both `AUTH_CAPTCHA_ENABLED=true` and `NEXT_PUBLIC_AUTH_CAPTCHA_ENABLED=true`.
4. In Supabase **Authentication → Bot and Abuse Protection**, enable the same CAPTCHA provider and paste its **secret key** there. Do not add that secret to a `NEXT_PUBLIC_` variable.
5. Set `NEXT_PUBLIC_AUTH_CAPTCHA_PROVIDER=turnstile` or `hcaptcha` to match.

Supabase Auth's own rate limits also apply to sign-in, signup, resend and password recovery. Review **Authentication → Rate Limits** before production. Do not rely on CAPTCHA alone as a rate limiter.

## 6. Step 3 account flows

- `/register`: full name, unique username, email, password/confirmation, professional role, designation, hospital/clinic, city, state, optional phone, phone-sharing opt-in (default OFF), optional medical registration number and mandatory Terms/Privacy acknowledgement. The API revalidates every field; username availability is a boolean-only RPC.
- After sign-up: the page shows **Check your email** and supports resending a confirmation email. Supabase must have Confirm Email enabled.
- `/auth/callback`: exchanges the verification/recovery code, checks the server-side profile and routes admins to `/admin`, other active users to the requested allowed route (default `/portal/complete-profile`). Suspended accounts are signed out.
- `/login`: email or username + password. Username-to-email resolution happens in a server route using the server-only Supabase secret; the email is never returned to the browser. Login chooses `/admin` or `/portal` based on the database admin flag.
- `/forgot-password` and `/reset-password`: generic reset-request response prevents account enumeration; the new password is accepted only with the verified recovery session.
- `/portal` and every nested portal route are protected by a server layout. Visitors go to `/login`; suspended users are signed out; admins are routed to the Admin Console. `/admin` checks admin status server-side and denies non-admins.
- `/portal/complete-profile`: optional after email verification. The user can skip and finish later.
- `/portal/profile`: edit name, designation, hospital/clinic, city, state, phone and phone-sharing preference; change email with re-verification; upload/remove a private profile photo; or delete the account.
- Avatars: maximum 2 MB, JPG/PNG/WebP only; server verifies the actual decoded image, creates a square WebP from the uploaded image and strips metadata by re-encoding. Files are stored at `<user-uuid>/<random-file>.webp` in the private `avatars` bucket. The server action writes/removes the files using the server-only client; a same-origin authenticated route serves the active avatar only to a signed-in, email-confirmed, non-suspended portal user.
- Account deletion removes Auth and cascaded profile/private records, removes the avatar, and leaves existing post/comment authors null so later discussion cards can display **Deleted user**.
- `/terms` and `/privacy` are editable placeholders. Replace them with final legal text before collecting real user data. Privacy X-ray text follows `MODEL_MODE`.

### First administrator

Do not run `supabase/make_first_admin.sql` until your own account exists and its email has been confirmed. Replace the marked email placeholder and execute the SQL manually. The first-admin script is a one-time bootstrap; it must not be exposed in the website.

### SQL security tests

After you create test accounts, fill the user UUID placeholders in `supabase/tests.sql` and run it in SQL Editor. It tests that a normal user cannot set `is_admin`, a non-doctor cannot call model metrics, and an anonymous visitor cannot read portal posts. Each test rolls back its changes.

## 7. Important security boundaries

- RLS is the database permission boundary; hidden links and client-side checks are not authorization.
- The Supabase secret/service-role key is server-only and bypasses RLS. Only `src/lib/supabase/admin.ts` and server-only actions/routes may use it.
- `profile_private` has column-level grants: normal authenticated Data API users can select only `id`, `email` and `phone`; registration numbers are available only to future server-side admin operations.
- Profile role, username, verification status, admin flag and suspended flag cannot be self-edited.
- Medical registration numbers are never displayed in the user's profile UI.
- Suspended users cannot access portal/admin routes or perform profile actions through the provided server actions.
- Do not submit patient names, patient photos, phone numbers or record numbers.
- The X-ray image is never sent or saved in Teachable Machine mode. The privacy page reads `MODEL_MODE` so it does not claim browser-only processing in API mode.
- Profile photo metadata stripping is performed by Sharp re-encoding; source metadata is not preserved.

## 8. Current implementation boundary

Steps 1–8 provide the foundation, Supabase schema, authentication, public website, browser classifier, discussions, performance reviews, reports and notifications. Step 9 adds the complete server-guarded Admin Console and Knowledge Hub. The optional API/custom ML model, advanced animations, final security/testing and deployment remain in their planned later steps.

No medical performance numbers, fake doctors, discussions, reports, reviews or articles are seeded.

## Step 4 — Public Website

The homepage at `/` now contains the public sections in the project specification's order: Hero, How It Works, Demo Video, Interface Walkthrough, Try the AI Model, Supported Diseases and Limitations, FAQ, Medical Disclaimer, About Us, the two Doctors' Portal teaser cards, and the shared footer.

The Hero uses a theme-token chest X-ray illustration, a reduced-motion-aware scan line, and the procedural BRAIN → LUNGS → HEART network canvas implemented in Step 10. The canvas reads theme CSS variables, adapts particle density, pauses outside the viewport and uses a static brain outline for reduced-motion preferences. The demo player reads `DEMO_VIDEO_URL` from the central server-side configuration and supports YouTube, Vimeo and direct MP4 URLs. With an empty setting it displays “Demo video coming soon”. The reusable browser-based Teachable Machine classifier is implemented in `ModelClassifier.tsx` and is also available in the Doctors’ Portal.

English and Hindi include the full homepage strings. Other language dictionaries include translated homepage section headings and principal buttons; explanatory paragraphs fall back to English pending native-speaker review. The homepage uses the existing theme CSS variables and language provider.

Run locally:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`. Test the page in both light and dark mode, test the language dropdown, select all three Interface Walkthrough examples, and try `DEMO_VIDEO_URL` with an empty value and a valid YouTube, Vimeo or MP4 URL.


## Step 5 — Browser-based ML Classifier

The `ModelClassifier` component is now shared by the homepage and `/portal/scan`. It receives only public classifier settings from the server-only central configuration. TensorFlow.js 1.3.1 and `@teachablemachine/image` 0.8.3 are loaded dynamically in the browser, in order, with shared script-load promises to avoid duplicate loading. The model loads `model.json` and `metadata.json`; the metadata labels remain unchanged in the result UI. Admins see a configuration warning on `/admin` if the model metadata labels differ from Normal, Pneumonia, Tuberculosis and COVID-19, or cannot be checked.

Images are accepted only as JPEG/PNG with matching file signatures, validated against `MAX_XRAY_IMAGE_MB`, previewed using a local object URL and analyzed with `model.predict()` in the browser. No image upload endpoint is called and the image is never written to Supabase or another service. The selected image is revoked from the object URL when replaced or when the component unmounts. The X-ray upload size must be selected by the project owner in `MAX_XRAY_IMAGE_MB`; without that value, uploads stay disabled.

The results show the top class, model confidence (not accuracy), probability per metadata label, the low-confidence warning under `LOW_CONFIDENCE_THRESHOLD`, the fixed screening disclaimer and the post-screening checklist. A browser-generated PDF contains only predicted class, probability per class, date/time and the fixed disclaimer. The exported callback shape is `{ scanId, predictedClass, confidence, probabilities }` for the Step 7 doctor-review form.

At Step 5, `teachable` remained the default and API mode was not yet connected. Step 12 adds the optional FastAPI service. Set `MODEL_MODE=api` and `API_MODEL_URL` to the HTTPS base origin of a deployed service (not `/predict`). The browser first checks `/health`; Analyze remains disabled unless the model is loaded. When connected, the image is sent over HTTPS and processed in memory by the inference application without saving the image. The host may still process connection metadata. Keep `MODEL_MODE=teachable` to continue running the Teachable Machine model entirely in the browser.

Install the added PDF dependency and run the app:

```powershell
npm install
npm run dev
```

See [`docs/STEP_5_TEST_PLAN.md`](docs/STEP_5_TEST_PLAN.md) for the no-model-URL, wrong-URL, invalid-file, normal-X-ray, low-confidence, privacy, PDF and admin-label checks. The project document records that the current model has previously classified a normal X-ray as Tuberculosis; this prototype is not clinically validated and its output must not be used as a diagnosis or to make patient-care decisions.


## Step 6 — Doctors' Portal and Discussions

The Doctors' Portal retains the shared sidebar/top bar, account menu, role and verification labels, language selector, theme toggle, Back to website link and Logout. Model Performance is shown in the portal navigation only to verified doctors. The notification bell is a Step 8 placeholder.

`/portal/discussions` reads visible posts, comments, author-safe profile fields, the current user's confirmation/Helpful actions and aggregate trending data from Supabase. It supports post creation, one-level replies, one Confirm Observation and Helpful action per user/post, reports, own-content deletion, search, category filters, Trending/Most Recent/Most Upvoted/Most Commented/Most Confirmed sorting, and the required empty state. The existing database triggers update counts, auto-pin posts at five confirmations and notify users. `/portal/my-posts` shows only the signed-in user's posts. No sample posts, comments, doctors or trend values are seeded.

Run the new SQL file `supabase/migrations/010_discussion_trending_and_privacy_hardening.sql` after migrations 001–009. It adds a role-checked aggregate-only `get_discussion_trending()` RPC, strengthens database-side patient-data checks and tightens suspended-user discussion access.

Patient-data heuristics run in the browser (`src/lib/discussions/privacy.ts`), again in server actions (`src/app/actions/discussions.ts`), and in database triggers. They flag phone-number patterns, email addresses, long digit strings, hospital record numbers and common patient-name disclosure phrases. These checks are intentionally conservative and are not a guarantee that all identifiable information can be detected.

Tests:

```powershell
npm run test:privacy
```

Also run `supabase/tests_discussion_privacy.sql` in the Supabase SQL Editor after migration 010. That script verifies the server-side detector and the posts/comments trigger presence without inserting any sample rows. The existing `supabase/tests.sql` remains available for the role/RLS tests from Step 2.


## Step 7 — Scan and Review + Model Performance

The shared browser classifier now supports a doctor-review slot on both `/portal/scan` and the public homepage. The slot is rendered only for an active, email-confirmed, verified doctor. Nurses and unverified healthcare professionals can still scan but cannot submit counted reviews. The server action rechecks the doctor role and the `scan_reviews` RLS policy independently enforces it. A unique `scan_id` permits one review per scan; doctors cannot edit a submitted review. Only the scan ID, predicted class, model confidence, doctor-confirmed class, doctor ID and timestamp are stored. No X-ray, probability map or patient information is sent to the database.

The review form includes the four model classes and `Other / not supported`; choosing Other exposes the **Report this in Discussions** link. The review form is available below a result on the public homepage only for a logged-in verified doctor.

`/portal/performance` and `/admin/performance` use the existing role-checked `get_model_metrics(from_date)` PostgreSQL RPC. The server checks that the caller is a verified doctor or admin before calling it; the RPC also checks roles and returns aggregates only. The dashboard includes date filters, overall accuracy, per-class precision/recall/F1, macro averages, case counts and sample sizes, the Other counter, the 30-review and 10-per-class minimums, N/A handling, the Recharts bar chart with sample-size tooltips, the permanent limitation note and the metric explainer. It does not display a confusion matrix or hard-coded performance values. Non-permitted portal users see the exact message: “Model performance is available to verified doctors only.”

The fictional 43-review formula fixture is isolated in `src/lib/performance/metrics-core.test.mjs`. It is never inserted into Supabase and includes `Other / not supported` cases. The tests prove the formulas, thresholds and N/A handling. Run both privacy and performance tests with Node.js 26 LTS:

```powershell
npm install
npm test
```

No new SQL migration is required for this step if migrations 001–010 are already applied. Step 7 reuses `scan_reviews`, its unique `scan_id` constraint, the verified-doctor RLS insert policy, admin correction controls and the database RPC from earlier migrations. See [`docs/STEP_7_IMPLEMENTATION.md`](docs/STEP_7_IMPLEMENTATION.md) for the smoke-test plan and verification boundaries.

## Step 8 — Reports and Notifications

The public-facing report form and portal notification workflow are implemented in Step 8. `/portal/report` stores anonymised user-submitted error reports in `public.error_reports`; PostgreSQL assigns the `RDS-0001` reference and enforces the existing five-report-per-hour limit and patient-data trigger from migration 003. `/portal/my-reports` shows only the signed-in user's reports and human-admin-managed statuses.

The notification bell displays the recipient's unread count and recent notification dropdown. The full history at `/portal/notifications` is paginated. The bell refreshes on navigation, when opened and every 60 seconds; no realtime subscription is enabled. Existing database triggers from migration 003 generate notifications for comments, replies, Confirm Observation, report-status changes, High-Risk Blind Spots and important model limitations.

No additional migration is required after migrations 001–010. Run `supabase/tests_reports_notifications.sql` in the Supabase SQL Editor to verify the report reference sequence, privacy/rate-limit triggers, notification triggers and owner-scoped notification RLS. It inserts no application data.

Run the automated tests with:

```powershell
npm test
```

These tests include browser/server privacy checks for the new report fields and notification internal-link validation. The privacy detector is a heuristic, not a guarantee that all identifying information will be caught.


## Step 9 — Admin Console and Knowledge Hub

The Admin Console routes are protected by `requireAdminAccount()` in the server layout, and every exported Admin Server Action and every `/api/admin` handler independently checks the active admin role. Anonymous visitors are sent to login; signed-in non-admins and suspended users receive the exact `Access denied` message (HTTP 403 for API requests). Admin route coverage includes overview, reports, moderation, users, performance/review correction, blind spots, Knowledge Hub list/new/edit and audit history.

Migration `011_admin_user_directory.sql` adds `admin_list_users(...)`, a `SECURITY DEFINER` RPC that checks `app_private.is_admin()` before returning email, phone and medical registration number. Normal authenticated users still cannot select `profile_private.registration_number` directly. The migration grants protected profile update columns to authenticated callers only in combination with the pre-existing admin RLS policy and privileged-field trigger. Run migration 011 after 001–010; it inserts no data.

Admin actions (report status changes, content-report dismissal, discussion moderation, user verification/suspension/admin changes, photo removal, article create/edit/delete and review corrections) are recorded by the database mutation audit triggers from migration 003. CSV exports are audited through `write_audit_log` before the download is returned. Audit metadata records changed column names/counts, not email, phone, registration numbers or patient details. CSV cell output is protected against spreadsheet formula injection.

The overview counts, charts, blind-spot rankings, moderation queues, report tables, review records and audit history read real database records only. Empty states show `No data yet`; the Knowledge Hub starts with `No articles published yet.` Published articles are visible to active logged-in portal users, while only admins can add, edit, publish or delete them. Article bodies support a small Markdown subset rendered as React nodes; raw HTML is never injected.

After applying migrations 001–010, run `supabase/migrations/011_admin_user_directory.sql` in the Supabase SQL Editor. Then run `supabase/tests_admin_access.sql` after replacing the normal doctor UUID placeholder. Run `npm test` for the automated privacy, metrics, notification and admin-guard tests. Detailed manual URL/API checks are in [`docs/STEP_9_IMPLEMENTATION.md`](docs/STEP_9_IMPLEMENTATION.md).

## Step 10 — Animations, Motion Architecture & UI Polish

Implemented procedural BRAIN → LUNGS → HEART canvas animation, the shared 180ms/280ms motion tokens, global once-only scroll reveals, keyboard/touch focus parity, and light/dark contrast audit scripts. See [`docs/STEP_10_IMPLEMENTATION.md`](docs/STEP_10_IMPLEMENTATION.md) for the change log, verification results and browser audit checklist.

Run `npm test` to execute all project tests and the 44-pair light/dark token contrast audit.

## Step 11 — Security Review, Tests and Deployment

The Step 11 security review adds migration `012_security_hardening.sql`, strict auth redirect/origin helpers, a capability matrix shared by server guards, generic browser-safe error responses, CSV formula-injection protection, X-ray file-signature validation and owner-configured upload limits, and isolated tests for role capabilities, redirects, request origin, CSV generation and image validation. The review also confirms the service-role key is read only from a `server-only` Supabase module, all 12 public application tables retain RLS, profile privilege columns remain database-protected, the metrics RPC returns aggregates only, avatar storage remains private/server-write-only, and admin routes/actions independently check the server-side role.

Read [`docs/STEP_11_SECURITY_REVIEW.md`](docs/STEP_11_SECURITY_REVIEW.md) for findings, fixes and Vercel/Supabase deployment instructions. Use [`docs/STEP_11_MANUAL_ROLE_TESTS.md`](docs/STEP_11_MANUAL_ROLE_TESTS.md) for the visitor, pending-email, unverified clinician, verified nurse, verified doctor, admin and suspended-account matrix. For a database already migrated through Step 10 (001–011), apply only `supabase/migrations/012_security_hardening.sql`; a new project runs migrations 001–013 in order. Apply migration 013 to any database that already ran migration 012. The read-only SQL catalog checks are in `supabase/tests_security_hardening.sql`.

Run the full test suite with `npm test`, then separately run `npm run typecheck`, `npm run lint` and `npm run build`. A passing unit/static suite does not replace a live Supabase test, browser role test or deployed security review. The patient-information detector is heuristic and cannot guarantee that all contextual or arbitrary names are detected; human moderation remains necessary.


## Step 12 — Optional custom ML model and API mode

The research notebook is [`notebooks/NeuroForge_Custom_Xray_Classifier.ipynb`](notebooks/NeuroForge_Custom_Xray_Classifier.ipynb). It trains an EfficientNet-B0 transfer-learning experiment after human-reviewed cleaning and a source-qualified patient-group split. It reports only a held-out test-set evaluation; it does not create or assume any result scores. Review the dataset access/licence notes in the notebook before download or deployment. The public datasets have different usage conditions, and permission to use images does not automatically establish permission to publish derivative weights.

The optional FastAPI service is in [`ml-api/`](ml-api/). It provides `GET /health` and `POST /predict`, accepts one JPEG/PNG multipart file under `file`, enforces the owner-selected `MAX_UPLOAD_BYTES` request limit and exact `ALLOWED_ORIGINS`, retains Pillow’s built-in decompression-bomb protections, and decodes/predicts in memory without saving the image. The API does not include trained weights. Place a compatible `best_model.pt` in `ml-api/model/` only after training and confirming that the source terms allow hosting the derived weights. See [`ml-api/README.md`](ml-api/README.md) and [`ml-api/README_HF_SPACE.md`](ml-api/README_HF_SPACE.md) for local, Render and Hugging Face Docker deployment instructions.

For API website mode, set `MODEL_MODE=api` and `API_MODEL_URL=https://YOUR-INFERENCE-SERVICE-ORIGIN` in the Next.js server environment, configure the service's `ALLOWED_ORIGINS` with the exact Vercel website origin, and redeploy. The API URL is passed to the browser as a public endpoint, not as a secret. CORS is not authentication; use hosting/gateway rate limits and monitoring before exposing the endpoint widely. Apply host- or gateway-level abuse controls before exposing the inference endpoint publicly. The service itself does not implement an additional rate-limit feature because the project specification does not define one.

**Keep metrics separate:** notebook results are `HELD-OUT TEST-SET RESULTS` from the predeclared test partition. The website's Model Performance page contains `DOCTOR-CONFIRMED PLATFORM REVIEW METRICS` computed from real doctor-confirmed review rows. These are different populations and answer different questions; never combine them, substitute one for the other, or label either as clinical validation. See [`docs/STEP_12_REPORTING_GUIDE.md`](docs/STEP_12_REPORTING_GUIDE.md).

Run the API tests from the service directory:

```powershell
cd ml-api
py -3.11 -m pip install -r requirements-dev.txt
py -3.11 -m pytest -q
```

A successful unit-test run does not prove the trained model is valid. The actual prediction service will remain unavailable until a valid checkpoint is supplied and `/health` reports `model_loaded: true`.


Final audit database note: run `013_editor_supplied_article_read_time.sql` after migration 012. Article reading time is supplied by the administrator; the application does not estimate it using an assumed reading speed.


## Final PDF compliance audit

See [`docs/FINAL_AUDIT.md`](docs/FINAL_AUDIT.md) for the requirement-by-requirement status table for PDF sections 0, 4–12 and 15, the repository-wide content/secret/color scan, corrections made, verification results and owner actions still required. The audit distinguishes source-level verification from live Supabase, Vercel and browser checks that must be run in the owner’s environment.
