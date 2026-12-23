# 17 — Phase 02A Report: Database Readiness & Mobile Backend Foundation

Date: 2026-12-21 · Branch: `develop` (uncommitted) · Base commit: `ec0ca2c` (Phase 01D)

This report is for review before Phase 02B starts.

- Nothing is committed, pushed or deployed.
- **No production database was read or changed.** Persistence is still off.
- All database testing ran on a **local, disposable Supabase stack** (Docker) with synthetic accounts.
  - It was **not** a staging project: none was available.
  - It was **not** production.

---

## 1. Summary

**The readiness gate is still blocked.** The two things it needs haven't been supplied:

- the production inventory output;
- a staging project.

So this phase did everything that doesn't depend on them, and tested it against a reproduction:

1. **Audit from the code.** Every table, column, client and call site the app uses (§2), giving 14 findings with remediations (§3).
2. **Migrations.** Three reviewed, additive, reversible migrations, with rollback scripts (§4):
   - a guarded staging baseline;
   - hardening of the legacy tables (RLS, column grants, owner IDs, like rows, a backfill);
   - the learning data foundation, with server-verified checks and completion.
3. **Evidence.** A database security suite (19 tests) and a rollback rehearsal, both **passing on the local stack** (§5).
4. **Inventory v2.** A fuller, read-only query set for you to run on production (§2.3).
5. **Identity.** One verified request identity for web and mobile (bearer or cookie, strict rules, CSRF), unit-tested. Routes adopt it in 02B (§6).
6. **API contract.** Versioned v1 types for web and mobile (`lib/learning/api/contracts.ts`), with doc 15 refined (§7).
7. **Approved improvements (§8):**
   - engine `engine.2026-12-21.1`: light days filled with prerequisite-ready work, and lessons split only between sections;
   - the two-week log is a scheduled project;
   - fictional and hypothetical content is labelled;
   - the PDF is tagged;
   - report 14 is de-duplicated.

**The most important finding (F3):** today's API routes write with the **anon key and no user token**. Ownership is enforced only in application code, so the database can't enforce it. The hardening migration correctly refuses those requests. **So it must ship together with Phase 02B's switch to per-request learner clients, not before.** The suite proves both halves.

## 2. Database findings

### 2.1 Sources

| Source | Status |
|---|---|
| Production inventory (`readiness-inventory.sql` output) | **Not supplied.** Production RLS, grants, constraints and functions are unknown. |
| Staging project | **Not available.** Database tests ran on a local disposable stack instead (§5.1). |
| Code audit | Done: every `.from(`, `.rpc(`, auth call and client (summarized below). |
| Earlier findings | `slavo-2.0/07`, 13 §9 and 14 §10: still valid, and folded in below. |

### 2.2 What the code shows

| Table | Owner tied by | Read by | Written by |
|---|---|---|---|
| `profile` | `id` = auth user | Browser anon client (`is_subscribed`, `interval`, `cancel_*`); service role (Stripe) | Service role only (webhook, checkout, cancel, cron) |
| `porch` | `email` text; `likes` = email array | Anon client server-side (SSG, API) including `email`, `likes` | API routes with the **anon client, no user token**, after `requireUser` |
| `porch-comments`, `comments` | `userInfo` = email | Anon client in API routes | Same pattern as `porch` |
| `sources` | `email`; `likes` = email array | SSG `select("*")`; API routes | Same pattern |
| `notifications` | `recipient_email`, `actor_email` | Service role, filtered by the verified email | Service role |
| `user_activity` | `user_email` | Anon client in API routes | API routes, plus **one direct browser insert** (`pages/dashboard.tsx:157`) |
| `contact_messages` | none (anonymous by design) | — | Anon client, no auth |

- No `.rpc(`, storage or realtime use.
- No route takes identity from a body or query. They use the verified bearer token via `lib/auth/server.ts`.
- There are no learning tables in production.

### 2.3 Inventory v2

[`sql/readiness-inventory-v2.sql`](./sql/readiness-inventory-v2.sql) is read-only.

| Part | Covers |
|---|---|
| A | Schemas, every table and view with RLS state, all public columns, all policies, table and column grants, default privileges |
| B | Functions (SECURITY DEFINER, search_path, who can execute), view `security_invoker`, triggers, foreign keys, constraints, indexes, extensions, storage bucket settings, applied migrations |
| C | Columns that may hold personal or payment data, and whether `anon` or `authenticated` can read them |
| D | **Optional, counts only:** backfill sizing, case-duplicate emails, like-array mapping, subscription state shape, orphan profiles |

It runs cleanly against the local stack in a read-only session. The only error is the storage query, because storage is disabled locally; the file says to skip it in that case.

## 3. Security findings and remediation

Severity is for production **if** the inventory confirms the worst case the code allows: no RLS and default grants.

| # | Finding | Severity | Remediation | Where |
|---|---|---|---|---|
| F1 | Production RLS, grants and functions are unknown | Blocker | Run inventory v2 and reconcile the migrations with it | §2.3, owner action 1 |
| F2 | Ownership is by email text in 6 tables; likes are email arrays | High | `user_id` columns stamped from the verified JWT; `porch_likes`/`source_likes` rows with trigger-maintained counts; reviewed backfill | Migration 0200 |
| F3 | API routes write with the anon key and no user token, so the database can't tell who's writing. If anon has write grants, anyone with the public anon key can write directly through the REST API. | High | RLS plus owner policies (0200). In 02B, routes use `supabaseAsLearner(token)` and the public column lists. | 0200 + Phase 02B |
| F4 | Emails, like lists and `userInfo` are readable through the anon key if table grants allow it | High | Column-level grants expose display fields only; `select *` is refused. Tested. | 0200 |
| F5 | The browser inserts into `user_activity` with a client-supplied email | Medium | The owner is stamped from the JWT whatever the client sends; 02B moves the write to the API | 0200 + 02B |
| F6 | The browser reads `profile` directly; Stripe IDs share the table | Medium | Owner-only RLS; only 5 display columns granted; no client writes. Tested. | 0200 |
| F7 | `pages/api/contact.ts`: validation is a no-op (comma operator), it echoes the payload including the email, it inserts on any method, and it sends a double response on error | Medium | Insert-only, length-bounded policy (0200); route fix in 02B | 0200 + 02B |
| F8 | Like arrays are rewritten whole by any verified user (race and tamper risk) | Medium | One like row per user and item, unique; counts maintained by a trigger | 0200 |
| F9 | Supabase grants EXECUTE on public functions to anon by default; the app uses no RPCs | Medium | Revoke, and change the default privileges; learning RPCs are granted to `authenticated` explicitly | 0200, 0300 |
| F10 | `select("*")` on `sources` in SSG over-fetches emails (server-side only) | Low | Explicit column list in 02B (the grants already refuse `*`) | 02B |
| F11 | No backup or restore evidence (from 2.0/07) | High (process) | Restore rehearsal on staging before any production change | Owner action 3 |
| F12 | The subscription expiry route exists (`CRON_SECRET`-guarded) but is unscheduled; renewals (`invoice.paid`) aren't verified live | Process | Keep it off; verify in Stripe test mode; `FEATURES.md` corrected | Owner action 6 |
| F13 | Notifications are keyed by email and written with the service role | Low | `recipient_id`/`actor_id` plus backfill; recipient-only read and mark-read policies | 0200 |
| F14 | Account deletion would be blocked by learning history (found by the suite) | Fixed in design | Cascades and append-only rules arranged so deleting a user works; tested | 0300 |

## 4. Migration proposals (reviewed; staging and local only)

All three are in `supabase/migrations/`, with rollbacks in `supabase/rollback/`. None may be applied to production in this phase.

### 4.1 `20261221000100_legacy_baseline.sql`: staging and local only

- Reproduces the 8 legacy tables as the code uses them (types inferred), in the **worst case**: no RLS, full grants to anon and authenticated.
- **Guard:** it raises an exception if the database already has accounts or legacy tables, so it can't run on production or on a copy of it.
- For production, it would be marked as applied, not run (`supabase migration repair`), after reconciling with the inventory.

### 4.2 `20261221000200_legacy_security_hardening.sql`: additive, reversible

- **Owner columns:** `user_id`; on notifications, `recipient_id` and `actor_id`. Indexed, with foreign keys to `auth.users`.
- **Owner stamping:** a `private.stamp_owner` trigger sets the owner from `auth.uid()` and `auth.jwt()->>'email'` for learner requests, whatever the client sent.
- **Likes:** `porch_likes` and `source_likes` tables. `porch.like_count` and `sources.like` are kept in step by a SECURITY DEFINER trigger in the private schema.
- **RLS on all 10 tables.** All table rights are revoked from anon and authenticated, then granted back **per column**:
  - Public reads: `porch` (`new_id, created_at, text, source, like_count`), comments (`id, created_at, message, sourceId`), and `sources` display fields.
  - Owner-only: profile reads (5 display columns), notifications (read and mark-read), `user_activity`, like rows.
  - `contact_messages`: insert-only and length-bounded.
- **Functions:** EXECUTE on public functions revoked from anon and PUBLIC, and from the defaults too.
- **Backfill:** `private.backfill_legacy_owners()`, server-only and idempotent.
  - It matches by exact, case-insensitive email to **exactly one** account, and turns like arrays into rows.
  - It returns linked and unmatched counts per table. It **never guesses**: unmatched and ambiguous rows stay unlinked and are counted.
  - Run it after a backup, on staging first.
- **Rollback:** restores the pre-hardening access and keeps the additive data (owner IDs, like rows). For production, the rollback must be regenerated from the real inventory, so it restores exactly what production had.

### 4.3 `20261221000300_learning_foundation.sql`: additive

The 14 tables designed in [06 §3.2](./06-data-model.md#32-learning-records-phase-02a-migration-0300), with three trust levels.

| Level | Tables | Who writes them |
|---|---|---|
| Issued | `placements`, `learning_plans`, `plan_revisions` (append-only), `scheduled_sessions` (with the issued `requirements` and `reviews`), `task_occurrences`, `private.lesson_check_keys` | The server issuer only. Clients have **no write grant**. |
| Learner | `learner_profiles`, `exercise_evidence`, `reflections`, `study_time`, `sync_events` | The learner, under RLS. Owner stamped by default `auth.uid()`; no client grant on `user_id`. |
| Verified | `lesson_attempts`, `knowledge_check_results` (append-only), `completion_events` (append-only), `review_schedules` | Only through SECURITY DEFINER functions |

The verifying functions:

- **`submit_knowledge_check`** computes correctness from the private keys. The check must be part of the learner's open issued session, and the explanation and answer are revealed after the 2nd attempt.
- **`complete_session`** completes only when every requirement has verified evidence. It is idempotent by `client_event_id`, never considers time, and creates the spaced reviews at +2/+7/+21/+60 days.
- **`start_session`** records the attempt.

Integrity rules:

- Every private row has `user_id`.
- Children use composite `(parent_id, user_id)` foreign keys, so a row can never point at another learner's parent.
- Account deletion cascades.

**Open decision (owner):** the issuer writes engine-issued records with the service role, inside one narrow server module, using the verified user's ID (§10, decision 2). Learner operations never use the service role.

## 5. Security test evidence

### 5.1 Environment

| Item | Value |
|---|---|
| Target | **Local disposable Supabase stack**, `supabase start`, project id `slavo-local`, ports 56320–56329 (separate from other local projects; no other stack touched) |
| Versions | Supabase CLI 3.1.0, Postgres 17, GoTrue (Auth), PostgREST |
| Services | Database, Auth and REST only (Studio, Realtime, Storage, Edge and Analytics off) |
| Data | Synthetic only: `supabase/seed.sql` (legacy rows on `@example.test` emails, some deliberately unmatched) plus accounts created by the suite through the Auth admin API with random passwords |
| Safety | `tests/db/env.ts` reads the local stack's settings itself and never prints keys. It refuses non-local URLs unless `SLAVO_DB_TARGET=staging` names a project ref, and refuses the production URL. |

**Not run against staging or production.** Results below are for the local reproduction, whose legacy tables are inferred (§4.1).

### 5.2 `yarn test:db` (tests/db/security.test.ts): 19 passed

| Area | Verified |
|---|---|
| Anonymous access | Reads only display columns. `email`, `likes`, `user_id` and `userInfo` are refused (42501), as is `select *`. No reads of 12 private tables. No writes except a bounded contact message (oversized ones refused). No learning RPCs, no backfill. The catalog query confirms no anon or authenticated SELECT grant on any email, like-list or Stripe column, and no anon-executable public function. |
| Ownership backfill | Links by exact email to one account; unmatched rows stay unlinked and counted; a second run changes nothing; like arrays become rows, and the count follows. |
| Cross-account (legacy) | The owner is stamped from the token, and forging `user_id` or `email` is refused. Only the owner edits or deletes posts and comments. One like each, and nobody likes on someone else's behalf. Profiles, notifications and activity are owner-only; Stripe columns are unreadable, and clients can't change subscription state. |
| Learning records | Plans and sessions are invisible across accounts. Client writes to issued and verified tables are refused (sessions, check results, completion events, review schedules). A session won't complete without evidence. Checks are marked from the private keys: another learner's session is "not found", a check outside the session is refused, unknown options and stale lesson versions are refused, and the answer is revealed on the 2nd attempt. Evidence is bound to the learner's own session. Study time never counts. Completion runs once, idempotently, and schedules the 4 reviews; completed history can't be updated, even by the service role; a closed session refuses new answers. Sync events are deduplicated per learner. |
| Authentication | Invalid and expired (forged) tokens are rejected by the API, not treated as anonymous. |
| Current-app compatibility | The column lists and anon-key inserts the current routes use are **refused**: evidence for the 02B dependency (F3). |

### 5.3 Rollback and recovery rehearsal: `scripts/db/rehearse-local.sh`, passed

1. Fresh database: 3 migrations recorded; legacy rows 3, 2, 1, 1, 1.
2. Suite: 19 of 19 passed.
3. Roll back the learning foundation: learning tables gone; legacy rows untouched.
4. Roll back the hardening: anon can read `porch.email` again and RLS is off (pre-hardening state restored); backfilled owners kept; rows untouched.
5. Re-apply both (`supabase migration up`): hardened again, learning tables back, owners and rows intact.
6. Reset and rerun: 19 of 19 passed.

### 5.4 Not done (needs staging)

- The same suite against staging.
- A restore from backup.
- The migrations against the **real** production schema (from the inventory).
- The Playwright cross-account journeys through the app, which need the 02B route changes.

## 6. Authentication architecture

Prepared for 02B; not yet used by routes.

- **`lib/auth/requestIdentity.ts`** (pure) provides `resolveRequestIdentity(request, deps)`, returning `anonymous`, `verified` (with `source: "bearer" | "cookie"`) or `rejected` (with reason and status).
  - An explicit bearer token decides. If it's malformed, invalid or expired, the request is rejected with **no cookie fallback**.
  - A bearer token plus a cookie for a different user (or an invalid cookie) is rejected as `conflicting_credentials`.
  - A bad cookie session is rejected, not treated as anonymous.
  - Cookie-authenticated mutations need an allowed `Origin`, or `Sec-Fetch-Site: same-origin`, or they get 403 `cross_site_request`. Bearer requests are exempt.
  - Multiple `Authorization` headers count as malformed.
  - It works with `Request` (App Router) and Node requests (Pages Router).
  - 10 unit tests.
- **`lib/auth/requestIdentity.server.ts`:**
  - Supabase Auth verification on every request;
  - allowed origins from `NEXT_PUBLIC_BASE_URL`;
  - `supabaseAsLearner(token)`, a per-request client that carries the learner's token so RLS applies.
- **Web (02B):** `@supabase/ssr` (approved, not installed) for HTTP-only cookie sessions.
  - It plugs in as `readCookieSession`, with PKCE for sign-in, OAuth callbacks, email confirmation and password recovery through `/auth/callback`.
  - Sign-out clears the cookie.
  - Existing Pages Router bearer routes keep working: `getVerifiedUser` becomes a thin wrapper.
- **Mobile:** Supabase Auth in the same project, with PKCE.
  - The session is stored in `expo-secure-store`: Keychain or Keystore, never AsyncStorage for tokens.
  - Requests send a bearer access token, and refresh tokens rotate.
  - There's no cookie path on mobile.

## 7. Shared API contract

- **`lib/learning/api/contracts.ts`** holds the v1 types: the envelope, error codes, and every endpoint's request and response.
  - Endpoints: active plan, plan settings, today, lesson, checks, evidence, reflection, completion, study time, progress, reviews, sync.
  - It is client-safe, with type-only imports, enforced by a unit test.
  - Clients send the `Slavo-Api-Version` header.
  - Every mutation carries `clientEventId`, except a single check answer: each answer is a new attempt. In a sync batch every event has one.
  - Completion takes **no** done flag, score or duration.
- **[15 §4](./15-mobile-and-microlearning-architecture.md#4-api-contracts)** is refined to match:
  - versioned `/api/v1/me/*` paths;
  - the check and completion flow over the verifying functions;
  - sync with at most 50 events, applied in order;
  - `NOT_FOUND` for other learners' resources.

## 8. Independent improvements

| Item | Result |
|---|---|
| Report 14 duplicate | Removed. The two halves were byte-identical: 1,023 lines became 510. |
| Light days | `engine.2026-12-21.1`, microlearning plans only. A day below half its capacity takes the next **prerequisite-ready** unit early, after due reviews: the next lesson section, practice or project whose prerequisites are finished. The month's check-in is never taken early. A unit that fits in a day is taken only whole, so there's no filler and nothing repeats. When the next section doesn't fit a gap, another ready activity can use it. |
| Section fit | In microlearning plans, a split lesson is cut **only between sections**, so every part's content equals its minutes. A test checks every split part in all 60 schedules. |
| Legacy fingerprints | Unchanged. The pinned 01C schedules still match. |
| Two-week tracking | The `afz-value-log` project ("Two-week AI value log", 15 min) is scheduled at least 14 days after the measure-value lesson (or in the month's last 5 study days if needed). Microlearning plans only; AI From Zero template `tpl.2`. It is **optional**: if a plan fits only without it, the engine leaves it out instead of reporting a no-fit (`plan.projects` then doesn't list it). Without this rule the default AI From Zero schedule (24 × Mon/Wed/Fri) stopped fitting for 12 of 28 start dates; with it, all 28 fit and 16 include the log. The lesson is now finishable in one session: set up the log, then practise the decision on a fictional log. |
| Labelled examples | `illustration: "fictional" \| "hypothetical"` on blocks, shown as a "Fictional example" or "Hypothetical claim" badge. 29 blocks are labelled across 16 lessons, and invented figures are rewritten as "Suppose…". The validator rejects an unlabelled percentage, time saving or multiplier. All 18 lessons stay `preview`. |
| PDF accessibility | A tagged PDF: `/MarkInfo`, `/Lang en-GB`, a structure tree (H1–H4, P, L/LI/LBody), MCIDs and a ParentTree, footers as pagination artifacts, `/Tabs /S`, Title, and DisplayDocTitle. 9 tests. **Not formally PDF/UA:** no XMP, and the font isn't embedded. |

**Light days, before and after** (studied days with under half the session; full matrix in the tests):

| Plan | engine.2026-12-20.1 | engine.2026-12-21.1 |
|---|---|---|
| AI for Marketing, 6 months, 24 × 5 | 38 of 106 | 34 of 103 |
| AI for Marketing, 9 months, 24 × 5 | 69 of 157 | 50 of 142 |
| AI for Marketing, 12 months, 24 × 5 | 92 of 210 | 66 of 189 |
| AI for Marketing, 6 months, 12 × 7 | 49 of 165 | 19 of 148 |
| AI From Zero, 3 months, 12 × 7 | 24 of 86 | 4 of 79 |

The days freed become empty catch-up days. The light days that remain are mostly recall-only days after a month's new work is done. Filling them would need new content, not padding.

**Trade-off for your decision:** splitting only between sections means **AI From Zero at 12 minutes × 5 days (full scope) no longer fits**: month 2 comes up 10–15 minutes short. The engine offers "Focus on the core skills", "Use 24-minute Skill Builder sessions" or "Add Saturday", and the core plan at 12 × 5 fits. Before, it fit only because some days held lesson content longer than their time. 35 of 60 schedule combinations fit, against 36 before.

## 9. Test results

Final run, 2026-12-21:

| Check | Result |
|---|---|
| `yarn typecheck` | Passed |
| `yarn lint` | 0 errors, 78 warnings (unchanged baseline) |
| `yarn test` (Vitest) | 223 passed in 17 files (196 at the end of 01D) |
| `yarn build` | Passed; `public/sitemap-0.xml` restored afterwards |
| `yarn test:smoke` (Playwright) | 96 passed. The `NoFallbackError` lines in the server log come from the 404 tests, as in earlier phases. Screenshots: [`screenshots/phase-02a/`](./screenshots/phase-02a/) |
| `yarn test:db` (local disposable stack, **not staging**) | 19 passed (§5.2) |
| `scripts/db/rehearse-local.sh` | Passed (§5.3) |

## 10. Owner actions and decisions

1. **Run [`readiness-inventory-v2.sql`](./sql/readiness-inventory-v2.sql)** in the production SQL editor (parts A–C; D optional, counts only) and share the CSVs.
2. **Decide on issuance** (§4.3): approve the narrow server issuer using the service role for engine-issued records only. The alternative is signed issuance verified in the database (more work).
3. **Create a staging Supabase project** (free tier is enough) and take a backup. Then:
   - share its project ref and keys **through Vercel or a local `.env.staging`, never in chat**;
   - add `http://localhost:3000/**` and the preview URLs to its redirect allow-list.

   Then run `SLAVO_DB_TARGET=staging … yarn test:db` and a restore rehearsal.
4. **Decide on the backfill policy:** unmatched rows stay unlinked (the recommendation), or are reviewed by hand.
5. **Decide on 12-minute AI From Zero** (§8): accept "core" or "add a day", shorten month 2, or allow within-section splits again.
   Also confirm that the two-week value log may be left out of plans that fit only without it.
6. Still open from earlier phases:
   - Stripe test-mode verification of `invoice.paid` and subscription updates (the expiry job stays off until then);
   - `ASSESSMENT_HANDOFF_SECRET` and `CRON_SECRET` on Vercel;
   - the Supabase redirect allow-list;
   - content review of the 18 preview lessons (now with labels).

## 11. Remaining production risks

- Until hardening ships (with 02B), production keeps whatever access it has today. If that's the default (F3/F4), emails and like lists are readable, and rows writable, with the public anon key.
- The inferred baseline may differ from production. Column types and constraints must be reconciled before 0200 runs there.
- No restore has been rehearsed.
- Backfill quality depends on email history. Changed emails stay unlinked, and those rows can't be edited through the API until they're linked.
- Unverified Stripe renewals: the expiry job stays off.

## 12. Proposed scope for Phase 02B: cookie sessions, hardened routes, saved progress

**Prerequisites:** the inventory reconciled, staging available, decisions 2 and 4 made.

1. **Staging:**
   - apply 0100 (or reproduce from the inventory), 0200 and 0300;
   - run `yarn test:db` against staging;
   - rehearse a restore.
2. **Auth:**
   - install `@supabase/ssr` and wire `readCookieSession`;
   - add `/auth/callback` (PKCE, confirmation, recovery) and middleware for `/app/*` and `/start`;
   - make `getVerifiedUser` delegate to `resolveRequestIdentity`.
3. **Routes:**
   - every learner route uses `supabaseAsLearner`;
   - public column lists;
   - likes as rows;
   - fix `contact.ts` (F7);
   - move the dashboard insert to the API.

   Playwright cross-account suite on staging.
4. **Persistence:**
   - the issuer module (plan revisions, sessions, keys);
   - the `/api/v1/me/*` routes from the contract;
   - `/app/today` and `/app/plan` on saved plans;
   - regeneration preserves history (`effective_from`).
5. **Production:** after staging passes and with your explicit approval, run the backfill and 0200/0300 in a maintenance window, together with the 02B deploy.

**Out of scope:**

- the mobile app;
- new tracks;
- runtime AI curriculum;
- the expiry job until Stripe is verified.

Phase 02A is complete and stopped here for review.
