# Dashboard preview

## Preview checks

Run `npx vitest run src/lib/dashboard-summary.test.ts` and `npm run build`. Check both themes at mobile and desktop widths.

- A guest should reach sign-in at /dashboard/mistakes and /admin/health. A student should be redirected from /admin. A non-owner admin should be redirected from /admin/outreach.
- Use a test student with both Reading and Listening submissions. Check blank answers, skipped attempts without keys, pagination, and the link back to each review. Verify the student's own answers against the original review. The notebook uses the current key, so editing a key may change old breakdowns.
- Exam date, planner language, weekly target and reviewed question IDs use account-specific browser storage. Target band uses the existing profile action. Confirm a reload and account switch.
- The weekly plan uses up to five recent scores per Reading or Listening skill and the latest Writing check when available. Days with a result or writing report count toward the local goal. No official score prediction is made.
- Test the upload queue only with disposable papers in an isolated database. Successful files publish immediately. A rejected file does not roll back earlier successes. After an interrupted connection verify the catalogue before retrying.
- Compare downloaded online order totals with the selected range. Revenue excludes manual grants. The catalogue report previews metadata and does not check Google indexing.

## Optional features

Keep these off in shared environments. For a separate dev database, apply supabase/optional/dashboard-growth.sql after the existing application migrations, including payment_orders. Set DASHBOARD_GROWTH=1 on that preview and rebuild. Never grant the new tables to browser roles.

1. As owner, create an internal test announcement and end it. Verify the correct audience, 7-day expiry and the history entry. The newest three matching announcements appear on the student dashboard.
2. Open a campaign link in a fresh browser tab and register a test account in the same tab. Attribution uses session storage and records only the first qualifying source within 24 hours of registration. It does not track anonymous visits. Invitation links count signups, with no automatic financial or subscription rewards.
3. Confirm the owner-only aggregate view counts paid, unrefunded orders after attribution. Check that students can see only their own invite count. Review privacy disclosures and retention before enabling attribution outside testing.
4. History begins at installation. It tracks selected membership fields, test inserts/deletes and title, tier or track updates, plus announcement changes. Service writes can have an unknown actor. This is not a complete administrative audit.
5. Leave TELEGRAM_WEEKLY_SUMMARY unset during preview. Setting it to 1 adds the latest weekly report link to the existing Monday daily recommendation for opted-in recipients when a recent report and a recommendation exist. No extra cron is needed.

To disable, unset both flags and rebuild. The SQL triggers still record changes until separately disabled. Do not drop tables containing real data.
