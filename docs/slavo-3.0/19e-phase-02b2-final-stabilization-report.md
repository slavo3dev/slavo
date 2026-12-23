# 19e. Phase 02B.2 Part A: final production stabilization

23 Dec 2026 · branch `develop` · for the owner. Migration 0600 was applied on production by the owner on 23 Dec (results in §3). The stabilization code was deployed on 23 Dec (`224cf2c`, §11). Follows [19d](./19d-phase-02b2-part-a-readiness-report.md). The steps left for you are in the [runbook, S1–S8](./sql/release-02b-runbook.md#stabilization-23-dec-what-is-left-on-production), and the live checks are in [19f](./19f-production-acceptance-checklist.md).

## Summary

- **The release is live and the database is closed.**
  - `RC/3.0.0` (PR #186) is in production.
  - Read-only checks on 23 Dec: the new routes answer; the anon key is refused on every email, profile and private table; placement → plan → session → PDF works; `/mentor` no longer crashes.
- **Update, 23 Dec (later):** migration 0600 is on production. Its post-check passes 9 of 9, the original post-check 15 of 15 (`webhook_table_closed: true`), backfill counts are unchanged, and the database-side Stripe reconciliation is clean (§3).
- **Part A has not passed yet.** It waits on you:
  - the auth setting below;
  - removing `API_ROUTE_SECRET` and confirming the backup;
  - the Stripe recovery;
  - the live checks in 19f.
- **New blocker: email confirmation is off on production.** Supabase reports `mailer_autoconfirm: true`. Anyone can sign up with someone else's address, and no confirmation email is sent. Turning it on takes one setting (runbook S5).
- **Built and tested locally (synthetic data only):**
  - a Stripe webhook that is safe to replay and to resend, verified end to end in **Stripe test mode**, including a simulated renewal;
  - the expiry job locked behind an explicit flag;
  - migration 0600: username-only author names, working account deletion with a billing archive, and the webhook table closed;
  - the `API_ROUTE_SECRET` audit: it can be **removed** rather than rotated;
  - an incident-assessment checklist;
  - a fix for a date bug that made React report errors on `/` and `/porch` in production.
- **All local checks pass:** typecheck, lint, unit, database, smoke, integration (including Stripe test mode and a real mentor answer), the build, and the release, rollback and backup/restore rehearsals.

## 1. The 16 items

| # | Item | Status | Where |
|---|---|---|---|
| 1 | Production release and Node.js 24 | Release **verified** live. Node 24: pinned (`engines` and `.nvmrc`) but not visible from outside; the Vercel build log must confirm it. | §2, 19f row 1 |
| 2 | Owner's post-check results | **Received and passing:** 15/15 and 0600 9/9 after 0600 | §3 |
| 3 | Reconcile 0500 with production | **Done, not reapplied.** 0500 is in. 0600 changes only its views, and its pre-flight checks every dependency first. | §4 |
| 4 | Policies, ownership, public columns | **Verified:** production by anon probes; locally by the database suite and both post-checks | §5 |
| 5 | `API_ROUTE_SECRET` | **Audited.** No code uses it; remove it. Read-only audit SQL is ready. | §6 |
| 6 | Previous exposure: incident checklist | **Written** | §7 |
| 7 | Stripe: signatures, idempotency, renewals, reconciliation, 22 Dec recovery | **Built and verified in test mode.** Recovery and reconciliation steps are ready. | §8 |
| 8 | Expiry job off | **Enforced in code** (flag) and unscheduled | §8.5 |
| 9 | Account deletion | **Fixed** in 0600 (not yet on production) | §9 |
| 10 | No email-prefix author name | **Done** (0600 and the app) | §10 |
| 11 | Sign-up, GitHub, recovery, sign-out, legacy session | Local: **pass**. Production: callbacks verified; the rest is in 19f. Email confirmation is **off**. | §12 |
| 12 | Porch with two accounts | Local: **pass**. Production: 19f. | §12 |
| 13 | Cross-account access refused | Local: **pass** (API and database). Production: anon probes pass; signed-in checks in 19f. | §5, §12 |
| 14 | Free Resources, contact form, AI Mentor | Local: **pass**, with a real OpenAI answer. Production: pages render; writes in 19f. | §12 |
| 15 | Onboarding, placement, curriculum, lesson preview, PDF | **Verified on production** (read-only) and locally | §2, §12 |
| 16 | Production acceptance checklist | **Written:** [19f](./19f-production-acceptance-checklist.md) | 19f |

## 2. Production evidence (23 Dec)

Read-only checks: GET requests, anon-key reads with `limit=0` (no rows returned), and the stateless planning APIs. No sign-in, no form submission and no database write.

| Check | Result |
|---|---|
| Deployed code | `main` = `5008cb6` "RC/3.0.0 (#186)", merged 22 Dec, identical to `develop` before this work |
| `/api/porch/feed`, `/api/profile/public` | 200 and 401 (both were 404 on 22 Dec): **the new code is live** |
| Pages at 390 and 1440 px: `/`, `/porch`, `/mentor`, `/start`, `/free-resources`, `/login`, `/programs`, a lesson, Day 1 | All 200, exactly one `h1`, no "Application error", no horizontal overflow |
| Console | React error 418 (hydration mismatch) on `/` and `/porch`; fixed in code (§13). The other pages: none. |
| `/mentor` | Renders (it crashed before the release); `POST /api/answerByAi` signed out → 401 |
| Placement → plan → session → PDF | Issue 200 (7 items, no answer keys); score 200; plan preview 200, `no-store`, 9 months, versions recorded; forged handoff → 400; session 200 with no check feedback or explanations; roadmap 200 `application/pdf` (136 KB). This shows `ASSESSMENT_HANDOFF_SECRET` is set. |
| Stripe webhook | Bad signature → 400; GET → 405 |
| Expiry job | Without the cron secret → 401 |
| Auth | Bad callback and confirm links → `/login?error=link`; cross-site `POST /auth/signout` → 403 |
| Supabase Auth settings (public endpoint) | GitHub and email enabled, sign-up open, **`mailer_autoconfirm: true`** |

**Anon key against the production database** (Supabase REST, public key, `limit=0`):

| Allowed (200) | Refused (401, 42501) |
|---|---|
| `porch` (`new_id`, `like_count`), `porch_public`, `porch_comments_public`, `comments_public`, `sources` (`id`, `text`) | `porch.email`, `porch.likes`, `porch.user_id`, `porch-comments."userInfo"`, `comments."userInfo"`, `sources.email`, `sources.likes`, `profile`, `contact_messages`, `notifications`, `user_activity`, `mailcollection`, `votes`, `tasks`, `learning_times`, `questions`, `snippet`, `porch_likes`, `source_likes`, `learner_profiles`, `learning_plans`, `placements` |

`porch_public.user_id` → 400 (the column doesn't exist in the view).

## 3. Post-check results

**Received from the owner on 23 Dec, as a summary** (the JSON itself wasn't attached; the counts below aren't recorded here):

| Script | Result | Reading |
|---|---|---|
| `release-02b-0600-preflight.sql` | `ready: true`, every check true | 0600 can run; 0200–0500 stay as they are (never reapplied) |
| `release-02b-postcheck.sql` | 14 of 15 pass; only `webhook_table_closed: false` | Expected: lockdown A4 never ran on production. 0600 closes it (S4). The backfill counts (`linked_after_backfill`) are confirmed. |
| `api-route-secret-audit.sql` | No trigger, function or Vault entry uses the secret; pg_net and webhook-table permissions flagged | The table permission is the same finding as above. pg_net: see below. |

**After migration 0600 (owner, 23 Dec):**

| Script | Result |
|---|---|
| `release-02b-0600-postcheck.sql` | `passed: true`, 9 of 9 |
| `release-02b-postcheck.sql` | `passed: true`, 15 of 15; `webhook_table_closed: true`; `linked_after_backfill` unchanged |
| `stripe-reconciliation-counts.sql` | No inconsistencies (database side). The comparison with Stripe's own subscription count is part of S6. |

0600 was applied once; 0200–0500 were not reapplied.

**Exposed schemas (Claude, read-only, after 0600):** the Data API serves only `public`, `storage` and `graphql_public`. Requests for `net`, `supabase_functions`, `private` and `auth` are refused (PGRST106), so pg_net's default grants are unreachable from the API. The pg_net finding is accepted with no change. `storage` is Supabase's default; the anon key sees 0 rows in its tables.

**pg_net and the webhook table.** On Supabase, `anon` and `authenticated` get `USAGE` on the `net` schema and `EXECUTE` on `net.http_get` and `net.http_post` by default (seen locally with pg_net installed). That's reachable from the outside only if `net` or `supabase_functions` is an exposed Data API schema, or if a public security-definer function calls pg_net. `sql/release-02b-hooks-pgnet-review.sql` (read-only) answers both, and also whether the SQL-editor role can revoke on the webhook table. Run it before S4.

- If `api_exposed_schemas` lists neither `net` nor `supabase_functions`, and `public_functions_calling_pg_net` is `[]`, the pg_net grants are Supabase's defaults and not reachable. Leave them; note it in 19f.
- If either schema is exposed: remove it under Settings → API → Exposed schemas. That's a dashboard setting, no SQL needed.
- If `hooks.editor_can_revoke` is `false`: 0600 still applies, but its webhook revoke only warns. Then `webhook_table_closed` stays `false` in both post-checks. That alone isn't a reason to roll back. Close the table from the dashboard instead (Database → Webhooks → disable), or ask Supabase support.

## 4. Migration 0500 on production

- **Applied, and not reapplied.** `porch_public` exists, and its columns match 0500 exactly (`new_id, created_at, text, source, likesCount…` through the feed). Nothing in this work runs 0500 again.
- **0600 changes three things in 0500's area:**
  - it redefines the three views with `create or replace` (same columns, same types, same grants);
  - it leaves `username` and `share_email` and their check and index alone;
  - it changes the profile foreign key (§9).
- **The 0600 pre-flight** (`sql/release-02b-0600-preflight.sql`, read-only) refuses unless:
  - the database is Postgres 15, and 0200–0500 are present;
  - the `private` schema exists;
  - there is exactly one profile → `auth.users` foreign key;
  - no other public table blocks deletion;
  - all 17 legacy columns the deletion trigger cleans exist with the right types;
  - the editor may add a trigger on `auth.users`;
  - 0600 isn't already in.

  It also counts the accounts that can't be deleted yet (live subscriptions) and the authors who will show as "Community learner".
- **Rehearsed** at production's state with `scripts/db/rehearse-release-local.sh`: pre-flight ready → 0600 → pre-flight refuses → both post-checks pass → a real account deletion → rollback → re-apply. Re-running 0600 is harmless.

## 5. Database security: policies, ownership, public columns

- **Production (anon):** see §2. Every private table and every email, like-list, owner and Stripe column is refused.
- **Local, production-faithful schema (`yarn test:db`, 31 tests):**
  - anon reads only display fields;
  - every write is owner-stamped from the verified token;
  - only owners edit or delete;
  - likes are per account;
  - profiles, notifications and activity are owner-only;
  - Stripe fields are server-only;
  - learning records are isolated, and only the issuer writes them;
  - the author views publish no ids or emails and are read-only;
  - the account-deletion and billing-archive rules hold (new, §9).
- **Post-checks:** `release-02b-postcheck.sql` (15 checks) and the new `release-02b-0600-postcheck.sql` (9 checks: username-only views, profile cascade, live-subscription guard, email scrub, server-only archive, functions not callable, webhook table closed, RLS everywhere) both pass locally.
- **One gap the release didn't close: `supabase_functions.hooks`.** It closes only if lockdown A4 ran, and locally it is readable by anon until it does. 0600 now closes it either way, and its rollback never reopens it.
- **RLS is never disabled.** No step in this work disables RLS. The 0600 rollback deliberately keeps author names username-only and the webhook table closed, so it reopens nothing.

## 6. `API_ROUTE_SECRET`

- **Current code:** `main` and `develop` never read it. The local `.env` doesn't contain it.
- **History:** its only consumer was `pages/api/create-stripe-customer.ts`. That route checked `?API_ROUTE_SECRET=`, created a Stripe customer and wrote it to `profile`, and was called by the `get_stripe_customer` trigger through an ngrok tunnel. It exists only in September 2023 commits, never on `main`.
- **Copies in the database:** the trigger's arguments held the value. The trigger is dropped (post-check `stripe_trigger_removed`, run by the lockdown and the release).
- **Audit:** `sql/api-route-secret-audit.sql` (read-only, counts and object names only) looks for any trigger or function still calling HTTP or naming ngrok or the secret, webhook log rows, pg_net queued requests with an `Authorization` header, stored responses, and Vault entries. It runs locally (all clear) and is written to run whether or not pg_net or webhooks are installed.
- **Decision: remove it, don't rotate it.** Rotating means giving the secret a new value that nothing uses.
  - Remove it from Vercel (all environments).
  - Check whether any **2023 Vercel deployment** is still reachable. Those builds may still serve the old route, which creates Stripe customers for anyone who knows the leaked value. Delete them, or protect them.
  - Change the value anywhere else it was reused (runbook S3).
- **Copies that can't be cleaned:** backups taken before 22 Dec, and the database logs from when the trigger ran, still hold the old value. That doesn't matter once nothing accepts it.

## 7. The earlier exposure: incident-assessment checklist

**What was exposed, and for how long.** Until 22 Dec, the public anon key, which every visitor's browser has, could:

- **read** every profile (emails, Stripe customer and subscription ids), every contact message (name, email, message), and the emails in Porch posts, comments, like lists, activity and notifications;
- **write:** set `is_subscribed` on any account, change Stripe ids, and edit any Porch post or resource and any comment;
- **through grants, truncate any table.** PostgREST, the REST API, has no TRUNCATE operation, so a truncate would have needed SQL access the anon key doesn't give. The risk was latent rather than reachable.

The inventory showed this was the state since the tables were created; no start date is recorded. Whether anyone used it is **unknown**.

Work through this list and keep the answers with the report:

| # | Question | How to answer | Result |
|---|---|---|---|
| 1 | Did anyone mass-read profiles, contact messages or emails? | Supabase → Logs → API (edge) logs: anon-key `GET /rest/v1/profile`, `/contact_messages`, `/porch?select=*`, large `limit` or `offset` values, unfamiliar IPs or user agents. Note how far back your plan's logs go; earlier activity can't be checked. | |
| 2 | Did anyone grant themselves a subscription? | `stripe-reconciliation-counts.sql`: `subscribed_without_subscription` must be 0. Then compare `subscribed_with_subscription` with Stripe's active subscriptions. Any profile with access but no Stripe record is suspect. | |
| 3 | Were Stripe ids changed? | `stripe_customers_shared_by_two_profiles` must be 0. In Stripe, each subscribed profile's customer should be theirs (spot-check a few in the dashboard, not here). | |
| 4 | Were posts, resources or comments edited by someone else? | There's no edit history. Compare a sample of posts with the oldest backup available (Database → Backups), and ask learners to report changes. | |
| 5 | Were tables wiped? | Row counts against the 22 Dec pre-flight (90 accounts, 1,593 posts, 35 + 35 comments, 25 resources) show nothing missing since then. | |
| 6 | Was the leaked secret used? | Stripe → Customers created outside checkout; Vercel → old deployments' function logs for `/api/create-stripe-customer`. | |
| 7 | Is it fully closed now? | Post-check `passed`, 0600 post-check `passed`, the §2 probes, and `API_ROUTE_SECRET` removed. | |
| 8 | Who is affected? | The 90 accounts (emails, Stripe ids) and everyone who sent a contact message. | |
| 9 | Must anyone be told? | Some laws (for example GDPR, if any learner is in the EU) set notification duties and deadlines that depend on the risk to people. That is a legal judgement for you, or your adviser. Record the decision and the reasons, even if it is "no notification". | |
| 10 | Record | A timeline (exposure found 21 Dec; closed 22 Dec; release 22 Dec), the evidence from 1–6, the decision from 9 and who made it. | |

## 8. Stripe

### 8.1 Signature validation

- **Every request is verified** with `stripe.webhooks.constructEvent` against `STRIPE_WEBHOOK_SECRET` before anything else runs.
- **Answers:**
  - a bad, missing, tampered or stale signature gets 400 and changes nothing;
  - a missing secret now gets 500 (it used to be 400), so Stripe keeps retrying until the deployment is configured;
  - GET gets 405.
- **Logs** name the event type and outcome only: no ids, emails or amounts.
- **Verified:**
  - unit tests on the real SDK (correct, wrong secret, tampered body, empty header, a timestamp an hour old);
  - test mode end to end;
  - production (§2).

### 8.2 Idempotency and ordering (new: `lib/stripe/webhookSync.ts`)

The old handler trusted each event's payload, so a resent or late event could undo newer state. For example, an old `invoice.paid` resent after a cancellation re-granted access. Now:

- **Subscription events re-read the subscription from Stripe:** `invoice.paid`, `invoice.payment_failed`, and `customer.subscription.created`, `updated`, `deleted`, `paused` and `resumed`. They write its **current** state, so duplicates and any order converge on Stripe's truth.
- **Revocation is scoped:** a cancelled, unpaid or expired subscription switches access off **only if it is the profile's current one**. An old subscription ending can't switch off a newer one or a lifetime purchase.
- **Past due:** access is kept until the paid period ends, and only the cancellation fields change.
- **Checkout:** access is granted only when `payment_status` is `paid` (or `no_payment_required`). The user id must be a uuid, and the profile must exist (else 404).
- **Retries:** errors from Stripe or the database return 500, so Stripe retries.

There is no stored event-id table: state-sync makes one unnecessary, and it would need a migration.

### 8.3 Renewal handling

`invoice.paid` moves `interval` to the subscription's current period end.

- **Unit tests:** 19, including renewal, a duplicate, a late `invoice.paid` after cancellation, an old subscription ending while a new one is active, a scheduled cancellation, an unknown customer, and failure propagation.
- **Stripe test mode** (`tests/integration/stripe-test-mode.spec.ts`, opt-in; refuses unless the key is `sk_test_`):
  - a test clock, a customer with Stripe's test card, and a 1.00 USD monthly subscription;
  - signed events posted to the local app;
  - checkout → access until the period end;
  - the clock advanced past the period end → Stripe charges the renewal → `invoice.paid` → `interval` extended;
  - duplicates of both → no change;
  - a bad signature → 400, no change;
  - cancel → access off;
  - a late `invoice.paid` → still off;
  - account deleted → the next event gets 404;
  - the clock and the customer are deleted and the product archived afterwards.

  **Passes.** Test mode only: no live key, card or charge.

### 8.4 Reconciliation and the 22 Dec failures (runbook S6)

- **Order:** deploy this webhook **first** (S7). The live handler from #186 is correct only for events delivered in order.
- **Resend:** Stripe retries failed deliveries for about 3 days, so events that failed before the 22 Dec 22:28 deploy were probably retried successfully already. In the Dashboard, filter the live endpoint for failed deliveries since 22 Dec, then resend what is still failing, oldest first. With the new handler, order doesn't affect the result.
- **Then run `stripe-reconciliation-counts.sql`** (read-only, counts only) and compare with Stripe's subscription counts. Every mismatch category should be 0.

### 8.5 The expiry job stays off

- `GET /api/cron/expire-subscriptions` now answers **503 and changes nothing unless `SUBSCRIPTION_EXPIRY_ENABLED=true`**. It checks the flag after the cron secret, so the route says nothing to strangers.
- There is no `vercel.json`, so nothing schedules it. A unit test fails if a cron for it is ever added.
- **Turn it on only after:**
  - a live renewal has been seen extending `interval`;
  - `paid_until_in_the_past` is 0;
  - you approve.

## 9. Account deletion

**Before:**
- `profile.id` referenced `auth.users` with no delete action, so deleting **any** account with a profile failed (19 §2.1).
- Deleting the profile by hand first would have lost the Stripe ids.

**After migration 0600** (`supabase/migrations/20261223000600_stabilization.sql`):

| What | Behaviour |
|---|---|
| Live subscription (`is_subscribed` and a subscription id) | **Deletion refused** with a clear message: cancel it in Stripe first, so a deleted account is never charged again. The cancellation webhook clears it; then deletion works. |
| Billing records | Before the profile goes, its Stripe customer id, subscription id, subscribed flag, paid-until and `cancel_at` are copied to `private.deleted_account_billing`. It has no email, is server-only (no API access) and is kept for refunds, disputes and accounting. Invoices and payments themselves stay in Stripe. |
| Profile | Deleted with the account (`ON DELETE CASCADE`). |
| Learning records | Already cascade (0300). |
| Porch posts, comments, resource comments, resources | **Kept**, unlinked (`user_id` set null by their foreign keys), shown as "Community learner". |
| Copies of the email in community rows | Removed: `porch.email`, `porch-comments."userInfo"` (set to JSON null), `comments."userInfo"`, `sources.email`, notification `actor_email`, `questions.email`, `snippet.email`. The email is also taken out of the legacy `likes` arrays. |
| Private rows matched only by email | Deleted: legacy notifications to them, legacy activity, `votes`, `tasks`, `learning_times`. Rows with a `user_id` cascade on their own. |
| Likes, notifications to them, activity with a `user_id` | Cascade (0200). |
| Not touched | `contact_messages` (support correspondence, which you may need to keep) and `mailcollection` (the mailing list, with its own consent and unsubscribe). Deleting an account doesn't unsubscribe it. **Your decision:** whether a deletion request should also remove these. |

**Community content stays: a decision for you to confirm.** Posts and comments are anonymised, not deleted, so threads stay readable. The text itself may still mention the person; a learner who wants their posts gone can delete them before deleting the account (the Porch allows this), or you can delete them on request.

**Tests:**
- `yarn test:db`: a refused deletion changes nothing; deletion after cancellation removes the profile and archives billing; content is kept, unlinked and anonymous; no copy of the email is left; like counts stay right; other learners are untouched; the archive and functions are closed to the API.
- The release rehearsal deletes an account on production's schema.
- The Stripe test-mode run deletes its account after cancellation.

**A caveat while email confirmation is off (§12):** someone could create an account with another person's email. Deleting such an account would remove legacy rows stored under that email. They are minor (old activity, notifications, votes), but it is one more reason to turn confirmation on.

## 10. Author names

- **Rule:** the author's username, or **Community learner**. No part of an email is shown unless the learner turns on "Show my email".
- **Database:** 0600 redefines the three views with `author_name = username`. The 0600 post-check fails if any of them still uses `split_part`.
- **App:**
  - `lib/profile/publicIdentity.ts` drops `emailName`; `displayNameFor()` returns the username or "Community learner";
  - `/api/profile/public` answers `displayName: "Community learner"` without a username;
  - the dashboard card says so, and the empty field means "appear as Community learner".
- **Order:** the app works with or without 0600. Until 0600 is applied on production, the database still sends the email-name fallback, and the app shows whatever it sends.

## 11. Production acceptance results

*To be filled in from your results ([19f](./19f-production-acceptance-checklist.md)).*

| Item | Result |
|---|---|
| Post-check `passed` | `true`, 15 of 15 after 0600 (before: 14 of 15) |
| `api-route-secret-audit` | No consumer of the secret; webhook table closed by 0600; pg_net defaults unreachable (accepted, §3) |
| 0600 pre-flight / applied / post-check | `ready: true` / applied 23 Dec / `passed: true` (9/9) |
| Stabilization deployed | **Yes, 23 Dec.** Merge `224cf2c` pushed to `main` with the owner's approval; Vercel Production deployment "completed" (GitHub status `success`). Live: webhook `405` with `Allow: POST` (new handler); `/`, `/porch`, `/mentor`, `/start`, `/api/porch/feed` 200; no React hydration error on `/`, `/porch`, `/blog` (Los Angeles and UTC+14, 390 and 1440 px), one `h1` and no overflow on `/` and `/porch`. |
| `/blog` | Has no `h1` (found on the same check; existed before this release). Small accessibility fix, not a launch blocker. |
| `API_ROUTE_SECRET` removed; 2023 deployments handled | — |
| Email confirmation on | No: still `mailer_autoconfirm: true` (checked 23 Dec, after the results) |
| Stripe failures resent; reconciliation counts | — |
| Incident checklist (§7) completed | — |
| 19f rows 1–33 | — |

## 12. Auth, Porch, cross-account access, the other features (items 11–15)

| Feature | Local (synthetic accounts, local stack) | Production |
|---|---|---|
| Email sign-up and confirmation link, single use | Pass (integration) | **Blocked:** confirmation is off (`mailer_autoconfirm: true`), so no link is sent. Turn it on (S5), then 19f rows 8–9. |
| GitHub OAuth | Callback errors pass; the real GitHub round trip can't run locally | Callback refuses bad codes (verified). Real sign-in: 19f row 10. |
| Password recovery | Pass (single-use link) | 19f row 11 |
| Sign-out | Pass (one browser out, the other stays in; origin-checked) | Cross-site sign-out → 403 (verified). 19f row 12. |
| Legacy `localStorage` session moves to the cookie | Pass | 19f row 13 |
| Porch: post, edit, like, comment, notification, two accounts | Pass | 19f rows 14–18 |
| Cross-account: API and database | Pass: direct REST with another learner's token, CSRF, forged and conflicting credentials | Anon probes pass (§2); signed-in: 19f row 18 |
| Free Resources | Smoke pass | Renders (verified). Like and comment: 19f row 20. |
| Contact form | Smoke pass | 19f row 21 (a real write, so yours) |
| AI Mentor | Pass, including a **real** OpenAI answer (opt-in, 23 Dec, test learner) | `/mentor` renders; signed out → 401. Signed in: 19f row 23. |
| Onboarding, placement, plan, lesson, PDF | Smoke pass | **Verified** (§2) |

## 13. Found on the way: dates broke hydration on `/` and `/porch`

- **The bug:** production's console showed React error 418 on `/` and `/porch`. The server renders in UTC, but the browser formatted dates in its own time zone and locale:
  - blog dates (`lib/helpers/index.ts`): a date-only post date also showed the **previous day** to US visitors;
  - Porch post dates (`PorchDailyUpdate`);
  - the post page (`pages/porch/[id].tsx`).
- **The fix:** all three format in UTC with a fixed locale. The post page labels its time "UTC".
- **The test:** the local test server now runs in UTC like Vercel. `tests/smoke/hydration.spec.ts` loads `/`, `/porch`, `/blog` and a post page in Los Angeles and Kiritimati time with other locales. **Without the fix it fails five times; with it, it passes.**
- **Live:** production still shows the error until this is deployed (S7). Nothing breaks visibly; React re-renders the dates on the client.

## 14. Test results

All from this machine (Node 24.15.0) and the local Supabase stack (Postgres 15), with synthetic accounts. None comes from production, staging or Vercel, except §2.

| Check | Result |
|---|---|
| `yarn typecheck` | Pass |
| `yarn lint` | 0 errors, 75 warnings (none new) |
| `yarn test` | 23 files, **279 passed** (19 new Stripe webhook and expiry tests) |
| `yarn test:db` | **31 passed** (2 new: account deletion, archive access) |
| `yarn build` (against `.env`, production's database, read-only) | Pass (`public/sitemap-0.xml` restored afterwards) |
| `yarn test:smoke` | **112 passed** (8 new: hydration in two time zones), including a production build in UTC |
| `yarn test:integration` with `SLAVO_STRIPE_TEST=1` | **13 passed, 1 skipped** (the opt-in real-OpenAI check, which passed in the first run), including Stripe test mode |
| Live mentor (`SLAVO_LIVE_OPENAI=1`, real OpenAI, 1 request) | Pass (first integration run, 23 Dec) |
| `scripts/db/rehearse-release-local.sh` (with 0600 and a deletion) | Pass |
| `scripts/db/rehearse-local.sh` (0600 rolled back and re-applied) | Pass |
| `scripts/db/backup-restore-local.sh` | Pass |
| 0600 pre-flight / post-check / API audit / reconciliation SQL | Run locally: ready → applied → passed; audit clear; reconciliation runs |

## 15. Files

**New:**
- **Code:**
  - `lib/stripe/webhookSync.ts`
  - `supabase/migrations/20261223000600_stabilization.sql`
  - `supabase/rollback/20261223000600_stabilization.down.sql`
- **SQL for production** (`docs/slavo-3.0/sql/`):
  - `release-02b-0600-preflight.sql`
  - `release-02b-0600-postcheck.sql`
  - `api-route-secret-audit.sql`
  - `release-02b-hooks-pgnet-review.sql`
  - `stripe-reconciliation-counts.sql`
- **Tests:**
  - `tests/unit/stripe-webhook.test.ts`
  - `tests/integration/stripe-test-mode.spec.ts`
  - `tests/smoke/hydration.spec.ts`
- **Docs:** this report and [19f](./19f-production-acceptance-checklist.md).

**Changed:**
- **Webhook and expiry job:**
  - `pages/api/webhook.ts`
  - `pages/api/cron/expire-subscriptions.ts`
  - `lib/stripe/subscriptionPeriod.ts`
- **Author names:**
  - `lib/profile/publicIdentity.ts`
  - `pages/api/profile/public.ts`
  - `components/Profile/PublicIdentityCard.tsx`
  - `lib/porch/public.ts` (comments only)
- **Dates:**
  - `lib/helpers/index.ts`
  - `components/PorchElements/PorchDailyUpdate/index.tsx`
  - `pages/porch/[id].tsx`
- **Tests and scripts:**
  - `tests/db/security.test.ts`
  - `tests/unit/public-identity.test.ts`
  - `tests/integration/auth.spec.ts`
  - `scripts/test/local-app.mjs` (`TZ=UTC`)
  - `scripts/db/rehearse-local.sh`
  - `scripts/db/rehearse-release-local.sh`
- **Docs:**
  - the runbook (S1–S8);
  - 19d (production evidence);
  - 06, 08 and 09;
  - `docs/FEATURES.md`, `AGENTS.md`;
  - the README index.

## 16. Remaining blockers

Every item that stands between today and "Part A passes":

| # | Blocker | Severity | Who | Step |
|---|---|---|---|---|
| 1 | ~~Post-check results~~ **Done 23 Dec:** 15/15 after 0600; pg_net not reachable (`net` not exposed) | Done | — | S2 |
| 2 | **Email confirmation off** (`mailer_autoconfirm: true`): sign-up with anyone's address | **High** | You | S5 |
| 3 | `API_ROUTE_SECRET` still configured; 2023 deployments may serve the old route | High | You | S3 |
| 4 | ~~Migration 0600~~ **Applied 23 Dec**, post-check 9/9 | Done | — | S4 |
| 5 | ~~Stabilization code not deployed~~ **Deployed 23 Dec** (`224cf2c`) | Done | — | S7 |
| 6 | Failed Stripe events since 22 Dec not yet checked or resent; reconciliation not run | High | You | S6 (after S7) |
| 7 | Incident assessment (§7) not done, including the notification decision | High | You | §7 |
| 8 | Vercel settings unconfirmed: Node 24.x, env vars, no `SUBSCRIPTION_EXPIRY_ENABLED` | Required | You | 19f rows 1–2 |
| 9 | Supabase Auth URLs and templates unconfirmed | Required | You | S5 |
| 10 | Live acceptance (19f) | Required | You | S8 |
| 11 | Decisions: community content on deletion (kept, anonymised); contact messages and the mailing list on deletion | Decision | You | §9 |
| 12 | Backup before S4: you ran 0600, but a backup from that day hasn't been confirmed in writing | Required | You | S1 |
| — | Expiry job | Stays off (not a blocker) | — | §8.5 |
| — | Staging | None, by your decision; every database result is local | — | — |

## 17. Security status

- **Production database:** closed to the anon key everywhere it matters (verified). RLS is on everywhere (local post-check; production's own result pending).
- **Open on production until you act:** email confirmation off; `API_ROUTE_SECRET` in Vercel and maybe in old deployments; old 2023 deployments unverified. (Email-name fallback and the webhook table: closed by 0600 on 23 Dec.)
- **Email confirmation:** checked again on 23 Dec after the owner's results: still off (`mailer_autoconfirm: true`).
- **Secrets:** no value was printed, logged or committed. The Stripe key was checked by its prefix only (test mode), and the `.env` anon key was used only for the read-only probes.
- **Billing:** no live Stripe call, change or charge. Test mode only, cleaned up.
- **Real learners' data:** none read. Every probe used `limit=0` or public, stateless endpoints.

## 18. Owner actions, in order

1. ~~S2 and S2.4~~ (done). Confirm the S1 backup.
2. S5: turn on email confirmation; check URLs and templates.
3. S3: remove `API_ROUTE_SECRET`; handle 2023 deployments.
4. ~~S4 (migration 0600)~~: done 23 Dec, all checks pass.
5. Say "commit and deploy" (S7).
6. S6: resend still-failing Stripe events; send the reconciliation counts.
7. §7: complete the incident assessment and record the notification decision.
8. 19f: the live checks. Claude fills in §11.
9. Decide the §9 questions.
10. Approve Part B.

## 19. Next

**Stop for review.** Part A passes when §11 is filled in with passing results. Part B (the persistent learning engine: placements, plans, sessions and progress through `/api/v1/me/*`) starts only with your approval.
