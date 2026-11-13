# 19b — Phase 02B.2: what we did, 21–22 December 2026

For the owner. This is the complete account of the work since Phase 02B.1 was committed: the readiness gate, the production database release, and author names on the Porch. The detailed gate evidence stays in [report 19](./19-phase-02b2-implementation-report.md). The step-by-step production procedure is the [runbook](./sql/release-02b-runbook.md).

## Summary

- **One database.** You decided against a staging project. Production is the only database, and its schema is reproduced exactly, without data, on the local stack, where every test runs.
- **The production schema was reconciled.** Your read-only inventory showed that the migrations written in 02A and 02B.1 had **seven defects** that would have broken production. All are fixed.
- **Production was badly exposed.** The public key in every visitor's browser could wipe tables, read every email and Stripe ID, give itself a paid subscription, and edit anyone's posts. A trigger also held a plain-text secret.
- **You have run migrations 0200–0400 and the backfill on production.** That closes those exposures in the database. All 1,593 Porch posts were linked to their accounts.
- **Author names were added.** The hardened database hides emails, so posts showed "Community learner". Posts and comments now show a username, else the part of the email before the @, and the full email only if the learner chooses to share it. This is migration 0500. It is **not yet on production**.
- **Still open:**
  - run migration 0500 on production;
  - deploy the code;
  - run the post-check;
  - test sign-in and payments on the live site;
  - rotate the leaked secret.

  Until the code is deployed, the live site runs old code against the new database, and liking, editing and Stripe updates fail (§6).

## 1. Timeline

| When | What happened |
|---|---|
| 21 Dec | Phase 02B.2 started with the readiness gate (Part A). You chose "fail loudly" for public pages that can't read the database. |
| 21 Dec | Inventory v2 failed in the SQL editor: production has no CLI migration history. v3 was rewritten as a single query; you ran it and shared the result. |
| 21 Dec | You decided: no staging, use the existing database. The local baseline was rebuilt to match production exactly (Postgres 15). Seven migration defects were found and fixed. The emergency lockdown and its rehearsal were written. |
| 22 Dec | `/porch` failed on your dev server, because it pointed at the unmigrated production database. `yarn dev:local` was added. You chose to migrate production rather than keep a compatibility layer. |
| 22 Dec | The release runbook, pre-flight check, post-check and full release rehearsal were written. You ran the pre-flight on production: `ready: true`. |
| 22 Dec | You ran migrations 0200–0400 and the backfill on production. Running the baseline file was blocked by its safety guard, which is correct: it is for local use only. A second run of 0300 changed nothing. |
| 22 Dec | You asked for names on posts. Usernames, email names and opt-in email sharing were built, tested and documented (migration 0500). |

## 2. Production before the release

The inventory showed what anyone with the public key could do:

| Severity | Exposure |
|---|---|
| Critical | Wipe any table (TRUNCATE on every public table). |
| Critical | Set `is_subscribed = true`, or change Stripe IDs, on any account (RLS was off on `profile`). |
| Critical | Read every account's email and Stripe IDs, every contact message, and the emails in posts, comments, likes and activity. |
| High | Edit any Porch post or resource, and edit or delete any comment. |
| High | A trigger (`get_stripe_customer`) held an `API_ROUTE_SECRET` in plain text and posted every new profile to a dead ngrok URL. |

The secret was also pasted into our chat. **It must be rotated** wherever it is still configured. It is not stored anywhere in this repository.

## 3. Defects fixed before anything touched production

These seven defects were found by checking the migrations against the real schema.

| # | Defect | What would have happened |
|---|---|---|
| 1 | Likes table keyed by number; Porch posts use uuids | Migration 0200 fails |
| 2 | Production's "allow all" policies were left in place | Any signed-in user could still edit anyone's post |
| 3 | The comment notification left required email columns empty | Every new Porch comment fails |
| 4 | The backfill compared a jsonb column as text | Backfill fails |
| 5 | The comment date defaulted to a fixed 2024 date | New comments show the wrong date |
| 6 | Six unused tables weren't covered | They stay open to the public |
| 7 | The app read post, comment and notification IDs as numbers | Likes, edits and notifications fail |

The local database was also moved from Postgres 17 to 15, to match production.

## 4. The production release

### 4.1 Applied on production by you (22 Dec)

1. **Pre-flight** (`sql/release-02b-preflight.sql`, read-only): `ready: true`.

   | Item | Count |
   |---|---|
   | Accounts | 90 |
   | Porch posts | 1,593 (0 without an account) |
   | Porch comments | 35 |
   | Resource comments | 35 |
   | Resources | 25 |
   | Likes in the old email lists | 115 Porch, 34 resource |
   | Activity rows | 21 |
   | Notifications | 2 |
   | Accounts sharing an email | 0 |

2. **Migrations 0200, 0300 and 0400**, in the SQL editor.

3. **Backfill** (`private.backfill_legacy_owners()`):

   | Table | Linked | Not linked (email has no account) |
   |---|---|---|
   | Porch posts | 1,593 | 0 |
   | Porch comments | 35 | 0 |
   | Resource comments | 34 | 1 |
   | Resources | 5 | 4 |
   | Activity | 21 | 0 |
   | Notifications | 2 | 0 |
   | Porch likes | 109 | 6 |
   | Resource likes | 30 | 4 |

   Rows that weren't linked are kept, just without an owner. The 6 Porch likes and 4 resource likes from unknown emails no longer count, so a few posts show slightly lower like counts.

### 4.2 What production now enforces

- The public can read only display fields. Emails, Stripe fields, like lists and contact messages are hidden.
- Learners can change only their own posts, comments, likes and activity. The database stamps the author from the verified session.
- No one can TRUNCATE tables or set subscriptions through the API. Stripe updates run on the server with the service role.
- The secret-bearing trigger is gone, and the sign-up trigger that creates profiles is kept.
- The six unused tables are closed. The mailing-list sign-up still works.
- The learning tables and issuer functions for Part B exist and are empty.

### 4.3 Not confirmed

- **Lockdown part A** (`emergency-lockdown-1.sql`). The pre-flight showed it hadn't been run. Migration 0200 covers most of it. Its remaining effect is closing Supabase's internal webhook table to the public. The post-check's `webhook_table_closed` tells you whether it's still needed.
- **Post-check.** It was run before the migrations, when it can't pass. Run it again after 0500.

## 5. Author names on the Porch (migration 0500)

**Your decision:** show a username; without one, the part of the email before the @; and the full email if the learner wants other students to reach them.

**What learners see:**
- Posts and comments show the author's name, with "(you)" on the viewer's own.
- If the author opted in, the email shows underneath as a mail link.
- Rows without an account still show "Community learner".

**Where they set it:** a new dashboard card, "How you appear on the Porch":
- **username:** optional, 3–30 characters, lower-case letters, numbers, dots, dashes and underscores, unique;
- **"Show my email on my posts and comments":** off by default.

**How it's built:**

| Part | Detail |
|---|---|
| Database (`supabase/migrations/20261222000500_public_identity.sql`) | `profile.username` (unique, format-checked) and `profile.share_email`. Learners can change only these two fields, and only on their own profile. |
| Public views | `porch_public`, `porch_comments_public` and `comments_public` expose only the display fields: the name, plus the email when shared. They are read-only. |
| Rollback | `supabase/rollback/20261222000500_public_identity.down.sql`. It keeps usernames unless you run its optional lines. |
| API | `GET` and `PATCH /api/profile/public`: signed-in, same-origin and validated. It answers 409 when a username is taken. |
| App | The feed, post page, homepage showcase and both comment lists read through the views. A new post or comment is read back through them, so it shows its name at once. |

## 6. Where the live site stands

| Component | State |
|---|---|
| Production database | 0200–0400 applied and backfilled; 0500 not yet |
| Live code (`main`) | Old code, not compatible with the migrated database |
| Code on `develop` | Ready. Your local `yarn dev` against production works with 0200–0400 for everything except the author names, which need 0500. |

Until `develop` is deployed, the live site can't save likes, post edits or Stripe subscription changes. Stripe retries failed webhooks, so payments are recorded once the new code is live. **Deploy soon.**

## 7. Test results

Every result below comes from the local stack (Postgres 15, production's schema without data). They are not production results.

| Check | Result |
|---|---|
| `yarn typecheck` | Pass |
| `yarn lint` | 0 errors, 77 warnings (none new) |
| `yarn test` (unit) | 20 files, 243 passed |
| `yarn test:db` | 29 passed, including the three new author-name tests |
| `yarn test:smoke` | 102 passed |
| `yarn test:integration` | 11 passed, including a new end-to-end test: dashboard at 390 and 1440 px, username on a post, email only when shared, taken name refused, CSRF |
| `scripts/db/rehearse-release-local.sh` (new) | Passed. Covers production's exact prior state, then lockdown, pre-flight, 0200–0400, backfill, 0500, post-check, rollback and re-apply. |
| `scripts/db/rehearse-local.sh` | Passed (now includes 0500) |
| `scripts/db/rehearse-lockdown-local.sh` | Passed (21 Dec) |
| `scripts/db/backup-restore-local.sh` | Passed (21 Dec) |

On production, only the read-only pre-flight and your migration and backfill runs have happened. Their results are in §4.1.

## 8. Your next steps, in order

1. **Rotate `API_ROUTE_SECRET`.**
2. In the SQL editor, run `supabase/migrations/20261222000500_public_identity.sql`.
3. **Deploy:** commit `develop`, merge it into `main` and push. Claude does this only when you ask. First check that Vercel has `SUPABASE_SERVICE_ROLE_KEY`, `ASSESSMENT_HANDOFF_SECRET` and `CRON_SECRET`.
4. In the SQL editor, run `docs/slavo-3.0/sql/release-02b-postcheck.sql`. It should say `"passed": true`. If `webhook_table_closed` is false, run `emergency-lockdown-1.sql`.
5. **Supabase Auth settings:**
   - the redirect allow-list includes `https://www.slavo.io/auth/callback`;
   - the email templates link to `/auth/confirm` (runbook, "Before the window").
6. **Check on www.slavo.io** (the last readiness-gate item):
   - sign-up and confirmation;
   - GitHub sign-in;
   - password recovery;
   - sign-out;
   - posting, liking, commenting and notifications;
   - setting a username;
   - the contact form;
   - a Stripe test purchase;
   - a second account can't edit the first account's post.
7. **Decide:** should deleting an account also delete its profile? Today it fails while a profile exists.
8. **Then approve Part B** (saved learning progress). It is not started.

## 9. Files

**New:**
- **Database:**
  - `supabase/migrations/20261222000500_public_identity.sql` and its rollback;
  - `docs/slavo-3.0/sql/`: `readiness-inventory-v3.sql`, `readiness-inventory-v3-counts.sql`, `emergency-lockdown-1.sql` and its undo, `release-02b-preflight.sql`, `release-02b-postcheck.sql`, `release-02b-runbook.md`.
- **Scripts:** `scripts/db/rehearse-lockdown-local.sh`, `scripts/db/rehearse-release-local.sh`.
- **App:**
  - `lib/supabase/publicRead.ts`;
  - `lib/profile/publicIdentity.ts`;
  - `pages/api/profile/public.ts`;
  - `components/Profile/PublicIdentityCard.tsx`.
- **Tests:** `tests/unit/public-read.test.ts`, `tests/unit/public-identity.test.ts`.

**Changed:**
- **Database:**
  - migrations 0100 (now production-faithful), 0200 and 0400, and their rollbacks;
  - `supabase/seed.sql`;
  - `supabase/config.toml` (Postgres 15).
- **App:**
  - `lib/porch/public.ts`, `lib/comments/handlers.ts`, `lib/likes/toggle.ts`;
  - the Porch, comment, notification and feed routes;
  - the Porch pages, showcase, comment list and dashboard;
  - `package.json` (`dev:local`);
  - `scripts/test/local-app.mjs`;
  - `scripts/db/rehearse-local.sh`.
- **Tests:** the database, smoke, integration and unit suites.
- **Docs:** `AGENTS.md`, `docs/FEATURES.md`, report 19, the QA and delivery plans, and the README index.
