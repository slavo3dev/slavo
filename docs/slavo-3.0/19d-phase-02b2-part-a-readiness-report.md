# 19d. Phase 02B.2 Part A: readiness review and release preparation

22 Dec 2026 · branch `develop` · for the owner. **Update 23 Dec:** this work was committed and released to production as `RC/3.0.0` (PR #186, merged into `main` on 22 Dec). Production evidence is in §8; the final stabilization is [19e](./19e-phase-02b2-final-stabilization-report.md). Follows [19](./19-phase-02b2-implementation-report.md), [19b](./19b-production-release-report.md) and [19c](./19c-openai-sdk-upgrade-report.md). The procedure is in the [runbook](./sql/release-02b-runbook.md#release-from-here-coordinated-deploy-part-a-review-22-dec).

## Summary

- **The live site is partly broken now, and deploying `develop` fixes it.**
  - Production's database has every migration, 0200–0500.
  - The live code is still the old `main`, deployed in May.
  - That code writes Stripe subscription changes with the public key and reads the Porch as the public role. The database refuses both (§2).
  - Stripe retries a failed webhook for about 3 days, so the deploy is urgent. It needs your approval.
- **Migration 0500 is compatible with production, and already applied.**
  - A new read-only 0500 pre-flight checks every column, type, privilege and precondition 0500 depends on.
  - A public probe that returns no rows shows the view exists on production.
- **The AI Mentor works through the app.** A signed-in test learner on the local stack got real answers twice.
- **Two bugs found and fixed:**
  - `/mentor` crashed in the browser (React error 525, from an old typing-animation package). The live site very likely has the same crash.
  - The OpenAI call could run about 110 s against a 60 s limit; it now has a 50 s overall deadline.
- **Everything passes on the local stack:** typecheck, lint, unit, database, smoke, integration, and the release, rollback and backup/restore rehearsals.
- **Still open, all owner actions:**
  - the deploy;
  - the post-check on production;
  - the Vercel and Supabase settings;
  - the live-site checks;
  - resending the failed Stripe webhooks.

  Part A passes when those are done and recorded in §8. **Part B has not started.**

## 1. Readiness blockers

| # | Blocker | Status | Who |
|---|---|---|---|
| 1 | Live code incompatible with the migrated database (Stripe webhook, Porch) | **Open, urgent.** Fixed by deploying `develop`. | Owner approves; Claude commits and pushes |
| 2 | Post-check never run after the migrations | Open. Runbook R1.2. | Owner (SQL editor, read-only) |
| 3 | Lockdown part A not confirmed (`webhook_table_closed`) | Open. The post-check decides. | Owner |
| 4 | Vercel environment: service-role key, handoff secret, cron secret, valid OpenAI key, Node 24 | Not verifiable from here (no Vercel access). Checklist in runbook R1.4. | Owner |
| 5 | Supabase Auth URLs and email templates point at `/auth/callback` and `/auth/confirm` | Not verifiable from here. Runbook R1.5. | Owner |
| 6 | Live checks: sign-up, OAuth, recovery, sign-out, Porch, Stripe, mentor | Open, after the deploy. Runbook R3.9. | Owner |
| 7 | Failed Stripe webhooks since 22 Dec | Open, after the deploy. Runbook R3.8. | Owner |
| 8 | `API_ROUTE_SECRET` rotation | Open (since 19b) | Owner |
| 9 | Production backup confirmed before changes | Owner-confirmed only. Not visible from here. | Owner |
| 10 | Account deletion fails while a profile exists (no cascade) | Known, **not** a release blocker. Decision pending (19 §8). | Owner |
| — | Migration 0500 compatibility | **Done** (§3) | — |
| — | OpenAI overall deadline | **Done** (§4) | — |
| — | AI Mentor through the app | **Done locally** (§5). Live after the deploy (#6). | — |
| — | Staging | None, by owner decision. Every database result is from the local stack. | — |

## 2. Production as found

These requests were made on 22 Dec. All are read-only, and none returns a row or personal data.

| Probe | Result | Meaning |
|---|---|---|
| `GET /rest/v1/porch_public?select=new_id&limit=0` (public key) | 200, 0 rows | The 0500 view exists: **0500 is applied** |
| `GET /rest/v1/porch?select=like_count&limit=0` | 200, 0 rows | 0200 is applied |
| `GET /rest/v1/porch?select=email&limit=0` | 401, 42501 | Emails are hidden from the public |
| `GET /rest/v1/profile?select=id&limit=0` | 401, 42501 | `profile` is closed to the public |
| `GET https://www.slavo.io/api/porch/feed` | 404 | The live site runs old code: `develop`'s feed API isn't there |
| `GET https://www.slavo.io/api/profile/public` | 404 | Same |
| `origin/main` | last commit 15 May 2026 (#184) | The deployed code |

What the old code does against today's database (read from `origin/main`):

| Area | Old code | Effect now |
|---|---|---|
| Stripe webhook (`pages/api/webhook.ts`) | Updates `profile` with the **public** client | Refused: subscription starts, renewals and cancellations are not recorded |
| Porch list, post page, showcase, comments | `select("*")` as the public role, which includes `email` and `likes` | Refused. Pages show their last cached copy until it expires, then fail. |
| Likes | Writes the `likes` email array | Refused |
| Sign-in | `localStorage` session | Still works; the new code moves it to the cookie without signing anyone out (18 §2) |

## 3. Migration 0500 against the production schema

- **New:** `docs/slavo-3.0/sql/release-02b-0500-preflight.sql` (read-only, counts only). It returns `ready` when all of these hold:
  - Postgres 15;
  - 0200–0400 applied;
  - RLS on `profile`;
  - `profile.id` is a uuid;
  - every column the three views select exists, with uuid owner columns;
  - the SQL editor's role can read `auth.users`, which the views need because they run with their owner's rights;
  - 0500 not yet applied.

  Its `info` reports:
  - accounts without a profile (they get 404 when saving a username);
  - posts and comments with no author ("Community learner");
  - accounts whose email name is shared with another account.
- **Checked against:** the reconciled production baseline (`20261221000100_legacy_baseline.sql`, from your inventory), and production's state since 22 Dec.
- **Rehearsal:** `scripts/db/rehearse-release-local.sh` now runs the 0500 pre-flight at that state. It reports ready, the profile check passes, and it refuses after 0500. Then the post-check, rollback and re-apply follow. **Passes (local).**
- **On production:** 0500 appears applied (§2). `profile` had no `username` column before, so the format check and unique index were created on empty columns. Nothing in it can conflict with existing data.
- **A known side effect:** Supabase's database advisor may flag the three views. They read `auth.users` with owner rights, but they publish only the display name and an opt-in email. That is intentional ([19b §5](./19b-production-release-report.md#5-author-names-on-the-porch-migration-0500)).

## 4. OpenAI overall deadline

- **The problem:** the SDK honours a server `Retry-After` of up to 60 s between attempts. With a 25 s timeout per attempt and one retry, the worst case was about 110 s, but the route's Vercel limit is 60 s. Report 19c's claim that it fitted was wrong; it is now corrected.
- **The fix (`lib/ai/mentor.server.ts`):** `OVERALL_DEADLINE_MS = 50_000`, passed as an abort signal on every request (`mentorRequestOptions`). It stops the whole call, waits included, so the learner gets the polite message within the route's limit. That leaves 10 s for sign-in, the rate limit and the reply.
- **Tests:** `tests/unit/ai-mentor-deadline.test.ts` runs the **real** SDK against a fake `fetch` (no network). It checks that:
  - a 5xx is retried once;
  - the SDK gives up after one retry;
  - 400, 401, 403 and 404 are never retried;
  - a 429 with `Retry-After: 60` is cut at the deadline.

## 5. The AI Mentor through the app

| Check | Result |
|---|---|
| `/mentor`, signed out or in | **Crashed** with React error 525. `react-typing-effect` renders React 16 elements, which React 19 refuses. Locally it showed "Application error" on every visit. `main` has the same code and React 19, so the live page very likely fails too; that wasn't checked in a browser. |
| Fix | The typing animation is replaced by a plain list of the three examples. The design system forbids decorative animation anyway. Each view's heading is now the page's one `h1`. |
| New smoke test `tests/smoke/mentor.spec.ts` | Signed out at 390 and 1440 px: one `h1`, sign-in button, examples, no console errors, no overflow. Passes. |
| New integration test `tests/integration/mentor-live.spec.ts` | Signed in: the question box, one `h1`, no console errors. Runs every time and passes. |
| Live check, same file, **opt-in** (`SLAVO_LIVE_OPENAI=1`) | A local test learner asks through the page, and the answer must not be the error text. **2 real requests:** HTTP 200, 393 characters in 2.4 s, then 353 characters in 2.2 s. Content was not logged. |

Vercel's own `/_vercel/*` scripts return 404 off Vercel; the tests ignore only those. `components/Elements/TextEffect` still imports `react-typing-effect`, but nothing uses it.

## 6. Compatibility review

| Area | Finding | Evidence |
|---|---|---|
| Existing users | Sign-up still creates a profile (the trigger is kept). Sessions move from `localStorage` to the cookie on first load, so nobody is signed out. Unlinked legacy rows stay visible as "Community learner". | Post-check `signup_trigger_kept`, 18 §2, integration "legacy session move" |
| Subscriptions | The browser reads only `id`, `is_subscribed`, `interval`, `cancel_at` and `cancel_at_period_end`: exactly the columns 0200 grants to the owner. The webhook, checkout customer, cancellation and expiry job write with the service role on `develop`. The expiry job stays off. | Code review of every `from("profile")`; post-check `authenticated_cannot_set_subscription` |
| Porch | Reads go through `porch_public`. Writes stamp the owner in the database. Likes are counted from `porch_likes`. | Integration (posts, likes, isolation), `yarn test:db` |
| Comments | Both comment lists read through their views. Writes are read back through the view. A comment notifies the post's owner. | Integration, `yarn test:db` |
| Authentication | Cookie sessions, `/auth/callback`, `/auth/confirm`, origin-checked sign-out, and bearer tokens for `/api/v1/me/*` are as in 02B.1. They depend on the Supabase URL and template settings (runbook R1.5). | Integration suite (12 tests) |
| Accounts without a profile | Saving a username answers 404 "Your profile was not found." | `pages/api/profile/public.ts`; the 0500 pre-flight counts them |

## 7. Staging, backups, rollback

- **Staging:** none, by your decision. "Hosted staging test results" therefore don't exist. Every database result here is from the local stack, which reproduces production's schema without its data.
- **Local backup and restore:** `scripts/db/backup-restore-local.sh` **passes**. Rows, RLS, policies, column grants and function grants are identical after restore (fingerprint `454fc999…`).
- **Local rollback:** `scripts/db/rehearse-local.sh` passes (0500, 0400 and 0300 rolled back, re-applied, re-tested). `rehearse-release-local.sh` passes (full rollback and re-apply from production's prior state).
- **Production backup:** only you can confirm it (Supabase → Database → Backups). It is runbook step R1.1.
- **Production rollback:** the rollback files are ready. Rolling the database back now would reopen the exposures in 19b §2, so the runbook prefers fixing forward.

## 8. Production evidence (after the release, 23 Dec)

The release was deployed: PR #186 (`RC/3.0.0`, `5008cb6`) merged `develop` into `main` on 22 Dec, and `main` now matches `develop` file for file. Claude made these read-only checks on 23 Dec. Full detail is in [19e §2](./19e-phase-02b2-final-stabilization-report.md#2-production-evidence-23-dec).

| Item | Result | Source |
|---|---|---|
| New code live | **Yes.** `/api/porch/feed` 200, `/api/profile/public` 401 signed out (both 404 on 22 Dec) | Live site |
| `/mentor` crash fixed | **Yes.** Renders at 390 and 1440 px, one `h1`, no page error | Browser, read-only |
| Stripe webhook | Refuses a bad signature (400); GET answers 405 | Live site |
| Expiry job | Refuses without the cron secret (401) | Live site |
| Database, anon key | Refused on every email column, like list, `profile`, `contact_messages`, `notifications`, `user_activity`, the unused tables, likes and learning tables (42501). The author views expose no `user_id`. | Supabase REST, `limit=0` |
| Placement → plan → session → PDF | All 200; the PDF downloads; a forged handoff gets 400; no answer keys or feedback in responses. This also shows `ASSESSMENT_HANDOFF_SECRET` is set on Vercel. | Live API |
| Auth callbacks | Bad codes go to `/login?error=link`; a cross-site sign-out gets 403 | Live site |
| Supabase Auth settings | GitHub and email enabled; **`mailer_autoconfirm: true`**, so email confirmation is **off** (blocker, 19e). Still off when re-checked after 0600. | Public settings endpoint |
| Post-check `passed` | Before 0600: 14 of 15 (only `webhook_table_closed`). **After 0600: `passed: true`, 15 of 15.** | Owner, SQL editor, 23 Dec |
| `webhook_table_closed` | **`true`** after 0600 | Owner, SQL editor |
| Linked after backfill | Confirmed; unchanged by 0600 | Owner, SQL editor |
| Migration 0600 | Pre-flight `ready: true`; applied once; post-check **`passed: true`, 9 of 9**. 0200–0500 not reapplied. | Owner, SQL editor, 23 Dec |
| Exposed API schemas | `public`, `storage`, `graphql_public` only: `net`, `supabase_functions`, `private` and `auth` are refused (PGRST106). Anon sees 0 rows in `storage`. | Supabase REST, read-only |
| Database-side Stripe reconciliation | No inconsistencies | Owner, SQL editor |
| Stripe webhooks resent / now 200 | Not done yet (runbook S6) | — |
| Live checks 1–14 | Not done yet; replaced by the [19f checklist](./19f-production-acceptance-checklist.md) | — |
| Node.js 24 on Vercel | Not verifiable from outside. `engines` pins `24.x`; the build log must confirm it (19f row 1). | — |

## 9. Test results

All results are from this machine (Node 24.15.0) and the local Supabase stack (Postgres 15). None comes from production, staging or Vercel.

| Check | Result |
|---|---|
| `yarn typecheck` | Pass |
| `yarn lint` | 0 errors, 75 warnings (none new) |
| `yarn test` | 22 files, **260 passed** |
| `yarn test:db` | **29 passed** |
| `yarn test:smoke` | **104 passed** (2 new: `/mentor` at 390 and 1440 px), including a production build |
| `yarn test:integration` | **12 passed, 1 skipped** (the opt-in live mentor check) |
| Live mentor check (`SLAVO_LIVE_OPENAI=1`) | 2 passed, real OpenAI, 2 requests |
| `scripts/db/rehearse-release-local.sh` | Passes, with the new 0500 pre-flight step |
| `scripts/db/rehearse-local.sh` | Passes |
| `scripts/db/backup-restore-local.sh` | Passes |

## 10. Files

**New:**
- `docs/slavo-3.0/sql/release-02b-0500-preflight.sql`
- `tests/unit/ai-mentor-deadline.test.ts`
- `tests/smoke/mentor.spec.ts`
- `tests/integration/mentor-live.spec.ts`
- this report

**Changed:**
- **AI Mentor:**
  - `lib/ai/mentor.server.ts` (overall deadline);
  - `pages/api/answerByAi.ts` (passes it);
  - `components/MentorAI/index.tsx` (no typing package, `h1`);
  - `components/OpenAI/index.tsx` (`h1`).
- **Tests and scripts:**
  - `tests/unit/ai-mentor.test.ts`;
  - `scripts/db/rehearse-release-local.sh`.
- **Docs:**
  - the runbook (release from here);
  - 19c (correction);
  - `AGENTS.md`, `docs/FEATURES.md`;
  - 02, 06, 08 and 09;
  - the README index.

## 11. Owner actions, in order

1. Approve the deploy, then follow [runbook](./sql/release-02b-runbook.md#release-from-here-coordinated-deploy-part-a-review-22-dec) R1 (backup, post-check, Vercel, Supabase Auth, secret rotation).
2. Say "commit and deploy" (R2).
3. Do R3: resend the failed Stripe webhooks, then the live checks.
4. Send the post-check JSON and the check results. Claude fills in §8.
5. Decide on account deletion (cascade or not).
6. Approve Part B.

## 12. Next

**Stop for review.** Part B (persistent learning engine) starts only after §8 is filled in with passing results and you approve it.
