# Step 6 — Doctors' Portal and Discussions

## Files added or updated

- `src/components/discussions/DiscussionsClient.tsx` — Doctors' Corner composer, discussion feed, categories, search/sort, Trending panel, actions, report forms and one-level reply UI.
- `src/lib/discussions/queries.ts` — server-side Supabase reads for feed, author-safe profile details, comments, viewer action state and live trending aggregates.
- `src/lib/discussions/types.ts` — discussion DTOs and allowed categories/report reasons.
- `src/lib/discussions/privacy.ts` — shared browser/server patient-data heuristic.
- `src/lib/discussions/privacy.test.ts` — six Node tests for the browser/server validation function.
- `src/app/actions/discussions.ts` — Zod-validated server actions for posts, comments, confirmations, Helpful, reports and own-content deletion.
- `src/app/(portal)/portal/discussions/page.tsx` — live Discussions route.
- `src/app/(portal)/portal/my-posts/page.tsx` — live My Posts route.
- `src/app/(portal)/portal/performance/page.tsx` — verified-doctor-only portal guard.
- `src/components/layout/PortalLayout.tsx` — role/verification badge, Step 8 bell placeholder and verified-doctor-only Model Performance navigation.
- `src/i18n/dictionaries/*.ts` — Doctors' Corner strings (full English/Hindi; headings and primary actions in other languages).
- `supabase/migrations/010_discussion_trending_and_privacy_hardening.sql` — aggregate-only Trending RPC, privacy detector hardening and active-user discussion read/delete policies.
- `supabase/tests_discussion_privacy.sql` — database helper, trigger-function and trigger-wiring tests without persistent sample rows.

## Apply the database update

If migrations 001–009 were already applied, run only:

`supabase/migrations/010_discussion_trending_and_privacy_hardening.sql`

Then run:

`supabase/tests_discussion_privacy.sql`

The `get_discussion_trending()` RPC returns only aggregate lists: most discussed posts, most Helpful posts, most confirmed posts and frequently reported combination tags. It checks that the caller is an active, email-confirmed portal user. It does not return report authors, notes or individual report records.

## Browser/server privacy tests

Run from the repository root:

```powershell
npm run test:privacy
```

The shared function is invoked in the browser before submission and again in each server action. The database trigger is the final server-side guard. Patterns are intentionally conservative and can produce false positives; they cannot guarantee detection of every identifier.

## Discussion behaviour

- `posts` and `comments` are read from Supabase under RLS.
- Author profile lookup selects only public-safe fields: display name, username, professional role, designation, verification status and avatar path. It does not select phone, email or registration number.
- Current user's Confirm Observation and Helpful state is read from their own rows.
- New posts, comments, one-level replies and content reports are inserted by server actions using the signed-in user's Supabase session.
- Existing database triggers maintain counts, enforce the hourly limits, pin at five confirmations and generate notifications.
- Post and comment deletion is restricted by RLS to the active owner or admin; server actions additionally refuse suspended accounts.
- Search/sorting runs over the latest 1,000 visible posts returned by the page query; the Trending panel aggregates across database rows through the RPC.
- No community records or trend values are seeded.

## Manual verification checklist

1. Sign in as an email-confirmed, active healthcare professional and open `/portal/discussions`.
2. Verify the exact empty state before any posts exist.
3. Create a post with each category; confirm it appears after refresh.
4. Submit text containing an email, a phone number, an eight-plus-digit ID-like number, and `patient name is`; each must be blocked in the browser. Repeat by calling the server action or attempting a direct database insert in a test account to confirm the database trigger blocks it.
5. Add a top-level comment and one reply. Try replying to a reply through direct SQL/API; the database trigger must reject the second nesting level.
6. Click Confirm Observation and Helpful twice to verify each action toggles and counts update without duplicate rows.
7. Confirm a post with five distinct active users; it should pin, show the red High-Risk Blind Spot label, and the existing notification trigger should create alerts.
8. Report a post and comment with each available reason; a second report by the same account on the same item should be rejected by the unique constraint.
9. Verify search, all six category filters and all five sort options against the live records.
10. Open `/portal/my-posts`; verify it shows only the signed-in user's posts and the empty state when there are none.
11. Verify a suspended account cannot access portal pages or perform discussion actions; verify public/anonymous sessions cannot read discussion rows.
12. Check the page in light/dark theme and a narrow mobile viewport.
