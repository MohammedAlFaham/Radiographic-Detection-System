# Step 11 — Security Review, Tests and Deployment

This review is based on the NeuroForge Project Context PDF, especially sections 4, 7, 10 and 13. It is a source-code and migration review plus automated local tests. It is **not** a penetration test, a live Supabase certification, or a guarantee that the production deployment is secure.

## 1. Findings and fixes

| Finding in the Step 9/10 baseline | Risk / why it matters | Fix in Step 11 |
|---|---|---|
| `app_private.is_admin()` did not independently require a confirmed Auth email. | A stale or incorrectly provisioned admin profile could pass an authorization helper without satisfying the PDF's confirmed-account rule. | Migration `012_security_hardening.sql` redefines the helper to require an authenticated `auth.users` row with `email_confirmed_at`, `profiles.is_admin = true`, and `suspended = false`. |
| `app_private.is_portal_user()` did not consistently exclude suspended accounts. | A suspended account with a still-valid JWT could retain some direct Data API read capability even though the UI blocked it. | Migration 012 delegates the helper to the active, email-confirmed portal check. Server actions still check the account, and RLS remains the final boundary. |
| `get_visible_phone(user_id)` could return a caller's own phone without first verifying that the caller was active and email-confirmed. | This did not match the rule that suspended/unconfirmed users should not continue portal access with an old session. | Migration 012 returns `NULL` unless the caller is an active, email-confirmed portal account, then applies owner/admin/verified-health-professional visibility rules. |
| The owner policy on `profile_private` did not require an active account on update. | A suspended user could attempt a direct private-profile update with an existing JWT. | Migration 012 replaces the update policy with an active-account check for owners; admin access remains guarded. |
| Knowledge Hub articles did not pass through the database patient-data detector. | Admin-authored article text could accidentally contain phone/email/record-like patterns even though other user text was checked. | Migration 012 adds an articles trigger using the existing conservative database detector. |
| The service-role key was also represented as a field in the shared central config. | The config module was server-only and this was not an observed browser leak, but carrying a duplicate key increases accidental serialization/import risk. | Removed the service-role field from `src/config/project.ts`. `SUPABASE_SERVICE_ROLE_KEY` is read only by `src/lib/supabase/admin.ts`, which imports `server-only`. |
| Auth return-path validation was permissive and the callback used the request URL as the redirect base. | A poorly validated return destination or untrusted Host header can enable open redirects or unexpected redirect origins. | Added `safeInternalPath()` with an explicit allowlist (`/portal/*` and `/reset-password`), traversal/control-character rejection, and `trustedSiteOrigin()` that requires HTTPS except localhost. The callback uses configured site origin rather than `request.url`. |
| Write-origin validation accepted a missing `Origin` without a second signal. | Cross-site requests with omitted/opaque Origin could reach write endpoints in some clients. | `isSameOriginWrite()` accepts an exact Origin match, or—only when Origin is absent—`Sec-Fetch-Site: same-origin`; malformed, `null`, cross-site and unknown requests are rejected. |
| Some Auth/account failures exposed raw Supabase/provider error messages. | Provider configuration, account-state or database details could be disclosed to a browser. | Login, registration, password reset and account actions return controlled messages. Discussion database errors are mapped to a small set of safe user messages; unknown errors are generic. Admin export errors are generic. |
| CSV formula protection did not account for whitespace/control characters before formula prefixes. | A crafted field could be interpreted as a spreadsheet formula when a CSV is opened in spreadsheet software. | Centralized CSV generation in `src/lib/security/csv.ts`; it quotes and escapes fields and neutralizes formula-leading content even after leading whitespace/control characters. |
| Local X-ray validation needed a clear owner-controlled upload limit. | The PDF requires an upload-size limit but does not specify its numerical value. | The arbitrary default and custom decoded-dimension/pixel ceilings were removed in the final audit. `MAX_XRAY_IMAGE_MB` must be supplied by the project owner; Pillow/Sharp decoder safety checks remain enabled. Processing remains in the browser in Teachable Machine mode.
| Avatar upload did not stop if the preliminary lookup of the existing avatar path failed. | A second upload could leave an orphaned private object if the app could not reliably determine the previous path. | Avatar action now checks the current profile lookup before performing the replacement and retains server-side decode/re-encode/storage. |
| The database detector is heuristic rather than comprehensive. | It can detect common phones, emails, long digit strings, record-number patterns and common patient-disclosure phrases, but cannot reliably recognize every arbitrary person's name or all contextual identifiers. | Kept browser/server/database checks, extended them to articles, and documented the limitation. This is a residual risk requiring human moderation and user education, not a solved problem. |
| Supabase's built-in email sender is unsuitable for unrestricted production sign-up volume. | Its hosted test sender is rate-limited and intended for development/testing. | Deployment guide requires custom SMTP for real external users and recommends SPF, DKIM and DMARC. This is a deployment configuration task, not a code defect. |

### Controls inspected and retained

- All 12 public application tables have Row Level Security enabled by migrations 005 and later hardening migrations.
- The profile trigger blocks self-service changes to privileged role/verification/admin/suspension fields; signup metadata cannot grant an admin or verification badge.
- `get_model_metrics(from_date)` is a hardened `SECURITY DEFINER` aggregate function with an empty search path and a caller check for verified doctor/admin. It returns aggregate metrics, not review rows.
- The `avatars` bucket is private, limited to 2 MB and JPEG/PNG/WebP; direct authenticated Storage writes were removed. The server validates/decode/crops/re-encodes photos as WebP and stores them in the user's own folder.
- The Supabase service key is imported only by server-only code and is never prefixed with `NEXT_PUBLIC_`.
- React renders discussion/report/article text as text nodes; the Knowledge Hub Markdown renderer implements a restricted subset and does not inject arbitrary HTML.
- Database triggers enforce 5 posts/hour, 20 comments/hour and 5 AI error reports/hour per user with transaction-level advisory locking. Supabase Auth has its separate provider-side limits for login, sign-up, resend and recovery.
- Admin layouts, every Admin Server Action, `/api/admin`, `/api/admin/[...path]` and CSV export handlers invoke the server-side admin guard. RLS and admin-checked RPCs remain independent protections.
- No patient X-ray is uploaded/stored in Teachable Machine mode; scan reviews store only the defined review fields.

## 2. Migrations and SQL checks

For a **new** Supabase project, run migrations `001` through `012` in numerical order, one file at a time.

For a project already migrated through Step 10 (migrations `001`–`011`), run only:

`supabase/migrations/012_security_hardening.sql`

Then run the read-only catalog checks:

`supabase/tests_security_hardening.sql`

For account-specific policy checks, also run the existing `supabase/tests.sql`, `supabase/tests_admin_access.sql`, `supabase/tests_discussion_privacy.sql` and `supabase/tests_reports_notifications.sql`, replacing only their documented test-account UUID placeholders. These scripts must be run against a non-production/test project where the script explicitly creates temporary test state; do not run unreviewed data-mutating test scripts against production.

Run `supabase/make_first_admin.sql` only after your own account is registered and email-confirmed. Replace the marked email placeholder. It is a one-time manual bootstrap and refuses to run if an admin already exists.

## 3. Automated tests

Run from the project root:

```powershell
npm install
npm test
npm run typecheck
npm run lint
npm run build
```

`npm test` includes:

- Discussion/report personal-data detector tests.
- Isolated model-metric formula tests, with fictional reviews only inside the test fixture and never inserted into Supabase.
- Notification event/link tests.
- Admin guard coverage checks for layouts, Server Actions, APIs, exports and private user directory.
- Procedural organ-geometry and motion architecture tests.
- Role-capability tests for visitor, unverified, verified nurse, verified doctor, admin and suspended account states.
- Redirect allowlist and request-origin checks.
- CSV formula-injection checks.
- X-ray decoded dimension/image safety checks.
- Static checks for RLS, service-key scope, safe rendering, triggers and hardened SQL helpers.
- Light/dark CSS token contrast audit.

The Node 22 test runner may emit `ExperimentalWarning` for TypeScript type stripping and `MODULE_TYPELESS_PACKAGE_JSON` notices. Those are test-runner notices; use the PDF-specified Node LTS version for the supported development environment. They are not evidence of a browser runtime error. A successful `npm test` does not substitute for `npm run build`, a live Supabase test or a browser security test.

## 4. Vercel deployment

### A. Prepare the repository

1. Extract `neuroforge-foundation-step11.zip`.
2. Open the extracted `neuroforge-foundation` folder (the folder containing `package.json`) in VS Code.
3. Verify `.env.local` is not present in the repository. `.gitignore` excludes `.env`, `.env.*` and `.env.local` while allowing `.env.example`.
4. Run `npm install`, `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` locally.
5. This archive does not include `package-lock.json` because dependency installation could not complete in the build environment. After `npm install` succeeds on your computer, commit the generated `package-lock.json` along with the source so Vercel installs a reproducible dependency tree.
6. Commit the project to a private GitHub repository. Never commit `.env.local`, a Supabase secret key, a CAPTCHA secret or production data.

### B. Create the Vercel project

1. Sign in to <https://vercel.com>.
2. Choose **Add New → Project** and import the Git repository.
3. Select the folder containing `package.json` as the Root Directory if the repository contains a parent folder.
4. Confirm the Next.js framework preset. Keep the normal Next.js install/build defaults (`npm install` and `next build` / `npm run build`).
5. Add your environment variables under **Project → Settings → Environment Variables**. Set them for Production; add Preview/Development values separately as needed.
7. Deploy. Vercel will create a deployment URL. Add your own domain under **Project → Settings → Domains** if you have one, configure the DNS records Vercel shows, then use the final HTTPS domain as the production origin.

### C. Vercel environment variables

Use the names expected by this project:

| Variable | Production value | Visibility |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://YOUR_PROJECT_REF.supabase.co` | Public project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Current `sb_publishable_...` key (or legacy anon key) | Browser-safe, restricted by RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Current `sb_secret_...` key (or legacy service_role key) | **Server only** |
| `NEXT_PUBLIC_SITE_URL` | `https://YOUR_PRODUCTION_DOMAIN` | Public canonical origin |
| `TM_MODEL_URL` | `https://teachablemachine.withgoogle.com/models/AQqUaahRs/` | Model URL |
| `LOW_CONFIDENCE_THRESHOLD` | `0.70` | Model warning threshold |
| `MAX_XRAY_IMAGE_MB` | Required owner setting | Browser upload size limit; empty disables image selection |
| `MODEL_MODE` | `teachable` | Current browser-only integration |
| `DEMO_VIDEO_URL` | Empty until your demo is ready | Public video URL when supplied |
| `AUTH_CAPTCHA_ENABLED` | `false` until configured in Supabase | Server setting |
| `NEXT_PUBLIC_AUTH_CAPTCHA_ENABLED` | `false` until configured | Browser widget toggle |
| `NEXT_PUBLIC_AUTH_CAPTCHA_PROVIDER` | `turnstile` or `hcaptcha` | Public provider selector |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Public site key if using Turnstile | Public site key |
| `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` | Public site key if using hCaptcha | Public site key |

The CAPTCHA **secret** is configured in Supabase Authentication → Bot and Abuse Protection. Do not add it to a `NEXT_PUBLIC_` variable. `SUPABASE_SERVICE_ROLE_KEY` must remain server-only; it bypasses RLS. Vercel variables are environment-scoped; changing a variable requires a new deployment before the deployed build uses it.

For Preview deployments, use a Preview-scoped `NEXT_PUBLIC_SITE_URL` matching the preview hostname if testing auth-email redirects from Preview. Do not let an arbitrary browser-supplied Host header decide the redirect origin.

### D. Supabase production URL and email settings

In Supabase Dashboard → **Authentication → URL Configuration**:

- Set **Site URL** to the canonical production HTTPS URL, e.g. `https://YOUR_PRODUCTION_DOMAIN`.
- Add the exact production callback URL: `https://YOUR_PRODUCTION_DOMAIN/auth/callback`.
- Keep local development redirect `http://localhost:3000/**` only as needed.
- If using Vercel Preview sign-in/confirmation links, add the documented Vercel Preview wildcard scoped to your Vercel team/account slug, or explicitly add the preview hostname(s). Avoid a broad `*.vercel.app` wildcard if a narrower wildcard is available.
- Check the Auth email templates so redirects preserve Supabase's allowed `redirectTo` destination (normally use `{{ .RedirectTo }}` where the template needs the requested destination).

Under **Authentication → Providers → Email**:

- Email provider and new sign-ups enabled.
- Confirm Email enabled.
- Minimum password length `8` (as specified by PDF section 7).
- Secure email change enabled.
- Anonymous sign-ins disabled.

For production email, configure a custom SMTP provider under Supabase Auth SMTP settings. Verify the sender domain and configure SPF, DKIM and DMARC. Supabase's built-in sender is for testing and restricts recipients/rate; do not assume it will deliver production confirmations to all users.

If using CAPTCHA, enable the chosen Turnstile or hCaptcha provider in Supabase Bot and Abuse Protection, enter its secret there, and set the corresponding public site key and app toggles in Vercel. Test signup, login and resend flows after enabling it.

### E. Apply production SQL and bootstrap the admin

1. In Supabase SQL Editor, confirm migrations `001`–`012` are applied. For an existing Step 10 database, run only migration `012` now; do not replay earlier migrations.
2. Run `supabase/tests_security_hardening.sql` and the relevant earlier read-only/account-specific verification scripts.
3. Register your own account through the deployed website and click the email verification link.
4. Replace the placeholder in `supabase/make_first_admin.sql` with your exact verified signup email and run it once in SQL Editor.
5. Sign out and sign in again. Confirm the app routes you to `/admin`.
6. Create separate test accounts for normal doctor, verified nurse and verified doctor. Set verification only from the Admin Console; never edit privileged role fields through the browser.

### F. Production smoke test

After deploy, test in a private/incognito window and with each test role:

1. Homepage, light/dark mode, language switching and demo-video placeholder.
2. Registration, email verification, resend, login by email and username, logout, forgot password, reset password and email-change re-verification.
3. Visitor is denied `/portal`; non-admin gets `Access denied` on every `/admin` route and admin API; admin can access them.
4. Suspended user cannot post, comment, report or access the portal.
5. Avatar image is private and visible only to logged-in portal users; changing its URL does not expose the underlying Storage object publicly.
6. Verify a doctor can submit one review per scan; nurse/unverified cannot; performance is visible only to verified doctors/admins.
7. Create a report and confirm its database-generated `RDS-` reference; check status notifications and mark-as-read.
8. Check discussions/Knowledge Hub empty states and confirm no example content is present.
9. Check Vercel Function Logs and browser console for unexpected errors, and Supabase Logs/Security Advisor for RLS, Auth and Storage problems.
10. Check `npm run build` and Vercel build output. Do not treat successful deployment alone as proof that all role/privacy rules work.

## 5. Supabase Free plan: limits and pausing

Supabase Free is useful for development, demonstrations and a low-traffic prototype, but it is not a reliability guarantee for a live medical workflow.

- Supabase currently allows two active Free projects per organization; paused projects do not count against the active-project limit. Plan quotas can change, so check **Organization → Billing / Usage** for the live values.
- Free projects may be paused after seven days of very low database activity. Supabase sends notice before pausing. A few real requests per day may help keep a project active, but this is not a guarantee and should not be simulated with artificial traffic.
- A paused project's data and configuration are retained and the project can be resumed from the Supabase Dashboard. The documented resume window is up to one year; do not use that as a substitute for your own backups/exports.
- Monitor database size, storage, egress, Auth MAUs and email sending in the Usage/Billing page. The Free plan currently lists a 5 GB egress allowance; check the current dashboard before relying on that quota.
- The built-in email sender is rate-limited and restricted to team/authorized recipients; a production project needs custom SMTP for real users.
- If the project must remain reliably available for evaluators or users, consider a paid Supabase plan rather than depending on inactivity-based pausing. Keep separate development and production projects if possible, and never experiment with destructive migrations on the production project.
- Maintain independent exports/backups of important project data and verify restoration procedures. Do not store patient images or patient identifiers in this application.

## 6. Settings you must still supply

The PDF explicitly leaves these items for the project owner:

| Setting | What you need to do |
|---|---|
| `DEMO_VIDEO_URL` | Add your actual YouTube, Vimeo or MP4 demo link. Leave empty for “Demo video coming soon”. |
| Team photos | Supply each of the four team members' own approved profile/team photos. The current UI shows placeholders; no AI photos are generated. |
| Contact email | Replace the footer contact-email placeholder with an address you control. |
| Terms of Service | Replace the editable placeholder with your final terms. |
| Privacy Policy | Replace the editable placeholder with the real collection, use, retention and deletion details for your deployment. |
| First admin | Register and email-confirm your own account, then execute `make_first_admin.sql` with your email. |

You also need to supply deployment-specific values: Supabase Project URL, publishable key, server-only secret key, production domain, custom SMTP credentials/sender domain if sending real confirmation emails, and CAPTCHA site/secret keys only if you choose to enable CAPTCHA. The Teachable Machine URL, `0.70` threshold and `teachable` mode are configured. Choose `MAX_XRAY_IMAGE_MB` before enabling uploads; no default size has been invented.

## 7. Step 11 completion boundary

The source has automated tests and read-only SQL catalog checks, but the following still require the owner's real environment: applying migration 012, running account-specific SQL scripts, configuring SMTP/domain/Vercel, live role testing in Supabase, browser testing and production build/deployment. The medical-screening prototype must not be presented as a final diagnosis or as clinically validated.
