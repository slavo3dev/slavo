# 19 — Phase 02B.2 Report: Readiness Gate, Production Reconciliation and Emergency Lockdown

Date: 2026-12-21 · Branch: `develop` (uncommitted) · Base commit: `1c79975` (Phase 02B.1)

This report is for review. The complete account of the work and the production release is [19b](./19b-production-release-report.md). The Part A readiness review and the coordinated release are in [19d](./19d-phase-02b2-part-a-readiness-report.md).

- Nothing is committed, pushed or deployed.
- **No production database was changed.** The only production access was your read-only catalog inventory, run in the SQL editor; it reads no row data.
- **The readiness gate has not passed yet** (§1), so **Part B, learning persistence, was not started.**
- **Production is exposed today** (§3). A tested emergency lockdown is ready for your approval (§4).

---

## 1. Readiness gate (Part A)

**Your decision: no staging project.** We use the production database we have. Its schema is reproduced exactly, without data, on the local stack, and every test runs there. Production itself changes only in an approved release window.

| Part A item | Status |
|---|---|
| 1. Obtain and reconcile the production schema inventory | **Done.** You ran `sql/readiness-inventory-v3.sql` (v2 stopped at B9: there's no CLI migration history in production, and the editor shows only the last result). Every table, column, key, index, policy, grant and trigger was reconciled (§2). |
| 2. Validate migrations 0200–0400 against a representative schema | **Done locally, on a production-faithful schema.** Baseline 0100 now reproduces production as its catalog reports it, and the local stack runs **Postgres 15**, like production (15.1). Validation found **seven defects** that would have broken production; all are fixed (§2.2). |
| 3. Database security, cross-account, rollback and backup/restore tests | **Passed locally** on that schema (§5). They are not hosted results: there is no staging, by your decision. |
| 4. Real GitHub OAuth, email confirmation and password recovery | **Open.** Without staging, this can only be verified on production right after the release, with the checklist in §6. |
| 5. The `like_count` build regression | **Done.** It fails loudly instead of publishing an empty Porch (§7). |
| 6. Stop and report the remaining blockers | **This report.** |

**Gate result: not yet passed.** Three things remain open:

- production is exposed (§3);
- the hardening release (0200–0400 with the 02B.1 code) needs your approval and a backup;
- the real auth flows can only be verified after that release.

Persistence (Part B) needs the hardened production schema, so it waits for the release.

## 2. Reconciliation

### 2.1 What production actually has (inventory v3, Postgres 15.1)

- **17 public tables.** The app uses 8: `profile`, `porch`, `porch-comments`, `comments`, `sources`, `notifications`, `user_activity` and `contact_messages`.
  - Six are unused by the current code: `votes`, `tasks`, `learning_times`, `questions`, `snippet` and `mailcollection`.
- **IDs:**
  - Porch posts, all comments, notifications and activity rows are keyed by **uuid**.
  - Resources and contact messages use bigint identities.
- **Columns:**
  - `porch-comments."userInfo"` is **jsonb** (the author's email as a JSON string) and NOT NULL.
  - `porch-comments.created_at` **defaults to a fixed 2024 timestamp**.
  - `comments."sourceId"` is a bigint that references `sources`.
  - `notifications` requires `recipient_email` and `actor_email` (NOT NULL).
  - `user_activity.user_email` is unique.
- **RLS is OFF** on `profile`, `comments`, `porch-comments`, `user_activity`, `votes`, `tasks` and `learning_times`.
  - Where it's on, the policies are "for all users" with `true`: read, insert and update on `porch`, `sources`, `contact_messages`, `questions` and `snippet`.
- **Grants:** anon and authenticated have every table right on every public table, including TRUNCATE, plus the `votes_id_seq` sequence.
- **Triggers and functions:**
  - `create_profile_for_user` (SECURITY DEFINER, executable by anon) creates profiles on sign-up.
  - `get_stripe_customer` posts each new profile to an old ngrok URL with a **secret in the trigger definition**.
- **Accounts:** `profile.id` references `auth.users` **without ON DELETE CASCADE**, so deleting an account fails while its profile exists.
- **No CLI migration history** (`supabase_migrations` doesn't exist). Production migrations are therefore applied through the SQL editor.

### 2.2 Defects found in migrations 0200–0400 and the 02B.1 code, now fixed

| # | Defect (against production) | Effect if shipped | Fix |
|---|---|---|---|
| 1 | `porch_likes.porch_id` was bigint; `porch.new_id` is uuid | 0200 fails | uuid |
| 2 | Production's permissive legacy policies weren't dropped | Policies combine with OR: **any signed-in user could edit anyone's post or resource**, and anyone could read contact messages | 0200 drops all 20 by name; the test suite asserts none remain |
| 3 | The notification trigger didn't fill the NOT NULL email columns | **Every Porch comment insert would fail** | Filled from `auth.users` inside the definer function; no API role can read them |
| 4 | The backfill compared jsonb `userInfo` as text | Backfill fails | `"userInfo" #>> '{}'` |
| 5 | The comment timestamp default was a fixed 2024 date | New comments show the wrong date | 0200 sets `default now()` |
| 6 | The six unused tables weren't covered | They stay wide open | 0200 closes them to the API (data kept); `mailcollection` keeps insert-only sign-ups |
| 7 | The app parsed Porch, comment and notification IDs as numbers | Likes, edits, viewer state and notifications fail on uuids | `cleanUuids` (`lib/porch/public.ts`); resources keep numeric IDs |

Other fixes:

- `my_porch_posts` and `my_comment_ids` return uuids.
- 0200 removes the secret-bearing trigger.
- The rollbacks no longer assume a CLI migration table.
- The 0200 rollback now restores production's exact previous policies and RLS state. It does not recreate the trigger.

## 3. Security findings: production today

These are exploitable now by anyone with the anon key, which ships in every visitor's browser:

| Severity | Finding |
|---|---|
| Critical | **Wipe any table:** TRUNCATE on every public table. |
| Critical | **Free paid access:** RLS is off on `profile`, so anyone can set `is_subscribed = true` or change Stripe IDs on any account. |
| Critical | **Personal data:** anyone can read every profile (email, Stripe customer and subscription IDs), every contact message, and the emails in Porch, comments, resources, likes and activity. |
| High | **Defacement:** anyone can edit any Porch post, resource, question or snippet, and edit or delete any comment. |
| High | **Leaked secret:** the `get_stripe_customer` trigger embeds an `API_ROUTE_SECRET`. It was also pasted into chat. **Rotate it** wherever it's still configured. It isn't repeated in this repository. |
| Medium | `create_profile_for_user` is SECURITY DEFINER with no pinned `search_path`. Executing it directly is harmless (a trigger function can't be called directly), and 0200 revokes it. |
| Medium | The live `main` branch writes `profile` (Stripe webhook, checkout, cancel, expiry cron) **with the anon key**. This is why the profile exposure can't be closed by SQL alone without breaking subscriptions. |
| Low | Deleting an account fails while it has a profile (no cascade). Owner decision (§8). |

## 4. Emergency lockdown (ready, not applied)

**[`sql/emergency-lockdown-1.sql`](./sql/emergency-lockdown-1.sql)** is one transaction for the SQL editor, with an undo in `emergency-lockdown-1.down.sql`.

- **What it closes,** without breaking the live site (every table call on `main` was checked):
  - TRUNCATE, TRIGGER and REFERENCES rights for anon and authenticated on all public tables;
  - profile inserts and deletes through the API;
  - the secret-bearing trigger;
  - API access to Supabase's internal webhook table.
- **Optional part B:** it closes the six unused tables. Run it only if no other site shares this project; `contact_messages.website` and `mailcollection.sourceURL` suggest some might.
- **What stays open until the hardening release** (the live code depends on it):
  - profile reads and updates;
  - contact-message reads;
  - Porch and comment edits;
  - emails on public rows.

**Rehearsed:** `scripts/db/rehearse-lockdown-local.sh` passed on the production-faithful schema with production's current access restored.

- It confirms that every operation the live site uses still works:
  - the feed;
  - posting and editing;
  - comments;
  - resources;
  - activity;
  - the contact form with its read-back;
  - the Stripe webhook's profile update;
  - sign-up profile creation.
- It confirms that the closed operations are refused, and that the undo restores the previous rights.

**Closing the rest** needs the hardening release (§6). The alternative is a small hotfix to `main`: the Stripe routes use the service role on the server, and the contact form stops reading back. That fix can only be deployed with your approval.

## 5. Test results

Run on 2026-12-21. **Environment for every database result: the local stack on Postgres 15, with the production-faithful baseline.** This is not staging (there is none) and not production.

| Check | Result |
|---|---|
| `yarn typecheck` | Pass |
| `yarn lint` | 0 errors, 78 warnings (baseline) |
| `yarn test` (Vitest) | 19 files, **239 passed** |
| `yarn test:db` | **26 passed** (updated for uuids, the sign-up profile trigger, unique activity, and accounts without cascade) |
| `scripts/db/rehearse-local.sh` | Passed: apply, roll back 0400, 0300 and 0200 to production's exact previous access (RLS state and the legacy "update for all users" policy restored), re-apply (legacy policies gone again), suite 26/26 |
| `scripts/db/backup-restore-local.sh` | Passed: identical fingerprint after restore |
| `scripts/db/rehearse-lockdown-local.sh` (new) | Passed (§4) |
| `yarn test:smoke` (local stack) | **102 passed** |
| `yarn test:integration` (local stack) | **10 passed**: two accounts, uuid IDs end to end, likes, comments, notifications, activity, CSRF, credential rejection, sign-out, refresh, recovery and confirmation links |
| `yarn build` with the production `.env` | Fails by design until production is hardened (§7) |

No new screens, so no new screenshots.

## 6. Proposed release (needs your approval; nothing is applied)

**Update 2026-12-22:** you chose to migrate production so there is one database. The step-by-step runbook is [`sql/release-02b-runbook.md`](sql/release-02b-runbook.md), with read-only checks `sql/release-02b-preflight.sql` and `sql/release-02b-postcheck.sql`. `scripts/db/rehearse-release-local.sh` rehearses the whole order locally (passes; local only). For development before the release, `yarn dev:local` runs the dev server against the local stack.

1. **Now:**
   - run emergency lockdown step 1 (§4) and rotate the exposed secret;
   - decide on part B.
2. **Backup:** take a restorable production backup first (Database → Backups, or a full dump).
3. **Maintenance window, about 15 minutes:**
   - apply 0200, 0300 and 0400 in the SQL editor, in order;
   - run `select * from private.backfill_legacy_owners();` and keep its counts;
   - deploy the 02B.1/02B.2 code (`develop`) in the same window.
4. **Verify on production straight away** (this is gate item 4):
   - email sign-up and confirmation, GitHub sign-in, password recovery, sign-out;
   - posting, liking, commenting, a notification, editing your activity;
   - the contact form;
   - a Stripe test purchase and the webhook;
   - that a second account can't edit the first one's post.
5. **If anything fails,** run the rollbacks (0400, 0300, then 0200) and redeploy `main`. Data is kept.
6. **Prerequisite:** the Supabase email templates and the redirect allow-list must be updated, as in report 18 §13.
7. **Then:** Part B (persistence) starts, with your approval.

**Checked:** on `develop`, the Stripe webhook, checkout customer, cancel route and expiry cron already use the server-side service role (`lib/supabase/supabaseAdmin`). Browser pages read only `is_subscribed`, `interval`, `cancel_at` and `cancel_at_period_end` for the signed-in account, which are exactly the profile columns that 0200 grants. So the release doesn't break subscriptions. The expiry cron stays off, as before.

### 6a. Production status and author names (2026-12-22)

- **Applied by the owner on production:** pre-flight (`ready: true`), migrations 0200–0400 and the backfill. The backfill linked all 1,593 Porch posts, 35 Porch comments and 21 activity rows. Unmatched rows (emails with no account) are kept but unlinked: 1 resource comment, 4 resources, 6 Porch likes and 4 resource likes.
- **Owner decision:** posts and comments show a username; without one, the part of the email before the @; and the full email only if the learner chooses to share it.
- **Built:**
  - migration `20261222000500_public_identity.sql` with rollback: `profile.username` (unique, `^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$`) and `profile.share_email` (default off), editable only by the owner; read-only views `porch_public`, `porch_comments_public` and `comments_public`;
  - `GET/PATCH /api/profile/public` and the dashboard card "How you appear on the Porch";
  - feed, post page, showcase and comments read through the views; writes read back through them.
- **Tests (local stack):**
  - unit: 243 passed;
  - `yarn test:db`: 29 passed;
  - smoke: 102 passed;
  - integration: 11 passed, including the dashboard flow at 390 and 1440 px;
  - `rehearse-local.sh` and `rehearse-release-local.sh` both pass.
- **Not yet on production:** migration 0500 and the deploy. Runbook step 10.

## 7. The `like_count` regression (item 5)

Unchanged since the first part of this phase:

- public Porch and resources reads fail loudly (`lib/supabase/publicRead.ts`);
- the build stops with a message that names migrations 0200–0400;
- the feed API answers 503 `SCHEMA_NOT_READY`;
- infinite scroll shows an "unavailable" notice.

## 8. Owner actions

1. **Approve and run** `sql/emergency-lockdown-1.sql` (part A) in the production SQL editor.
2. **Rotate** the `API_ROUTE_SECRET` that the trigger contained.
3. **Decide on part B:** do other sites use this Supabase project?
4. **Optional:** run `sql/readiness-inventory-v3-counts.sql` (counts only) to size the backfill.
5. **Decide:** should deleting an account also delete its profile (ON DELETE CASCADE)? Today, deleting an account fails while its profile exists.
6. **Approve the release plan** in §6, and confirm a restorable backup exists.

## 9. Files

- **New:**
  - `sql/readiness-inventory-v3.sql`, `sql/readiness-inventory-v3-counts.sql`
  - `sql/emergency-lockdown-1.sql`, `sql/emergency-lockdown-1.down.sql`
  - `scripts/db/rehearse-lockdown-local.sh`
  - `lib/supabase/publicRead.ts`
  - `tests/unit/public-read.test.ts`
- **Changed:**
  - migrations 0100 (now production-faithful), 0200 and 0400, with their rollbacks;
  - `supabase/seed.sql`;
  - `supabase/config.toml` (Postgres 15);
  - `scripts/db/rehearse-local.sh`;
  - `lib/porch/public.ts`, `lib/comments/handlers.ts`, `lib/likes/toggle.ts`;
  - the Porch, notification and feed routes;
  - the Porch and resources pages;
  - `tests/db/security.test.ts`, `tests/integration/auth.spec.ts`;
  - `.gitignore` (`.inventory/`);
  - the docs.

Phase 02B.2 is stopped at the readiness gate, for review.
