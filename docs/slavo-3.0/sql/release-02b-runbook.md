# Release 02B to production: runbook

For the owner, 2026-12-22. You approved migrating production so that there is one database for the site and for development. Run every SQL step yourself in the Supabase dashboard's SQL editor, which runs each pasted file as one transaction: all of it applies, or none of it does.

The whole sequence has been rehearsed on the local copy of production's schema: `scripts/db/rehearse-release-local.sh` passes. That is a local result, not a production one.

## Stabilization (23 Dec): what is left on production

**Where production stands (read-only checks, 23 Dec, [19e §2](../19e-phase-02b2-final-stabilization-report.md#2-production-evidence-23-dec)):**

- The release is live: `RC/3.0.0` (#186, `5008cb6`) was merged on 22 Dec, and the new routes answer.
- The database refuses the anon key on every email, profile and private table.
- Still open: the post-check results, migration 0600, the Stripe recovery, the auth settings and the live checks below.

Every step is yours. Claude commits, merges or deploys only when you ask. The order matters only where it says so.

### S1. Backup

Database → Backups: confirm one from today. Don't run S3 or S4 without one.

### S2. Read-only checks (send Claude the three JSON results)

1. `release-02b-postcheck.sql`: `passed` should be `true`. If only `webhook_table_closed` is `false`, S4 closes it.
2. `api-route-secret-audit.sql`: every value `false`, `0`, `[]` or `null`.
3. `release-02b-0600-preflight.sql`: `ready` should be `true`. Keep its `info` counts.
4. `release-02b-hooks-pgnet-review.sql` (added after the 23 Dec results): who can revoke on the webhook table, and whether pg_net is reachable from the API. How to read it: [19e §3](../19e-phase-02b2-final-stabilization-report.md#3-post-check-results).

**Received 23 Dec:** 0600 pre-flight ready; post-check 14 of 15, with only `webhook_table_closed: false`; audit clear except the pg_net and webhook-table permissions. Exposed schemas checked by Claude: only `public`, `storage`, `graphql_public`, so pg_net is unreachable (accepted).

**Done 23 Dec:** S4. Migration 0600 applied once; its post-check passes 9 of 9; `release-02b-postcheck.sql` passes 15 of 15 (`webhook_table_closed: true`); backfill counts unchanged; database-side reconciliation clean. **Don't run 0600 or 0200–0500 again.**

### S3. Remove `API_ROUTE_SECRET` (no rotation needed)

Nothing in `main` or `develop` reads it. Its only consumer, `pages/api/create-stripe-customer.ts`, existed only in September 2023 commits. The trigger that embedded it is gone from production (post-check `stripe_trigger_removed`). So:

1. **Vercel → Settings → Environment Variables:** delete `API_ROUTE_SECRET` from Production, Preview and Development.
2. **Vercel → Deployments:** look for deployments from 2023 that are still reachable. A 2023 build may still serve `/api/create-stripe-customer`, which creates a Stripe customer for anyone who knows the leaked value. Delete them, or turn on Deployment Protection for everything except production.
3. **Anywhere else** the same value was used (a password manager entry, another project, an old ngrok service): change it there.
4. **Don't paste the value anywhere**, including to Claude. Nothing here needs it.

### S4. Migration 0600 (done 23 Dec: author names, account deletion)

`supabase/migrations/20261223000600_stabilization.sql`. One SQL-editor run, all or nothing.

- **Author names:** posts and comments show the username, or "Community learner"; no part of an email is shown.
- **Account deletion:** deleting an account now works. An account with a live subscription is refused until the subscription is cancelled in Stripe. Billing references are archived server-side. Posts and comments stay as "Community learner", and stored copies of the email are removed.
- **Webhook table:** closes `supabase_functions.hooks` to API clients (lockdown A4).
No lockdown step is needed first: the lockdown items that production lacked (A4, the webhook table) are part of 0600. **Don't run 0200–0500, the backfill or `emergency-lockdown-1.sql` again.**

1. **Backup (S1).** Database → Backups: a backup from today exists. If you're on a plan with point-in-time recovery, note the time just before step 4.
2. **Pre-flight again,** straight before: `release-02b-0600-preflight.sql` → `ready: true`, and `not_yet_applied: true`. If `not_yet_applied` is `false`, 0600 is already in: skip to step 5.
3. **Review (S2.4)** done. Act on what it says about exposed schemas.
4. **Run the migration.** SQL editor → new query → paste the whole of `supabase/migrations/20261223000600_stabilization.sql` → Run, once. It runs as one transaction: an error changes nothing. A `WARNING: no privileges could be revoked` means the webhook revoke didn't apply (see 19e §3); everything else did.
5. **Post-checks:** `release-02b-0600-postcheck.sql` → `passed: true`; then `release-02b-postcheck.sql` → `passed: true`, with the same `linked_after_backfill` counts as before. Send both JSON values to Claude.
6. **If a check other than `webhook_table_closed` fails:** run `supabase/rollback/20261223000600_stabilization.down.sql` and send Claude the result. The rollback keeps author names username-only and the webhook table closed, so it never reopens an exposure.
7. **Spot check:** `/porch` shows usernames or "Community learner", never part of an email.

The code works with or without 0600. Deploy and migrate in either order.

### S5. Supabase Auth

1. **Authentication → Providers → Email → "Confirm email": turn it ON.** On 23 Dec production reported `mailer_autoconfirm: true`. Anyone can then sign up with someone else's address, and no confirmation email is sent.
2. URL configuration and email templates as in R1.5 below.

### S6. Stripe: failed events from 22 Dec, then reconciliation

The webhook in this stabilization re-reads every subscription from Stripe, so resent, duplicate and out-of-order events are safe. **Deploy it before resending (S7).** The handler live now (from #186) is correct only if events arrive in order.

1. **Stripe → Developers → Webhooks → the live endpoint → filter by failed deliveries** since 22 Dec. Stripe retries automatically for about 3 days, so most failures before the 22 Dec deploy have probably been retried successfully already. Note how many are still failing.
2. Resend each still-failing event, oldest first. Each should now answer 200.
3. Run `stripe-reconciliation-counts.sql`. Compare `subscribed_with_subscription` with Stripe → Billing → Subscriptions (Active + Trialing + Past due). They should match, and `subscribed_without_subscription`, `subscription_without_access` and `paid_until_in_the_past` should be 0. If not, send Claude the counts (not names or emails).
4. **Keep the expiry job off.** It now does nothing unless `SUBSCRIPTION_EXPIRY_ENABLED=true`, and no Vercel cron schedules it. Enable it only after you've seen one live renewal extend `interval`, and `paid_until_in_the_past` is 0. That needs a separate approval.

### S7. Deploy the stabilization code (done 23 Dec: `224cf2c` in production)

Say "commit and deploy". Claude commits on `develop`, merges into `main` and pushes. Vercel builds and deploys. This brings:

- the order-safe webhook;
- the expiry job flag;
- the date fix (React error 418 on `/` and `/porch`);
- the username-only display text.

### S8. Live acceptance

Work through [19f](../19f-production-acceptance-checklist.md) and send the results. Claude records them in 19e §11. Part A passes when every required row passes.

## Migration 0700 (Part B): not approved yet

`supabase/migrations/20261227000700_mastery_progression.sql`: the learning goal, repeat-safe plan saving, stored session scripts, recall results, mastery records, the journal, the review ladder, catch-up issuing (up to 366 days after the plan's end) and the mentor review tables and functions ([21 §1 B4 and B6](../21-phase-02b2-part-b-implementation-report.md#b6-qa-beta-readiness-27-dec)). Rehearsed locally on production's schema (`scripts/db/rehearse-release-local.sh`: pre-flight, apply, post-check, rollback, re-apply); that is a local result, not a staging or production pass.

The release is **three separate approvals**. Each is yours, in this order, and each can wait for the next day. Approving one doesn't approve the next.

| Step | What changes | Safe to stop after it? |
|---|---|---|
| **A. Migration 0700** | New tables and functions only; nothing calls them while persistence is off | Yes: the live code ignores them |
| **B. Deploy** | The B1–B6 code goes live; `/app/*` and `/api/v1/me/*` answer "not available yet" while the flag is off | Yes: learners see the unsaved preview as today |
| **C. Turn on persistence** | `LEARNING_PERSISTENCE_ENABLED=true` in Vercel → saved plans, sessions, recall, mastery, journal, mentor reviews | Turn it off again to stop; nothing saved is lost |

### A. Migration 0700 (needs: your approval of A)

1. **Backup.** Database → Backups: one from today. With point-in-time recovery, note the time just before step 3.
2. **Pre-flight:** `release-02b-0700-preflight.sql` → `ready: true`. Keep its `info` counts. If `no_0700_objects_yet` is `false`, 0700 is already in: skip to step 4.
3. **Run the migration.** SQL editor → new query → paste the whole file → Run, once. It's one transaction: an error changes nothing.
4. **Post-checks:** `release-02b-0700-postcheck.sql` → `passed: true` (it checks the mentor functions are callable by signed-in users only, `private.mentors` is closed to every API role, RLS on all five new tables, four append-only triggers and the catch-up window); then `release-02b-0600-postcheck.sql` and `release-02b-postcheck.sql` → `passed: true`. Send the three JSON values to Claude.
5. **If a 0700 check fails:** run `supabase/rollback/20261227000700_mastery_progression.down.sql` and send Claude the result. It restores the 0300/0400 functions and grants exactly and drops only 0700's objects (the mentor tables included). While persistence is off, no learner rows exist in them yet.

### B. Deploy (needs: your approval of B, and "commit and deploy")

6. Claude commits `develop`, merges into `main` and pushes; Vercel builds. The code is safe with or without 0700 while the flag is off. Check afterwards: `/start` works as before (unsaved preview), `/app/today` signed in says saving isn't switched on yet, R3's live checks still pass.

### C. Turn on persistence (needs: A done, B done, your approval of C)

7. **Content gate first.** Confirm you've accepted that every lesson is still `preview` (guided, never hard-gated) for the beta, or mark the lessons you've reviewed (a code change and deploy).
8. **Add yourself as the mentor** (SQL editor; replace the email; you can add more mentors the same way):
   ```sql
   insert into private.mentors (user_id, note)
   select id, 'owner' from auth.users where email = 'you@example.com'
   on conflict do nothing;
   select count(*) as mentors from private.mentors;
   ```
   Remove a mentor with `delete from private.mentors where user_id = (select id from auth.users where email = '…');`. Their past decisions stay, as the audit trail.
9. **Vercel → Settings → Environment Variables (Production):** `LEARNING_PERSISTENCE_ENABLED` = `true`, then redeploy the current production deployment (Vercel → Deployments → ⋯ → Redeploy) so the new value is read.
10. **Live checks with a test account you create** (not a real learner): save a plan from `/start`, open `/app/today`, play and record the session, open `/app/journey` (adaptive schedule and initial roadmap), download the PDF ("SAVED PLAN"), open `/app/mentor` as the mentor ("No open requests"). Send Claude the results.

**Recovery after persistence is on:** the rollback deletes recall, mastery, journal and mentor rows. Don't run it then; turn the flag off instead (the routes answer "not available" and nothing is lost) and send Claude the failing check.

## Release from here: coordinated deploy (Part A review, 22 Dec)

**Where production stands.** Read-only probes on 22 Dec ([19d §2](../19d-phase-02b2-part-a-readiness-report.md#2-production-as-found)) showed:
- **Database:** 0200–0400, the backfill and **0500** are applied (`porch_public` exists; emails and `profile` are closed to the public).
- **Live code:** still the old `main`, deployed in May 2026. It doesn't work with that database:
  - the **Stripe webhook** writes `profile` with the public key, which is now refused, so subscription changes are not recorded;
  - the **Porch** reads `select *` as the public role, which is now refused.

**Deploying `develop` is the fix, and it's urgent.** Stripe retries a failed live webhook for about 3 days.

**Approval needed.** Claude commits, pushes or merges only when you ask. Every SQL step below is yours.

### R1. Before the deploy (about 15 minutes, no downtime)

1. **Backup:** Database → Backups. Confirm a backup from today exists. Don't continue without one.
2. **Post-check, read-only:** run `release-02b-postcheck.sql`. Every check except `webhook_table_closed` describes the database, so they should all be `true` now. If `webhook_table_closed` is `false`, run `emergency-lockdown-1.sql`, then the post-check again. Keep the result for report 19d. If any other check is `false`, stop and send it to Claude.
3. **Optional, read-only:** `release-02b-0500-preflight.sql`. Expect `not_yet_applied: false` (0500 is in). Its `info` counts are useful:
   - accounts without a profile (they can't set a username);
   - posts that will show "Community learner";
   - accounts that share an email name.
4. **Vercel → Project → Settings** (Production and Preview unless noted):

   | Setting | Value |
   |---|---|
   | Node.js Version | 24.x (`engines` in `package.json` also pins it) |
   | `SUPABASE_SERVICE_ROLE_KEY` | set (Production). Stripe, the webhook, cancellation and the expiry job need it. |
   | `ASSESSMENT_HANDOFF_SECRET` | set, 32+ random characters |
   | `CRON_SECRET` | set (the expiry job stays **off** until renewal handling is verified) |
   | `OPENAI_API_KEY` | the **new, valid** key. The old local one was rejected, so the Vercel one may be too. |
   | `OPENAI_MODEL` | `gpt-6-luna` (optional; blank means the same) |
   | `NEXT_PUBLIC_SUPPABASE_URL`, `NEXT_PUBLIC_SUPPABASE_KEY` | production project (unchanged) |
   | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | unchanged |
   | `RATE_LIMIT_REDIS_REST_URL`, `RATE_LIMIT_REDIS_REST_TOKEN` | optional |

   No secret may have a `NEXT_PUBLIC_` name.
5. **Supabase → Authentication:**
   - **URL configuration:** Site URL `https://www.slavo.io`. Redirect allow-list: `https://www.slavo.io/auth/callback`, `https://www.slavo.io/**`, and `http://localhost:3001/**` for your dev server.
   - **Email templates** (confirm sign-up, reset password, magic link, change email, invite): link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=<type>`, where `<type>` is `signup`, `recovery`, `magiclink`, `email_change` or `invite`.
   - **GitHub provider:** its callback stays Supabase's own (`https://<project>.supabase.co/auth/v1/callback`).
6. **Rotate `API_ROUTE_SECRET`** wherever it is still configured.

### R2. Deploy (about 5 minutes)

7. Tell Claude "commit and deploy". Claude then:
   - commits `develop`;
   - merges it into `main`;
   - pushes `main`.

   Vercel builds and deploys. The build reads the production database, which is ready. If the build fails, the old deployment stays live; send Claude the build log.

### R3. Straight after (about 30 minutes)

8. **Stripe → Developers → Webhooks → your endpoint:** resend each **failed** event since the 22 Dec migrations, oldest first. Confirm each now answers 200. Then, in the SQL editor, check that the subscribers you expect are still subscribed (counts only):
   ```sql
   select count(*) filter (where is_subscribed) as subscribed, count(*) as profiles from public.profile;
   ```
9. **Live checks on www.slavo.io** (gate item 4), with two accounts, A and B:

   | # | Check | Pass when |
   |---|---|---|
   | 1 | Email sign-up, then the confirmation link | lands on `/dashboard`, signed in |
   | 2 | GitHub sign-in | lands signed in, same account on a second visit |
   | 3 | Password recovery link | lets you set a new password once; a second use fails |
   | 4 | Sign-out | signed out in every tab; back button shows nothing private |
   | 5 | An existing learner who signed in before the deploy | still signed in, no new sign-in (the session moves to the cookie) |
   | 6 | Porch: post, like, unlike, edit, delete, comment | all work; B's comment notifies A |
   | 7 | Username on the dashboard, then on a post; "Show my email" on and off | name shows; email only when on |
   | 8 | B tries to edit A's post (open A's post while signed in as B) | no edit control; a direct API call gets 403 or 404 |
   | 9 | Resources: like and comment | work |
   | 10 | Contact form | message accepted |
   | 11 | Stripe test purchase (test card, or a real purchase refunded after) | `/subscription` shows the plan; the webhook answers 200 |
   | 12 | Cancel subscription | `/subscription` shows the end date |
   | 13 | AI Mentor, signed in | an answer, not "Sorry — the mentor service had an error" |
   | 14 | `/mentor` signed out | renders (it crashed before this release) |

10. **Report:** send Claude the post-check JSON and the results of 8 and 9 (pass/fail and anything odd, no personal data). They go into report 19d §8. Part A then passes.

### If something goes wrong

- **The deploy misbehaves:** in Vercel → Deployments, promote the previous deployment. This doesn't help the Stripe webhook or the Porch, because the old code is the broken one. So fix forward with Claude rather than rolling the database back.
- **The database must go back:** `supabase/rollback/` 0500, 0400, 0300, 0200 in that order, then promote the previous deployment. This reopens every exposure in report 19b §2, so treat it as a last resort.

---

## Original sequence (22 Dec, kept for the record)

Steps 5–8 and 10 below have been done on production. The section above replaces the rest.

## Before the window

1. **Rotate `API_ROUTE_SECRET`** wherever it is still configured. The old trigger exposed it.
2. **Supabase Auth settings** (Authentication → URL configuration and Email templates):
   - redirect allow-list: `https://www.slavo.io/auth/callback` and `https://www.slavo.io/**`, plus `http://localhost:3001/**` for your dev server;
   - email templates link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=<type>`, where `<type>` is `signup`, `recovery`, `magiclink`, `email_change` or `invite`.
3. **Vercel production environment variables:** `SUPABASE_SERVICE_ROLE_KEY`, `ASSESSMENT_HANDOFF_SECRET` and `CRON_SECRET` must be set. `RATE_LIMIT_REDIS_REST_URL` and `RATE_LIMIT_REDIS_REST_TOKEN` are optional; without them each server instance limits on its own.
4. **Code ready to deploy:** `develop` merged into `main` but not yet pushed. Ask Claude to commit and push only when you reach step 9.

## In the window (about 15 minutes)

Between step 7 and step 9 the live site still runs the old code against the new database. Liking, editing posts and Stripe subscription updates fail during that gap. Stripe retries failed webhooks automatically, so a payment made in the gap is recorded once the new code is live. Keep the gap short.

5. **Backup:** Database → Backups. Confirm a backup from today exists, or take a full dump. Don't continue without one.
6. **Lockdown part A:** run `emergency-lockdown-1.sql`. It also closes the internal webhook table, which the migrations don't touch.
7. **Pre-flight:** run `release-02b-preflight.sql`. Continue only if `"ready"` is `true`. Note the `info` counts. `porch_posts_without_matching_account` is how many posts won't be linked to an account (for example, deleted accounts). They stay visible.
8. **Migrations:** run these four, in order, one at a time, and stop at the first error:
   1. `supabase/migrations/20261221000200_legacy_security_hardening.sql`
   2. `supabase/migrations/20261221000300_learning_foundation.sql`
   3. `supabase/migrations/20261221000400_auth_integration.sql`
   4. `select * from private.backfill_legacy_owners();` Keep this result.
9. **Deploy:** push `main`, which now holds `develop`, and wait for Vercel to finish the production build. The build reads the database, so it only succeeds after step 8.
10. **Author names (added 2026-12-22):** run `supabase/migrations/20261222000500_public_identity.sql`, then deploy the code that uses it (same rule: migration first, then deploy). Rollback: `supabase/rollback/20261222000500_public_identity.down.sql`.
11. **Post-check:** run `release-02b-postcheck.sql`. `"passed"` must be `true`.

## Straight after

12. **Check on www.slavo.io** (gate item 4):
    - email sign-up and the confirmation link;
    - GitHub sign-in;
    - password recovery;
    - sign-out;
    - posting, liking, commenting, and the notification it sends;
    - editing your activity;
    - the contact form;
    - a Stripe test purchase and its webhook;
    - a second account can't edit the first account's post.
13. **Local development:** `yarn dev` with your `.env` now works against production, Porch included.

## If something fails

- **A migration errors in step 8:** that file changed nothing. Stop, keep the old site running, and send Claude the error.
- **The site misbehaves after step 9:** run the rollbacks in `supabase/rollback/`, in this order: 0500, 0400, 0300, 0200. Then redeploy the previous `main` commit. Data is kept; the added columns stay, unused.
- **Lockdown:** undo it with `emergency-lockdown-1.down.sql`. You shouldn't need to.
