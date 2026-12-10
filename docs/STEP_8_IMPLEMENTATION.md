# NeuroForge — Step 8: Reports and Notifications

This step completes PDF sections 8.4 and the notifications part of 8.5.

## Implemented files

- `src/app/actions/reports.ts`: validated, authenticated error-report submission. Reporter identity is taken from the signed-in Supabase session, not from form fields.
- `src/components/reports/ReportForm.tsx`: exact report fields, browser-side personal-data screening, blank initial field state and animated RDS reference confirmation.
- `src/app/(portal)/portal/report/page.tsx`: report submission page; all report fields start empty as required by PDF section 8.4.
- `src/lib/reports/queries.ts` and `src/components/reports/MyReportsClient.tsx`: real, owner-scoped report reads and status display.
- `src/app/actions/notifications.ts`: mark one notification or all notifications as read.
- `src/app/api/notifications/route.ts`: same-origin authenticated API for recent notifications and unread count.
- `src/components/notifications/NotificationBell.tsx`: dropdown, unread count and refresh on navigation plus every 60 seconds.
- `src/lib/notifications/queries.ts` and `src/components/notifications/NotificationHistory.tsx`: complete paginated notification history.
- `src/lib/notifications/types.ts`: notification event labels and safe internal-link handling.

## Database requirements

No new migration is required for notification behaviour if migrations 001–010 from Steps 2 and 6 have already been applied. Migration 003 already creates:

- RDS-0001 style report IDs from `error_report_reference_seq`.
- Five AI error reports per user per rolling hour.
- Server-side patient-data rejection on `error_reports`.
- Notifications for comments, replies, Confirm Observation, status updates and important model limitations.
- The High-Risk Blind Spot notification when confirmation count reaches five.

Notification links originally point to `/portal/discussions/<post-uuid>`. The application safely normalizes those known internal links to `/portal/discussions#<post-uuid>`, matching the discussion cards' anchor IDs. Other/unexpected paths fall back to the notifications page.

## Polling and privacy

Realtime subscriptions are intentionally not enabled. The bell refreshes on navigation, when opened, and every 60 seconds. The API only returns the current recipient's notification metadata and does not return report contents or other users' details.

Personal data is checked in the browser and server action using the shared detection helper. PostgreSQL migration 003 applies `app_private.reject_likely_patient_data()` to `error_reports` on insert/update. This remains a heuristic and cannot guarantee detection of every identifying detail.

## Run

```powershell
npm install
npm test
npm run dev
```

## SQL verification

Run `supabase/tests_reports_notifications.sql` in the Supabase SQL Editor after migrations 001–010. It checks the presence of the report reference sequence, rate-limit and privacy triggers, notification event triggers, notification RLS and notification type constraint. It inserts no application rows.

## Runtime checks

1. Submit a report with clean anonymised text. Confirm the success animation and RDS reference appear.
2. Try an email, phone number, long number or patient-name phrase in each text field. Both browser and server validation should reject it.
3. Open My Reports and verify only the current user's reports are listed with their database statuses.
4. Cause a reply/comment/confirmation event using two real test accounts; confirm the recipient's bell count and dropdown update within 60 seconds or on navigation.
5. Update a report status as an admin; the reporter should receive an `error_report_status` notification.
6. Mark one notification and then all notifications as read; confirm the unread badge reaches zero.
7. Verify the notification history pagination can navigate older entries.

Final audit correction: the classifier issue button opens the report page but does not prefill the model prediction. PDF section 8.4 says report fields must not be pre-filled or completed by AI.

No seed data or sample content is included.
