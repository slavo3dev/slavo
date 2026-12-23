# 19f. Production acceptance checklist (Phase 02B.2 Part A)

For the owner, 23 Dec 2026. Work through it on www.slavo.io after the steps in the [runbook](./sql/release-02b-runbook.md#stabilization-23-dec-what-is-left-on-production). Record pass or fail, and anything odd, without personal data. Send the results to Claude, who copies them into [19e §11](./19e-phase-02b2-final-stabilization-report.md#11-production-acceptance-results).

Part A passes when every **Required** row passes. Rows marked *Verified by Claude* were checked read-only on 23 Dec (evidence in 19e); re-check them only if something changed.

## Status (23 Dec, after migration 0600)

Passed: rows 3, 4, 5, 19, 22, 24, 32, 33 (date fix live: no React error 418 after the `224cf2c` deploy), and the database side of 27. Row 1: production is `224cf2c`; the Node 24.x build log is still yours to confirm. Open: everything else. Row 6 (email confirmation) still fails: production reports `mailer_autoconfirm: true`.

## Accounts

Use two **new** test accounts, A and B, with addresses you own (for example `you+a@…` and `you+b@…`). Don't use a real learner's account. Delete both at the end (row 30).

| # | Area | Check | Pass when | Required |
|---|---|---|---|---|
| 1 | Release | Vercel → Deployments: production is commit `5008cb6` (RC/3.0.0) or later, built with Node 24.x | Shown in the deployment's build log | Yes |
| 2 | Release | Vercel → Settings → Environment Variables (Production) | `SUPABASE_SERVICE_ROLE_KEY`, `ASSESSMENT_HANDOFF_SECRET`, `CRON_SECRET`, `OPENAI_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` set; **`API_ROUTE_SECRET` removed**; **`SUBSCRIPTION_EXPIRY_ENABLED` absent**; no secret named `NEXT_PUBLIC_*` | Yes |
| 3 | Database | `release-02b-postcheck.sql` | `"passed": true` — **Passed 23 Dec (15/15, after 0600)** | Yes |
| 4 | Database | `api-route-secret-audit.sql` | all `false`, `0`, `[]` or `null` — **Passed 23 Dec with one accepted note:** pg_net grants to `anon`/`authenticated` are Supabase defaults and unreachable, because `net` isn't an exposed schema (verified by Claude) | Yes |
| 5 | Database | after 0600 is approved and run: `release-02b-0600-postcheck.sql` | `"passed": true` — **Passed 23 Dec (9/9)** | Yes |
| 6 | Auth settings | Supabase → Authentication → Providers → Email: **Confirm email ON** | On | Yes |
| 7 | Auth settings | URL configuration and email templates as in runbook R1.5 | Match | Yes |
| 8 | Sign-up | A signs up with email and password | A confirmation email arrives; its link lands on `/dashboard`, signed in | Yes |
| 9 | Sign-up | Use the same confirmation link again | Refused (`/login?error=link`) | Yes |
| 10 | GitHub | Sign in with GitHub, sign out, sign in again | Same account both times; lands signed in | Yes |
| 11 | Recovery | "Forgot password" for A; follow the link; set a new password | Works once; the link fails a second time; the old password no longer works | Yes |
| 12 | Sign-out | Sign A out with two tabs open | Both tabs signed out; Back shows nothing private | Yes |
| 13 | Legacy session | A learner who signed in **before** 22 Dec opens the site (ask one, or use your own older session) | Still signed in, no new sign-in | Yes |
| 14 | Porch | A posts, edits, likes, unlikes and deletes an update | All work; the like count changes by one | Yes |
| 15 | Porch | B comments on A's post | Comment shows; A gets a notification | Yes |
| 16 | Names | A without a username: look at A's post signed out | Shows **Community learner**, no part of A's email (after 0600) | Yes |
| 17 | Names | A sets a username on `/dashboard`; then turns "Show my email" on, then off | Post shows the username; the email only while on | Yes |
| 18 | Isolation | Signed in as B, open A's post | No edit or delete control | Yes |
| 19 | Isolation | *Verified by Claude:* anon key can't read emails, profiles, contact messages, notifications, activity, likes or learning tables | 401/42501 — **Re-verified after 0600 (23 Dec)**; `net`, `supabase_functions`, `private` and `auth` not exposed | Yes |
| 20 | Resources | Free Resources: like and comment as A | Work; B's view shows the comment | Yes |
| 21 | Contact | Send one contact message | Accepted | Yes |
| 22 | Mentor | `/mentor` signed out — *Verified by Claude* (renders, one `h1`, no crash) | Renders | Yes |
| 23 | Mentor | A asks the mentor a question | An answer, not the error message | Yes |
| 24 | Learning | *Verified by Claude:* `/start` → placement → plan preview → today's session → PDF (API) | 200s; PDF downloads | Yes |
| 25 | Learning | A goes through `/start` in the browser and downloads the PDF | Plan preview labelled unsaved; PDF opens | Yes |
| 26 | Stripe | Failed webhook events since 22 Dec resent, oldest first (runbook S6) | Each answers 200 | Yes |
| 27 | Stripe | Reconciliation counts (runbook S6) | Stripe's active subscriptions = `is_subscribed` profiles with a subscription id — **Database side passed 23 Dec** (no inconsistencies); the comparison with Stripe's own count is still to do | Yes |
| 28 | Stripe | One purchase with a real card, refunded straight after (or Stripe test mode on a preview deployment) | `/subscription` shows the plan; the webhook answers 200 | Yes |
| 29 | Stripe | Cancel that subscription in `/subscription` | End date shows; access stays until then | Yes |
| 30 | Deletion | After 0600: cancel A's subscription immediately in Stripe, then delete A and B (Supabase → Authentication → Users) | Both delete; their posts show Community learner; `private.deleted_account_billing` has A's Stripe ids | Yes |
| 31 | Expiry job | `GET /api/cron/expire-subscriptions` with the cron secret | `503 disabled` (it must stay off) | Yes |
| 32 | Pages | *Verified by Claude:* `/`, `/porch`, `/mentor`, `/start`, `/free-resources`, `/login`, `/programs`, a lesson, Day 1 at 390 and 1440 px | One `h1`, no crash, no overflow | Yes |
| 33 | Pages | After the date fix is deployed: `/` and `/porch` show no console errors | No React error #418 | No (cosmetic) |

## Sign-off

- [ ] Every required row passes
- [ ] Results sent to Claude and recorded in 19e §11
- [ ] Owner approves Part B
