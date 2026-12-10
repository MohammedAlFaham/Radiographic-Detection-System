# NeuroForge — Step 7: Scan and Review + Model Performance

This step implements PDF sections 8.2 and 8.3 on top of the existing Step 5 classifier and Step 2 Supabase schema/RLS.

## Doctor review flow

- `/portal/scan` reuses the exact `ModelClassifier` component from the public homepage.
- A signed-in user can scan; only an active, email-confirmed account whose database verification status is `verified_doctor` sees the review form.
- The public homepage also renders the review form after a result, but only when the server resolves the current account as an active verified doctor.
- The form is prefilled with scan ID, predicted class and model confidence. The doctor chooses one of the four model classes or `Other / not supported`.
- If `Other / not supported` is selected, the form displays **Report this in Discussions**.
- `src/app/actions/reviews.ts` rechecks the role on the server, validates every field and inserts through the caller's Supabase session. Database RLS requires the same verified-doctor role and `doctor_id = auth.uid()`.
- The database's unique constraint on `scan_reviews.scan_id` prevents a second review for the same scan. Doctors have no update policy; admins retain the correction path and audit controls defined in the database migrations.
- Only scan ID, predicted class, model confidence, doctor-confirmed class, doctor ID (database default) and timestamp are stored. The image, probability map and patient information are not accepted by the server action.

The browser-generated scan ID is an application correlation ID, not a patient identifier. It is not derived from patient data.

## Model Performance

- `/portal/performance` and `/admin/performance` call the existing `public.get_model_metrics(from_date)` database RPC from server-only code.
- The server resolves the session and checks that the caller is an active verified doctor or an active admin before calling the RPC. The RPC independently checks the caller. The service-role key is not used.
- Everyone without permission receives the exact message: **Model performance is available to verified doctors only.** Visitors are redirected to login by the portal layout; admins use `/admin/performance`.
- Date filters: last 7 days, last 30 days, all time.
- Metrics use the existing SQL definitions from migration 004: TP, FP and FN are computed per supported class; a confirmed `Other / not supported` case is incorrect overall and is a false positive for the class the model predicted.
- Overall percentages are withheld until there are at least 30 reviews. A class with fewer than 10 doctor-confirmed cases shows **Insufficient data**. A zero denominator displays **N/A**.
- Class metrics, macro averages, class counts, sample sizes, latest review and `Other / not supported` count all come from the database RPC. There are no hard-coded result figures, no confusion matrix and no generated or seeded review data.
- The chart uses Recharts and CSS theme tokens. Tooltips display metric values and sample sizes. The permanent limitations note and plain-language metric explanations are included.

## Test-only synthetic reviews

`src/lib/performance/metrics-core.test.mjs` contains 43 fictional review rows and a pure reference implementation of the PDF formulas. The fixture exists only in the test file. The test does not connect to Supabase, insert into `scan_reviews`, or write to any application database table.

The fixture contains 30 matching reviews and 13 mismatches, including three `Other / not supported` doctor-confirmed cases. Tests assert:

- 43 total reviews, 30 correct reviews, three Other cases and overall accuracy of 0.6977.
- Other cases are counted as false positives for the predicted supported class.
- Per-class precision, recall and F1 match the PDF definitions.
- Macro averages are plain arithmetic means across classes meeting the sample minimum.
- Under 30 total reviews, percentage metrics are withheld; classes under 10 confirmed cases show **Insufficient data**.
- A zero precision denominator becomes `N/A` (represented as `null` by the RPC).

Run the tests with Node.js 26 LTS:

```powershell
npm install
npm test
```

The privacy suite from Step 6 and the isolated performance formula suite both run as part of `npm test`.

## Database migrations

No new database migration is needed for Step 7 if migrations 001–010 from previous steps have already been applied. `scan_reviews`, its unique `scan_id` constraint, the verified-doctor insert policy, the admin-only review correction policy and `get_model_metrics(from_date)` were created in earlier migrations.

If the database is not set up yet, apply the migrations in order before testing these pages. Do not add synthetic reviews to Supabase for this step.

## Local smoke test

1. Sign in as an unverified healthcare professional. Open `/portal/scan`, analyze an image, and confirm that no doctor-review form appears.
2. Repeat as a verified nurse. Scanning works; no counted-review form appears.
3. Sign in as a verified doctor. Analyze an image; confirm that the review form appears under the result on `/portal/scan` and on `/`.
4. Select each confirmation option. Select `Other / not supported` and verify the Discussions link appears.
5. Submit once, then try to submit the same scan again. The second review must be rejected. There must be no edit control.
6. Open `/portal/performance` as a nurse/unverified user and confirm the exact access message. Open it as a verified doctor and inspect the three date filters.
7. Open `/admin/performance` as an admin and confirm the same aggregate dashboard is available.
8. Before there are enough real reviews, verify that the page shows the relevant minimum-data messages rather than fabricated percentages.
9. Check both light and dark themes. Confirm that there is no confusion matrix and the permanent limitations note remains visible.

## Verification boundary

The isolated Node tests and static source checks are verified. A live Supabase submission, real model-to-review browser flow, complete Next.js production build and role testing against your own project still require your `.env.local`, applied migrations and test accounts. No claim of live deployment or live database execution is made here.
