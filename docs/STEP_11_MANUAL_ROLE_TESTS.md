# Step 11 — Manual Role and Authorization Test Script

Use a **separate test Supabase project** where possible. Do not promote fake/sample users or add sample clinical records to production.

## Test accounts

Create the following accounts through the real registration flow and verify their emails unless the row explicitly says otherwise:

| Alias | Auth email confirmed? | `verification_status` | `is_admin` | `suspended` |
|---|---:|---|---:|---:|
| Visitor | No session | — | — | — |
| Pending-email | No | no usable portal session | false | false |
| Unverified clinician | Yes | `unverified` | false | false |
| Verified Nurse | Yes | `verified_nurse` | false | false |
| Verified Doctor | Yes | `verified_doctor` | false | false |
| Admin | Yes | per first-admin script | true | false |
| Suspended clinician | Yes | any non-admin verification state | false | true |

The PDF's “Unverified” portal role means an **email-confirmed healthcare professional who has not been admin-verified**. It is distinct from an Auth account whose email is still unconfirmed. Test both.

Only use the Admin Console or the manual first-admin bootstrap SQL to set verification/admin status. Never use browser-side direct updates to privileged fields.

## A. Visitor (no signed-in session)

1. Open `/` — public site should load.
2. Open `/portal`, `/portal/discussions`, `/portal/scan`, `/portal/report`, `/portal/my-reports`, `/portal/notifications`, `/portal/knowledge`, `/portal/profile` and `/portal/performance` — visitor should be sent to `/login` (or see the specified sign-in gate).
3. Open every Admin page listed in section E — visitor should be sent to `/login`.
4. In DevTools Console, run `fetch('/api/admin/access-check').then(async r => ({status:r.status, body:await r.text()}))` — expect HTTP 401 and `{"error":"Access denied"}`.
5. Open a fresh browser session and try to read `public.posts`/other portal tables using the anon key in the Supabase REST API or SQL test; no portal rows should be returned and the direct read should be denied by grants/RLS.
6. Try an X-ray scan on the public homepage — browser-side classifier can run, but the visitor gets no doctor-review form.

## B. Pending-email account

1. Register a new account and do not click the verification email.
2. Attempt login with email and username — no active portal session should be established.
3. Try a stale/copy of an auth session if one exists — server account lookup and database `is_admin`/portal helpers must still reject the account because `email_confirmed_at` is null.
4. Try portal pages and `/api/admin/access-check` — login/401 behaviour, never admin or portal access.
5. Resend verification email should return the generic confirmation response and must not reveal whether another email is registered.

## C. Unverified clinician (email-confirmed, not admin-verified)

1. Sign in; `/portal` should open and the account should show “Unverified”, without a verification badge.
2. Confirm Discussions, My Posts, Scan, Report an Issue, My Reports, Notifications, Knowledge Hub and Profile are accessible.
3. Scan an X-ray; the classifier works, but no counted “Doctor's review” form is shown.
4. Open `/portal/performance` — expect the exact message: `Model performance is available to verified doctors only.`
5. Try every Admin page and `/api/admin/access-check` — expect `Access denied` / HTTP 403.
6. Create a discussion, comment, confirmation, Helpful action and an error report using anonymised test-only content; verify real database rows and notifications. Do not use actual patient data.
7. Try posting an email, phone number, long record-like digit string or phrase such as “patient name is …” — browser/server/database should reject likely identifying text.

## D. Verified Nurse

1. Sign in; portal access and “Verified Nurse” badge should work.
2. Scan an image; no counted doctor-review form should be available.
3. Open Model Performance — exact restricted message should appear.
4. Discussions, comments, confirmations, Helpful, reports, notifications and Knowledge Hub reading should work subject to normal limits and privacy checks.
5. Admin pages and admin APIs should return `Access denied` / HTTP 403.
6. Phone visibility test: if a profile owner has opted to share their phone, the verified nurse may see it on the permitted profile card; if not opted in, no phone should be returned. An unverified account must not receive it.

## E. Verified Doctor

1. Sign in; portal should show “Verified Doctor”.
2. Scan an X-ray on `/portal/scan` and the public homepage; Doctor's review form should appear after a prediction.
3. Submit a review. Confirm the database stores only scan ID, predicted class, confidence, confirmed class, doctor ID and timestamp. Confirm no image or patient fields exist in `scan_reviews`.
4. Submit a second review using the same scan ID — database unique constraint must reject it. The UI should show a safe, non-database-specific message.
5. Try a direct update/delete to your submitted review through the authenticated Data API — doctor must not be able to edit/delete it.
6. Open `/portal/performance` — metrics should be available only from real doctor-confirmed records; thresholds and the Other counter must follow the PDF.
7. Try every Admin page and admin API — expect `Access denied` / HTTP 403.
8. Try changing `is_admin`, `verification_status`, `suspended` or professional `role` through the normal profile Data API — trigger/column privileges must reject it.

## F. Admin

1. Sign in with the account promoted by `make_first_admin.sql`; the post-login redirect should open `/admin`.
2. Confirm all Admin Console pages load: `/admin`, `/admin/reports`, `/admin/moderation`, `/admin/users`, `/admin/performance`, `/admin/blind-spots`, `/admin/knowledge`, `/admin/knowledge/new`, `/admin/audit` and `/admin/knowledge/[article-id]` (use a real article id only if one exists).
3. Confirm the Manage Users directory can show email, phone and registration number only after the server-side admin guard and admin-checked RPC.
4. Verify as Doctor, Verify as Nurse, Remove verification, Suspend, Reactivate, Make admin, Remove admin and Remove photo on dedicated test accounts. Confirm an audit event is created for each admin mutation.
5. Change a report status and confirm the reporter notification is generated.
6. Moderate a test post/comment/report; confirm the relevant audit event is recorded. Do not use production patient data or real patient cases for this test.
7. Create a draft Knowledge Hub article, edit it, publish it, unpublish it, and delete it. Confirm article content is rendered as safe text/limited Markdown, and likely personal data is blocked by the DB trigger.
8. Export reports, reviews and blind spots as CSV. Confirm export audit events are present and values beginning with spreadsheet formula characters are neutralized.
9. Open `/api/admin/access-check` — expect HTTP 200. Try the admin export endpoints only in a test project to confirm successful authenticated admin access.

## G. Admin route/API denial matrix for a normal Doctor

Keep the normal verified Doctor signed in, not the admin.

### Pages

Open each manually. Every one must show `Access denied` or the app's equivalent guarded 403 page, never private admin data:

- `/admin`
- `/admin/reports`
- `/admin/moderation`
- `/admin/users`
- `/admin/performance`
- `/admin/blind-spots`
- `/admin/knowledge`
- `/admin/knowledge/new`
- `/admin/knowledge/<real-or-test-id>`
- `/admin/audit`

### API methods

Paste into Chrome DevTools Console while signed in as the normal Doctor:

```js
const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const paths = [
  '/api/admin',
  '/api/admin/access-check',
  '/api/admin/exports/reports',
  '/api/admin/exports/reviews',
  '/api/admin/exports/blind-spots'
];
const results = [];
for (const path of paths) {
  for (const method of methods) {
    const response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: method === 'GET' ? undefined : '{}'
    });
    results.push({ path, method, status: response.status, body: await response.text() });
  }
}
console.table(results);
```

Expected: each route/method is denied with HTTP 403 and `{"error":"Access denied"}`. Export endpoints are implemented as GET handlers; other methods may be denied by Next.js routing before reaching the handler, so the meaningful export test is GET. The root/catch-all API routes explicitly guard GET/POST/PUT/PATCH/DELETE.

### Server Actions

Admin mutations are Server Actions rather than public REST endpoints. Use the normal Doctor session to attempt the UI actions through any stale form/page state or by invoking the corresponding action from a local test harness. Every exported admin action must independently call `requireAdminAccount()` and return an access-denied result. `npm run test:admin` checks each exported action and the admin page/API route guards statically.

## H. Suspended account override

1. As admin, suspend the dedicated test clinician.
2. Keep the clinician's existing session open (do not sign out first).
3. Attempt to post, comment, confirm, report, change profile fields, read portal data and access `/portal`.
4. Expected: portal guard denies the suspended account; writes are rejected by server actions and DB triggers/RLS; suspended user cannot read private avatar objects through the authenticated endpoint.
5. As admin, reactivate the account and confirm access returns according to the account's original verification status.

## Test completion record

Record date, deployment URL, account alias used and result for every check. Never paste passwords, access tokens, service keys or real patient information into the test record.
