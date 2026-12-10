# NeuroForge — Final PDF Compliance Audit

**Audit baseline:** `NeuroForge_Project_Context.pdf`, Version 22 November 2026 (10 pages).  
**Project reviewed:** NeuroForge Step 12 source tree.  
**Scope:** PDF sections 0, 4, 5, 6, 7, 8, 9, 10, 11, 12 and 15, plus the requested global content/secret/style searches.

## How to read the status column

- **done** — an implementation is present in the source/database files and has a corresponding source-level or automated check where practical. This does not claim that the user's live Supabase/Vercel environment has been tested.
- **partly** — code exists, but an owner-supplied value, external service, live database, or real browser/device test is still needed.
- **missing** — not implemented.
- **different from the PDF** — the delivered implementation intentionally differs from a literal PDF instruction; the reason is recorded in the row.

## Requirement-by-requirement table

| PDF section | Requirement | Status | Implemented in / notes |
|---|---|---|---|
| 0 | Treat the PDF as product source of truth; do not silently invent people, results or data; use editable settings for unknowns. | done | `README.md`, `docs/`, `src/config/project.ts`, `.env.example`; no seed data or fabricated app records. |
| 0 | Supply complete files, exact paths, run/deploy instructions and test checklist. | done | Full source tree, `README.md`, `supabase/README.md`, `docs/STEP_11_SECURITY_REVIEW.md`, `docs/STEP_11_MANUAL_ROLE_TESTS.md`, this audit. |
| 0 | Definition of a working complete site including frontend, backend, database, security and ML integration. | partly | Source exists across `src/`, `supabase/migrations/`, `ml-api/` and `notebooks/`; live credentials, migrations, trained optional weights and deployment must still be supplied/executed by the owner. |
| 4 | Visitor, registered user, Verified Nurse, Verified Doctor and Admin capabilities/denials. | done | `src/lib/security/role-capabilities.ts`, `src/lib/admin/guard.ts`, `src/lib/supabase/account.ts`, route-group layouts, migrations `002`, `005`, `009`, `012`; tests in `src/lib/security/role-capabilities.test.ts`. |
| 4 | Visitors cannot read portal/admin data; portal and admin access are checked on the server. | done | `src/app/(portal)/portal/layout.tsx`, `src/app/(admin)/admin/layout.tsx`, `src/app/api/admin/`, `src/proxy.ts`, RLS migration `005`; admin guard tests. |
| 4 | Users cannot self-change role, verification status, admin flag or suspended flag. | done | Profile protection trigger in migrations `002` and `009`; hardening in `012`; `supabase/tests.sql`, `supabase/tests_security_hardening.sql`. |
| 4 | Suspended users cannot post, comment or report. | done | Server actions in `src/app/actions/discussions.ts` and `src/app/actions/reports.ts`; active-account role helper and RLS policies in migrations `005`, `010`, `012`. The implementation also blocks suspended accounts from protected portal access, a stricter security interpretation. |
| 5 | Sticky public navbar, project name, navigation, language/theme controls, login/register or portal action, mobile menu. | done | `src/components/layout/PublicNav.tsx`, `PublicLayoutClient.tsx`, `PublicLayout.tsx`, `src/components/shared/LanguageDropdown.tsx`, `ThemeToggle.tsx`. |
| 5 | Hero headline, chest X-ray illustration and scan line. | done | `src/components/home/HomePage.tsx`, `src/app/globals.css`, English/Hindi dictionaries. |
| 5 | Hero subtitle exactly as written in section 5. | different from the PDF | `src/i18n/dictionaries/en.ts` and `hi.ts` use cautious AI-assisted screening wording. Section 5 says “Detects …”; section 10 forbids “detects disease for you” and similar certainty. The safer wording follows the non-negotiable medical-language rule. |
| 5 | Six How It Works steps and four supported-class cards. | done | `src/components/home/HomePage.tsx`, `src/i18n/dictionaries/en.ts`, `hi.ts`. |
| 5 | Demo Video empty state and working YouTube/Vimeo/MP4 player. | partly | `HomePage.tsx`, `getVideoEmbed()` in the same file, `src/config/project.ts`; player logic exists, but `DEMO_VIDEO_URL` is intentionally empty until the owner provides a real video link. |
| 5 | Three clickable simulated walkthrough examples without percentages or numeric result claims. | done | `HomePage.tsx`, `home.walkthrough.*` strings in `src/i18n/dictionaries/en.ts` and `hi.ts`; each example is explicitly labelled simulated. |
| 5 | Model classifier section reused on the public homepage. | done | `src/components/home/ModelClassifier.tsx`, `HomePage.tsx`. |
| 5 | Supported Diseases and Limitations, FAQ, medical disclaimer in the specified order. | done | `HomePage.tsx`, `src/i18n/dictionaries/en.ts`, `hi.ts`; FAQ privacy text switches based on model mode. |
| 5 | Compact About Us with the four actual team members; no mentor, college name or logo. | partly | Team names/departments match the PDF in `HomePage.tsx`; photo placeholders are intentional and need owner-supplied photos. No college/mentor branding was found. |
| 5 | Footer with Terms, Privacy, contact email placeholder, year/team copyright and small Admin link; both teaser cards link to `/portal`. | partly | `src/components/layout/PublicLayoutClient.tsx`, `src/i18n/dictionaries/en.ts`, `HomePage.tsx`; contact email intentionally remains an owner placeholder. Both teaser destinations are `/portal`. |
| 6 | Teachable Machine model config, TensorFlow.js 1.3.1 and `@teachablemachine/image` 0.8.3 loaded only in browser, with safe failure state. | done | `src/config/project.ts`, `src/lib/classifier/teachable-machine.ts`, `src/components/home/ModelClassifier.tsx`. |
| 6 | Read labels from `metadata.json`, show them exactly, and warn admins if labels differ from expected classes. | done | `src/lib/classifier/teachable-machine.ts`, `ModelConfigurationWarning.tsx`, admin overview/layout components. |
| 6 | JPG/PNG upload, preview, Analyze, probability bars, model-confidence wording, low-confidence warning and next-steps checklist. | partly | `ModelClassifier.tsx`, `src/lib/classifier/image-validation.ts`, dictionaries. The PDF requires a size limit but gives no numeric value; `MAX_XRAY_IMAGE_MB` is blank by design and the upload controls stay disabled until the owner chooses a value. |
| 6 | Default browser mode never uploads or stores the selected X-ray; API mode updates privacy wording. | done | `ModelClassifier.tsx`, `src/config/project.ts`, `ml-api/app/main.py`, Privacy page and Step 12 docs. API mode sends the image to the model service for in-memory processing; browser mode keeps it local. |
| 6 | Download result PDF contains only predicted class, probabilities, date/time and fixed disclaimer. | done | `downloadResult()` in `src/components/home/ModelClassifier.tsx`. |
| 6 / 8.2 | Same classifier on `/portal/scan`; verified doctors receive the review slot on portal and public Home result. | done | `src/components/classifier/PortalScanPage.tsx`, `ModelClassifier.tsx`, `src/components/reviews/DoctorReviewForm.tsx`, `src/app/actions/reviews.ts`. |
| 7 | Registration fields, validation, unique username check, password strength, terms acceptance and confirmation/resend flow. | done | `src/components/auth/RegisterForm.tsx`, `src/app/api/auth/register/route.ts`, `src/app/api/auth/username-availability/route.ts`, `src/app/api/auth/resend/route.ts`, migrations `002`, `009`. Live email delivery still depends on Supabase SMTP configuration. |
| 7 | Login with email or username, password recovery/reset, logout and role redirect. | done | `src/app/api/auth/login/route.ts`, auth API routes, `src/app/auth/callback/route.ts`, `src/app/actions/account.ts`, portal/admin layouts. Username email resolution stays server-side. |
| 7 | Login attempt rate limiting and optional CAPTCHA. | partly | Supabase Auth provider-side rate limits are relied on and documented in `README.md`; the owner must review/configure **Authentication → Rate Limits** in the live project. CAPTCHA toggles and widget support are in `.env.example`, `CaptchaWidget.tsx` and `src/lib/auth-validation.ts`. |
| 7 | Optional Complete Profile flow; edit own profile and request email change with re-verification. | done | `src/app/(portal)/portal/complete-profile/page.tsx`, `ProfileCompletion.tsx`, `ProfileEditor.tsx`, `src/app/actions/account.ts`. |
| 7 | Phone visibility is opt-in and shown only to eligible verified professionals; email and registration number remain admin-only. | done | `src/app/actions/profile-card.ts`, `src/components/discussions/AuthorProfileCard.tsx`, `get_visible_phone()` in migrations `002`/`012`, `profile_private` privileges in migrations `007`/`011`. The final audit added the missing portal profile-card disclosure. |
| 7 | Private 2 MB avatar upload, JPG/PNG/WebP, own folder, server validation, square crop, metadata stripping, remove action and initials fallback. | done | `src/app/actions/account.ts`, `src/app/api/avatars/[...path]/route.ts`, `src/lib/supabase/account.ts`, migrations `006`/`008`, `ProfileEditor.tsx`. |
| 7 | Delete account removes personal data/photo; retained authored posts/comments display Deleted user. | done | `deleteAccountAction()` in `src/app/actions/account.ts`, FK behaviour in migration `001`, discussions author mapping and `DiscussionsClient.tsx`. |
| 7 | Terms and Privacy pages are editable placeholders, not a final legal review. | partly | `src/app/(public)/terms/page.tsx`, `privacy/page.tsx`; the owner must add the actual data controller, retention, processors, jurisdiction, user rights and contact information before production. |
| 8.1 | Portal sidebar/top bar, identity, role/badge, notification bell, language/theme, Back to website and Logout. | done | `src/components/layout/PortalLayout.tsx`, `PortalLayout.tsx` composition, `NotificationBell.tsx`, `PublicLayoutClient.tsx`. |
| 8.1 | Discussion banner, privacy reminder, complete post form/categories, card fields, replies, report reasons, delete-own-content and actions. | done | `src/components/discussions/DiscussionsClient.tsx`, `src/app/actions/discussions.ts`, `src/lib/discussions/queries.ts`, migrations `001`–`010`. |
| 8.1 | One Confirm Observation and Helpful per user/post; auto-pin and high-risk label at five confirmations; all sort/filter/trending options. | done | Unique constraints and triggers in migrations `001`/`003`; aggregate RPC in `010`; `DiscussionsClient.tsx`; `src/lib/discussions/queries.ts`. |
| 8.1 | Patient-data detection in browser and server; no discussion image upload. | done | `src/lib/discussions/privacy.ts`, `DiscussionsClient.tsx`, `src/app/actions/discussions.ts`, SQL triggers in migrations `003`/`010`. Detection is a heuristic and is not a guarantee against every identifier. |
| 8.1 | Exact empty state and no sample doctors/posts/comments. | done | `discussion.emptyExact` in `src/i18n/dictionaries/en.ts` and `hi.ts`; no app seed data. |
| 8.2 | Verified-doctor-only one-time review, fields stored without X-ray/patient data, Other link to Discussions. | done | `DoctorReviewForm.tsx`, `src/app/actions/reviews.ts`, migrations `001`, `005`; server and unique-scan checks. |
| 8.3 | Role-checked database metrics, all formulas, Other handling, 30/10 thresholds, N/A, sample sizes, date filters, chart and permanent note. | done | `supabase/migrations/004_metrics_and_audit_rpc.sql`, `src/lib/performance/server.ts`, `PerformanceDashboard.tsx`, `PerformanceBarChart.tsx`; isolated formula tests in `metrics-core.test.mjs`. |
| 8.4 | Report form fields, no file upload, user identity from account, personal-data blocking, RDS sequence, statuses and owner-scoped My Reports. | done | `ReportForm.tsx`, `src/app/actions/reports.ts`, `src/lib/reports/validation.ts`, `MyReportsClient.tsx`, migrations `001`/`003`. Final audit removed prediction prefill to match “Nothing is pre-filled”. |
| 8.5 | Notification triggers, unread badge/dropdown, mark read/all, full history and links to items. | done | Migration `003`, `src/app/api/notifications/route.ts`, `NotificationBell.tsx`, `NotificationHistory.tsx`, `src/lib/notifications/`. Polling occurs on navigation/open and periodically; realtime was intentionally not added. |
| 8.5 | Portal Knowledge Hub categories/search, exact empty state, safe articles and disclaimer. | done | `src/app/(portal)/portal/knowledge/`, `src/lib/knowledge/markdown.tsx`, `src/lib/admin/data.ts`, migrations `005`/`012`. Article read time is explicitly supplied by an admin after migration `013`. |
| 9 | Admin Console overview with real counts/charts/recent actions and empty states. | done | `src/app/(admin)/admin/page.tsx`, `src/lib/admin/overview.ts`, `AdminOverviewCharts.tsx`. |
| 9 | Reports, moderation queue/actions, users/private data, performance/reviews/correction, blind spots, Knowledge Hub and audit log. | done | `src/app/(admin)/admin/`, `src/lib/admin/`, `src/app/actions/admin.ts`, admin client components, migrations `003`/`004`/`005`/`011`. |
| 9 | Every Admin page/action/API is independently server-guarded; admin actions/exports are audited. | done | `src/lib/admin/guard.ts`, all admin Server Actions, `src/app/api/admin/`, admin route-group layout, audit triggers and `write_audit_log()`; `authorization.test.mjs`. |
| 9 | Admin-only access to email, phone and registration number. | done | Migration `011` admin directory RPC, migrations `007`/`009`/`012`, `src/lib/admin/data.ts`. The service-role client is server-only. |
| 10 | No seeded/fake posts, users, comments, reports, notifications, articles or performance results. | done | SQL migrations contain no seed statements; application queries use live Supabase records and exact empty states. Test fixtures are isolated in unit tests or temporary SQL test tables and are not persisted as app data. |
| 10 | Patient privacy, no college logo/name, no confusion matrix, no hard-coded clinical performance values. | done | Search of source, SQL, notebook and docs found no college identity, no confusion-matrix implementation and no app-side sample metric values. Literal colour values occur only in CSS token definitions in `src/app/globals.css`. |
| 10 | Escape user text, validate inputs, server/database enforcement, rate limits and cautious medical wording. | done | React text rendering, `src/lib/knowledge/markdown.tsx`, Zod schemas, SQL RLS/triggers and `src/lib/security/`; no affirmative claim that the tool diagnoses or is clinically accurate was found. |
| 11 | 23 languages in PDF order; English/Hindi full; other languages at least navigation/headings/buttons; RTL and Noto Sans scripts. | done | `src/i18n/languages.ts`, 23 files in `src/i18n/dictionaries/`, `LanguageProvider.tsx`, `globals.css`. Language selection persists independently from theme. Native-speaker review is still advisable as the PDF says. |
| 12 | Theme tokens, light/dark modes, no flash, common visual language, reduced motion and responsive styling. | partly | `src/app/globals.css`, `ThemeProvider.tsx`, `ThemeToggle.tsx`, shared layouts. Source contrast audit passes; real all-route browser/device checks at the required viewport widths have not been run in this environment. |
| 12 | Hero BRAIN → LUNGS → HEART procedural animation, theme sync, pointer response, pause/cleanup and reduced-motion static brain. | done | `src/components/home/HeroOrganCanvas.tsx`, `src/lib/motion/organ-geometry.ts`, `MotionEffects.tsx`, `scripts/audit-contrast.mjs`; geometry and motion tests. |
| 12 | Micro-control transition duration. | different from the PDF | The PDF says 200–350 ms; the later Step 10 prompt explicitly asked for 180 ms micro-controls and 280 ms cards/panels. `src/app/globals.css` follows that later user instruction. |
| 15 | Website installs/builds with no TypeScript, lint or console errors, desktop/mobile and both themes. | partly | Commands and tests are documented in `README.md`; 169 TS/TSX files parsed with zero syntax errors and 0 unresolved local imports. A full dependency installation, semantic `tsc`, Next production build and browser console/device checks were not completed here. |
| 15 | Registration, email verification, login, logout, reset, authorization, classifier, discussions, reports, reviews, notifications and performance work with real data. | partly | Implementation exists at the paths above. Live Supabase Auth, Storage, RLS, migrations, model URL and role test accounts still need to be exercised in the owner's project. |
| 15 | Nothing displays invented people, comments, reports, articles, case counts or percentages. | done | No application seed content or hard-coded clinical results found. The performance formula fixture is test-only and labelled as synthetic. |

## Global repository search results

| Search target | Finding | Action taken |
|---|---|---|
| Invented names / fake users | No invented public users/doctors/team members found. The four About Us names match the PDF team list. Test-only PII strings contain synthetic examples solely to test rejection. | No public names added. |
| Invented values / percentages | No hard-coded model accuracy or clinical performance result in the application. `0.70`, 30/10 review thresholds, 5/20/5 rate limits, 2 MB avatar limit, 4–20 username length and other displayed values are stated in the PDF. | Removed the notification badge's arbitrary `99+` display cap. |
| Sample posts/reports/articles | No app/DB seed data. The walkthrough is explicitly “Sample (simulated)” as requested by section 5. Synthetic review rows exist only in `src/lib/performance/metrics-core.test.mjs`; SQL privacy tests use a temporary table, not application tables. | Kept test data isolated; corrected test comments to describe temporary-table behaviour precisely. |
| College names/logos/mentor card | No matches in source, assets or docs. No image/logo asset is included in the project. | None required. |
| Confusion matrix | No implementation or rendered confusion matrix. References in README/docs state that one is excluded. | None required. |
| Hard-coded colours | Hex/RGB literals occur only in `src/app/globals.css` as light/dark CSS variable token definitions. Components and charts reference tokens / `currentColor` / `var(--...)`. | No component-level literal colors found. |
| Secrets in client code | No `SUPABASE_SERVICE_ROLE_KEY`, `sb_secret_...` or admin client imports in Client Components. The `.env.example` value is blank; `.env.local` is not included in the ZIP. | Service key remains in `src/lib/supabase/admin.ts` with `server-only`. |
| Diagnostic/accuracy claims | No affirmative statement that the tool diagnoses patients or is clinically accurate. “How accurate is it?” is the FAQ question required by section 5; its answer explains doctor-confirmed metrics and that confidence is not accuracy. “Disease detected result” appears only as a labelled simulated walkthrough example from section 5. | Kept safety disclaimers. Hero subtitle uses cautious wording because section 5 and section 10 conflict. |
| Unspecified numeric defaults | The original arbitrary X-ray upload ceiling, image pixel ceiling, API in-memory request rate and assumed article reading-speed calculation were not in the PDF. | Removed those assumed defaults. `MAX_XRAY_IMAGE_MB` and API `MAX_UPLOAD_BYTES` are owner-required settings; article reading time is editor-entered after migration 013. |

## Changes made during final audit

1. Removed predicted-class prefill from `/portal/report`; the report fields start empty, as section 8.4 says.
2. Removed three extra hero statistic cards not listed in section 5.
3. Added the missing portal author-profile disclosure for opt-in phone numbers using `get_visible_phone()`; private email and registration number are never selected.
4. Removed 1,000-row caps from portal discussion and Knowledge Hub reads; server pagination now fetches subsequent pages.
5. Removed assumed reading-time estimation (200 words/minute); article author supplies read time, enforced by migration 013.
6. Removed arbitrary X-ray/pixel/API rate defaults. Uploads remain disabled until the owner chooses an X-ray size limit.
7. Removed the notification unread count's arbitrary `99+` cap; it displays the actual unread count.
8. Removed a fixed numeric example phone number from registration/profile placeholders.
9. Corrected stale Step 8 documentation that still described prediction prefill.
10. Updated the Supabase migration guide to list migrations 001–013.

## Verification performed

- `npm test`: 68 Node tests passed (privacy, performance, notifications, admin authorization, motion, security and final-audit regression tests).
- `npm run audit:contrast` (included in `npm test`): 44 CSS token pairs passed across light and dark modes.
- TypeScript/TSX syntax-only transpilation: 169 files parsed, zero syntax errors.
- Local import resolution scan: 169 TS/JS source files scanned, zero unresolved imports.
- FastAPI tests: 9 passed using a dummy model; no medical output was evaluated.
- Notebook validator: 14 Python code cells parsed; required training/evaluation sections found.
- Python `compileall`: FastAPI app/tests compile.
- No live Supabase migration execution, real Auth/Storage/RLS account testing, Vercel production build or cross-browser/mobile visual audit was performed in this environment.

## Owner actions that cannot be invented or completed without your data/accounts

- Set `MAX_XRAY_IMAGE_MB` and (if using API mode) `MAX_UPLOAD_BYTES` to the image upload limits you choose.
- Add `DEMO_VIDEO_URL`, four approved team photos and the real contact email.
- Review/replace Terms of Service and Privacy Policy with the actual controller, legal basis, retention, processors, contact and jurisdiction details.
- Configure Supabase Auth login rate limits, production SMTP, CAPTCHA keys if enabled, redirect URLs and Site URL.
- Apply migrations 001–013 (or only the missing later migrations), bootstrap the first admin, test real roles, and deploy.
- Train the optional model only after dataset licence review, manual label review and patient-group/source leakage checks. No trained weights or test-set metrics are included.
