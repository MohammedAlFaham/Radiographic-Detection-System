# NeuroForge — Step 9: Admin Console and Knowledge Hub

This step implements PDF section 9 and the Knowledge Hub from section 8.5.

## Admin routes

Every page is under `src/app/(admin)/admin/layout.tsx`, which calls `requireAdminAccount()` on the server before rendering the Admin Console. Server data loaders also call the guard. Every exported admin Server Action starts with an independent `requireAdminAccount()` check. The `/api/admin` root route, catch-all route and CSV export routes all call the same guard.

Implemented routes:

- `/admin` — real counts, reports-by-type chart, discussions-per-month chart, most-confirmed combination tags and recent audit actions. Empty chart/panel states show `No data yet`.
- `/admin/reports` — reports shown as written by users, search, status/type filters, status updates and CSV export. No AI summaries or automatic categorisation.
- `/admin/moderation` — reported-content queue with reasons/notes/report counts; approve (dismiss report), hide, delete (confirmation), pin/unpin and mark important model limitation.
- `/admin/users` — search and filters; email, phone and registration number returned by an admin-checked RPC; verify as Doctor/Nurse, remove verification, suspend/reactivate, make/remove admin and remove profile photo. Verification requests are available through the unverified filter.
- `/admin/performance` — aggregate performance dashboard plus admin-only individual doctor review table, filters, CSV export and audited correction.
- `/admin/blind-spots` — most-confirmed observations and most-reported unsupported combination tags with CSV export.
- `/admin/knowledge`, `/admin/knowledge/new`, `/admin/knowledge/[id]` — add, edit, publish, unpublish and delete articles.
- `/admin/audit` — searchable/filterable audit history with actor, action, target, timestamp and non-sensitive details.

## Audit coverage

Database mutation triggers installed by migration 003 write audit entries when an admin changes profiles/private profiles, posts, comments, content reports, error reports, scan reviews or articles. The explicit `write_audit_log` RPC records CSV exports. The UI does not copy private email/phone/registration values or patient-identifying values into audit details.

CSV export routes support `reports`, `reviews` and `blind-spots`, fetch all pages rather than relying on a single REST response limit, protect spreadsheet formula cells, and refuse to return the export if the audit RPC fails.

## Private user directory

Run `supabase/migrations/011_admin_user_directory.sql` after migrations 001–010. It adds `public.admin_list_users(...)`, which checks `app_private.is_admin()` inside a `SECURITY DEFINER` function before reading private contact data. Ordinary authenticated sessions do not receive direct SELECT permission for `profile_private.registration_number`. The existing row-level security policies and protected-profile trigger continue to restrict verification/admin/suspension changes to admins.

The migration inserts no users or sample data.

## Knowledge Hub

- Portal users must be signed in, email-confirmed and active to read published articles.
- Portal users cannot read drafts or write articles.
- Only admins can add, edit, publish/unpublish or delete articles.
- Empty portal and admin lists show the required text: `No articles published yet.`
- Article body supports simple Markdown: headings (`#`, `##`, `###`), unordered lists, bold, italic and inline code.
- Markdown is converted into React elements. No `dangerouslySetInnerHTML` is used; raw HTML is displayed as text.
- The educational note is displayed: `Educational information only. User discussions are not medical guidelines.`

## Apply the migration

If migrations 001–010 have already been applied, run only:

```text
supabase/migrations/011_admin_user_directory.sql
```

Then run `supabase/tests_admin_access.sql` in Supabase SQL Editor after replacing `REPLACE_WITH_NORMAL_DOCTOR_UUID` with an existing, email-confirmed account whose `profiles.is_admin=false` and `profiles.suspended=false`.

The SQL test inserts no sample records. It checks that the ordinary doctor cannot call the private-user directory RPC, cannot directly select the registration number, and that the admin mutation audit triggers exist.

## Test normal-doctor denial on every page

1. Make sure there is a normal, active, email-confirmed Doctor account with `is_admin=false` and `suspended=false`.
2. Sign in as that Doctor in a clean browser session. Do not use the admin account for this test.
3. Visit each route below. Each should render the exact heading `Access denied`, with no admin data:

   - `/admin`
   - `/admin/reports`
   - `/admin/moderation`
   - `/admin/users`
   - `/admin/performance`
   - `/admin/blind-spots`
   - `/admin/knowledge`
   - `/admin/knowledge/new`
   - `/admin/knowledge/00000000-0000-4000-8000-000000000000` (a non-existent article UUID is fine for this access test)
   - `/admin/audit`

4. While still signed in as that normal Doctor, open browser Developer Tools → Console and run:

```js
const paths = [
  "/api/admin",
  "/api/admin/access-check",
  "/api/admin/exports/reports",
  "/api/admin/exports/reviews",
  "/api/admin/exports/blind-spots",
];
const results = await Promise.all(paths.map(async (path) => {
  const response = await fetch(path, { credentials: "same-origin" });
  return { path, status: response.status, body: await response.text() };
}));
console.table(results);
```

   Every request should return HTTP `403` and a JSON body containing `Access denied`. The browser includes the signed-in Doctor's Supabase cookies because the requests are same-origin.

5. Test all methods on the catch-all API guard (no database operation happens because the guard rejects the Doctor first):

```js
const methods = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const results = await Promise.all(methods.map(async (method) => {
  const response = await fetch("/api/admin/access-check", {
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : "{}",
  });
  return { method, status: response.status, body: await response.text() };
}));
console.table(results);
```

   Each method should return `403 Access denied`. The explicit root API route and CSV exports are separately tested by `npm run test:admin` and require an admin guard in their source.

6. Run the source-level protection test:

```powershell
npm run test:admin
```

   It checks each exported admin Server Action for its own `requireAdminAccount()` call, verifies the admin layout and API guards, and checks that browser components do not import service-role code. Server Actions are not ordinary REST endpoints; their authorization is checked when invoked by the Next.js server.

7. If you test as an anonymous visitor instead, protected pages redirect to `/login`; API routes return HTTP `401`. The `403 Access denied` expectation above is specifically for a signed-in normal Doctor.

## Run the full automated tests

```powershell
npm install
npm test
npm run typecheck
npm run build
```

`npm test` runs the privacy, performance-formula, notification and admin authorization test suites. Also open the SQL Editor and run `supabase/tests_admin_access.sql` against your Supabase project.

No fake users, reports, posts, reviews, metrics, notifications or articles are seeded.
