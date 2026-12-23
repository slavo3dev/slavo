# 18 — Phase 02B.1 Report: Authentication, Database Security and Mobile-Ready Backend Integration

Date: 2026-12-21 · Branch: `develop` (uncommitted) · Base commit: `bd3b536` (Phase 02A)

This report is for review before Phase 02B.2 starts.

- Nothing is committed, pushed or deployed.
- **No production database was read or changed.** No migration was applied to production. Learning persistence is still off.
- All database, smoke and integration testing ran on a **local, disposable Supabase stack** (`slavo-local`, Docker) with synthetic accounts.
  - It was **not** a staging project: none was available.
  - It was **not** production. **A local pass is not the production readiness gate, and the gate is not passed.**

---

## 1. Summary

The production inventory and staging credentials were **not supplied**. So this phase completed everything that doesn't depend on them (items 1–7 of the brief) and documents items 8–9 as blockers (§9).

1. **Cookie sessions with `@supabase/ssr`.** The web session moved from `localStorage` to a first-party cookie, `sb-slavo-auth`. Existing learners' sessions move over once, so nobody is signed out (§2).
2. **Every sign-in flow** goes through the server:
   - `/auth/callback` exchanges the PKCE code from OAuth and email links;
   - `/auth/confirm` verifies the email token hash for sign-up, recovery, invite, email change and magic links;
   - `POST /auth/signout` signs out, with an origin check;
   - a Next.js 16 `proxy.ts` refreshes the session on page loads.
3. **One identity rule for web and mobile.** `requireLearner` wraps `resolveRequestIdentity`:
   - bearer first, with no cookie fallback;
   - conflicting credentials are rejected;
   - CSRF checks apply to cookie mutations.
4. **Every learner route uses a verified, learner-scoped client** (`supabaseAsLearner`), so RLS enforces ownership. No route uses the service role. This fixes finding F3 from report 17.
5. **Legacy routes fixed** to work under the hardened schema:
   - Porch posts, comments, likes, notifications, resources, dashboard activity and contact;
   - public reads use public column lists only.
6. **Migration `20261221000400_auth_integration.sql`** (with a rollback):
   - "is this mine" functions that don't expose `user_id`;
   - a trigger that creates comment notifications;
   - the **narrow issuer** `issue_plan` / `issue_session` (approved decision);
   - the service role loses direct writes on all 14 learning tables.
7. **Tests** (all local):
   - 10 two-account browser integration tests;
   - 26 database security tests;
   - 18 API security unit tests;
   - 7 issuer tests;
   - a backup and restore rehearsal;
   - smoke tests now run against the local stack, never production.
8. **Approved product decisions:**
   - when the optional AI value log is left out, the plan and the PDF now say so and why;
   - 24-minute sessions are marked "(recommended)";
   - 12 minutes is labelled as the core curriculum.

**Deployment coupling (important).** The new route code reads hardened-schema columns (`like_count`, like rows, the viewer functions), and the hardened schema refuses the old code. **The code and migrations 0200–0400 must ship together**, in one maintenance window, after staging passes and with your approval. Until then this branch is **not deployable to production**:

- a production build against today's database logs `42703` (missing column);
- it renders an empty Porch.

## 2. Session architecture

| Piece | Behaviour |
|---|---|
| Browser client (`lib/supabase/index.ts`) | `createBrowserClient` stores the session in the cookie `sb-slavo-auth`. The value is base64url JSON, split into `.0`, `.1` … chunks when large. PKCE is the default flow. |
| Cookie attributes (`lib/supabase/config.ts`) | `Path=/`, `SameSite=Lax`, `Secure` on HTTPS, maximum age 400 days, **not HttpOnly** (trade-off below). |
| Legacy move | On first load, a session in the old `localStorage` key (`sb-<ref>-auth-token`) is copied into the cookie and the old key removed. `sessionReady` resolves after the move; `useSupabaseUser`, `RequireSession` and `lib/auth/client.ts` wait for it. |
| `proxy.ts` | Page requests that carry the cookie call `getSession()`. When the access token is near expiry, `@supabase/ssr` refreshes it and writes new cookies to the request and response, with `Cache-Control: private, no-store`. API routes, `/auth/*`, static files and images are excluded. It makes no authorisation decision. |
| `/auth/callback` (`app/auth/callback/route.ts`) | `exchangeCodeForSession(code)`, then a 303 redirect to a safe return path. A missing or bad code goes to `/login?error=link`, without detail. |
| `/auth/confirm` (`app/auth/confirm/route.ts`) | `verifyOtp({ token_hash, type })` for the allowed types: `signup`, `email`, `recovery`, `invite`, `email_change` and `magiclink`. Tokens are capped at 512 characters. Recovery goes to `/update-password`. |
| `POST /auth/signout` | An unconditional origin check (403 `CROSS_SITE_REQUEST`), then `signOut({ scope: "local" })`, which signs out this browser only, and a redirect to `/`. |
| `/auth/login`, `/auth/logout` | These replace the old catch-all `pages/auth/[authid].tsx`. Login redirects to `/login`; logout signs out locally, then returns home. |
| Redirect targets | `authCallbackUrl(origin, next, type)` builds the redirect for OAuth, sign-up and recovery from the current origin. The hard-coded `slavo.io` recovery URL is gone. `next` passes through `safeReturnPath`. |

**Why the cookie is not HttpOnly.**

- Report 17 proposed HttpOnly cookies. But the existing Pages Router screens (Porch, dashboard, account, AI Mentor) use the browser Supabase client, which must read the session.
- Making the cookie HttpOnly would mean rewriting every one of those screens to go through server routes. That rewrite is larger than this phase.
- What protects the session today:
  - `SameSite=Lax` and `Secure`;
  - the strict CSRF rules (§3);
  - no third-party scripts that handle the session;
  - React escaping.
- **Recommendation:** revisit this in Phase 03, when the legacy screens move to the App Router.

**Mobile.** The mobile app is not built. It will send `Authorization: Bearer <access token>` and never cookies (doc 15 §8). The server side is ready: every route accepts bearer tokens through the same `requireLearner`.

## 3. Identity rules (web and mobile)

`requireLearner(req, res)` (`lib/auth/server.ts`) returns `{ user, db, source }`, where `db` is `supabaseAsLearner(token)`. Otherwise it answers 401 or 403 with `{ message, code }`.

| Request | Result |
|---|---|
| Valid bearer token | Verified (`source: "bearer"`). Cookie mutations' CSRF rules don't apply. |
| Invalid, expired or malformed bearer token | 401. **No fallback** to a cookie. |
| Bearer and a cookie for a different user, or a corrupt cookie | 401 `conflicting_credentials`. |
| Bearer and a cookie holding the same token | Verified once. |
| Valid cookie only, safe method | Verified (`source: "cookie"`). |
| Valid cookie only, mutation | Needs an `Origin` in the allow-list or equal to the request host (or `x-forwarded-host`). With no `Origin`, it needs `Sec-Fetch-Site: same-origin`. Otherwise 403 `cross_site_request`. `Origin: null` is refused. |
| Corrupt cookie only | 401 `invalid_session`, not treated as anonymous. |
| No credentials | Anonymous. Learner routes answer 401. |

- API routes **never refresh** tokens; only the proxy does, on page loads.
- Identity is never read from a request body.
- Verification calls Supabase Auth (`auth.getUser`) on each request.

## 4. Route migration

Every route below verifies the learner and uses the learner-scoped client. Public reads use a sessionless anon client (`lib/supabase/public.ts`) and public column lists.

| Route | Change |
|---|---|
| `GET /api/porch/feed`, `/porch`, `/porch/[id]` pages | Public columns `new_id, created_at, text, source, like_count` (`PORCH_PUBLIC_COLUMNS`). No emails, no like lists. |
| `GET /api/porch/viewer` | Which posts are mine (`my_porch_posts()`) and which I liked (own like rows). |
| `PATCH/DELETE /api/porch/[id]` | Learner client; RLS limits it to the learner's own posts. Another learner's post returns 404. |
| `POST /api/porch/[id]/like`, `/api/sources/[id]/like` | Like rows (`lib/likes/toggle.ts`): delete my row, otherwise insert one. The count comes from the parent row, which a trigger keeps up to date. |
| `POST /api/createDailyUpdate`, `/api/createSource` | Learner client; `user_id` is stamped by the database. |
| Comments (`lib/comments/handlers.ts`, `/api/postPorchComments`) | Reads are public, with `my_comment_ids()` for ownership. Writes use the learner client. Another learner's comment returns 404. Notifications are created by a database trigger, not the route. |
| `/api/notifications`, `/api/notifications/read` | Learner client only; there is no admin client in these routes. |
| `/api/getUserActivity`, `/api/updateUserActivity` | Learner client. PATCH creates the activity row if it's missing, which replaces the dashboard's direct browser insert. |
| `/api/sources/viewer`, `/free-resources` | `SOURCE_PUBLIC_COLUMNS`; "liked by me" from own like rows. |
| `POST /api/contact` (F7) | POST only, `no-store`, rate limited (5 per 10 minutes, shared limiter), and strict parsing with bounded fields and email validation (`lib/contact/parse.ts`). It inserts without reading back and doesn't echo input. |

## 5. Migration `20261221000400_auth_integration.sql`

Additive and reversible; the rollback is `supabase/rollback/20261221000400_auth_integration.down.sql`.

- **`my_porch_posts()`, `my_comment_ids(table, source)`:** SECURITY DEFINER, granted to `authenticated`. They return IDs only, never `user_id` or emails.
- **`private.notify_porch_author()` with trigger `porch_comments_notify`:** after a comment insert, notifies the post's author (unless they wrote the comment) with a neutral message.
- **The narrow issuer (approved decision).**
  - **`issue_plan(...)`:**
    - takes an advisory lock per learner;
    - records the optional placement;
    - for the same track, adds a revision to the active plan; for another track, archives the old plan and supersedes its open sessions;
    - supersedes sessions from `effective_from` onward, so completed history is never touched.
  - **`issue_session(...)`:**
    - only for the current revision of an active plan, on a date inside the plan;
    - idempotent per revision and date;
    - stores the answer keys, and refuses a key that changed without a lesson version bump (23514);
    - requires keys for every check requirement.
  - Both are granted **only** to `service_role`; `public`, `anon` and `authenticated` cannot call them.
- **The service role loses** `insert`, `update`, `delete` and `truncate` on all 14 learning tables, so the privileged key can't write learner records except through the two issuer functions.
- **`lib/learning/persistence/issuer.server.ts`** (server-only) is the only caller.
  - It builds requirements from the same rules as `blockStatus`; elapsed time is never a requirement.
  - It builds review offsets, tasks and check keys.
  - It throws if a lesson's content changed without a version bump.
  - **No route calls it yet.** Persistence stays off until the gate passes (02B.2).

## 6. Decisions applied

| Decision | Where |
|---|---|
| Narrow server-only issuer; never for ordinary learner operations | Migration 0400 (issuer RPCs only, direct writes revoked); `issuer.server.ts`; DB tests "issuer-only access" and "service role direct-write refusal" |
| Unmatched legacy records stay unlinked and preserved | The 0200 backfill is unchanged; no row is deleted. Unlinked rows are readable publicly and not editable through the API until they're linked. |
| 12-minute core curriculum accepted; 24 minutes recommended | `ProfileSteps.tsx`: 24 minutes is labelled "(recommended)"; 12 minutes says it fits the core curriculum. The default stays 24. |
| The optional value log may be left out, with an explanation | The engine records `plan.omittedProjects` with a reason. The plan preview shows a "Left out:" note under Projects, and the PDF lists it. `ENGINE_VERSION` is now `engine.2026-12-21.2` and `ROADMAP_VERSION` `roadmap.2026-12-21.2`. Scheduling is unchanged, and the legacy fingerprints pass unregenerated. |
| Keep the design system | Existing tokens and primitives only. |
| Independent of LearningWar | No shared branding, content or data. |

## 7. Files

**New:**

- `lib/supabase/config.ts`, `lib/supabase/public.ts`
- `lib/auth/cookieSession.ts`, `lib/auth/ssrServer.ts`, `lib/auth/authRoutes.server.ts`
- `proxy.ts`
- `app/auth/callback/route.ts`, `app/auth/confirm/route.ts`, `app/auth/signout/route.ts`
- `pages/auth/login.tsx`, `pages/auth/logout.tsx` (these replace the deleted `pages/auth/[authid].tsx`)
- `lib/likes/toggle.ts`, `lib/contact/parse.ts`
- `lib/learning/persistence/requirements.ts`, `lib/learning/persistence/issuer.server.ts`
- `supabase/migrations/20261221000400_auth_integration.sql`, `supabase/rollback/20261221000400_auth_integration.down.sql`
- `scripts/db/backup-restore-local.sh`, `scripts/test/local-app.mjs`
- `tests/integration/helpers.ts`, `tests/integration/auth.spec.ts`
- `tests/smoke/auth.spec.ts`
- `tests/unit/persistence.test.ts`

**Changed:**

- Auth: `lib/auth/requestIdentity.ts`, `requestIdentity.server.ts`, `server.ts`, `client.ts`, `returnPath.ts`, `useSupabaseUser.ts`, `lib/supabase/index.ts`.
- Auth UI: `components/Auth/*` (login, create account, reset and update password), `components/app-shell/RequireSession.tsx`, `pages/login.tsx`.
- Routes: all those listed in §4, plus `lib/porch/public.ts`, `lib/sources/public.ts` and `lib/comments/handlers.ts`.
- Pages and forms: `pages/dashboard.tsx`, `pages/free-resources.tsx`, `pages/porch/*`, `components/ContactForm/ContactForm.tsx`.
- Engine and roadmap: `lib/learning/curriculum/engine.ts`, `types.ts`, `lib/learning/roadmap/roadmap.ts`, `components/Learning/onboarding/PlanPreview.tsx`, `ProfileSteps.tsx`.
- Config: `supabase/config.toml` (local site URL and redirect allow-list), `playwright.config.ts`, `package.json` (`@supabase/ssr` 0.12.7, `test:integration`).
- Tests and scripts: `scripts/db/rehearse-local.sh`, `tests/db/security.test.ts`, `tests/unit/api-security.test.ts`, `tests/unit/microlearning.test.ts`, `tests/smoke/onboarding.spec.ts`.

## 8. Test results

Run on 2026-12-21. **Environment for every database-backed result: the local disposable stack (`slavo-local`).**

| Check | Result |
|---|---|
| `yarn typecheck` | Pass |
| `yarn lint` | 0 errors, 78 warnings (the same baseline) |
| `yarn test` (Vitest) | 18 files, **236 passed** |
| `yarn build` (the repository `.env`, which points at production) | Succeeds. It logs one expected `42703` (column `like_count` doesn't exist yet in production; see the coupling in §1), so the static Porch pages render empty. `public/sitemap-0.xml` was restored afterwards. |
| `yarn test:db` (local, fresh reset) | **26 passed** |
| `scripts/db/rehearse-local.sh` (local) | Passed: apply, roll back 0400 and 0300, re-apply, suite 26/26, issuer privilege check |
| `scripts/db/backup-restore-local.sh` (local) | Passed: `pg_dump`, then `pg_restore` into a fresh database, with identical rows, RLS, policies, column and function grants, and users |
| `yarn test:smoke` (production build on the local stack, port 3100) | **102 passed**, including the new 390 px and 1440 px auth screens. The `NoFallbackError` log lines come from the intended 404 tests. |
| `yarn test:integration` (local) | **10 passed**: cookie sign-in, legacy move, two-account isolation, direct REST API, CSRF, credential rejection, two-browser sign-out, proxy refresh, recovery and sign-up links (with replay refused), callback errors |

**Not run:**

- anything against staging or production;
- a real GitHub OAuth round trip: the local stack has no GitHub app. The callback's code exchange is covered with email PKCE and the error paths.

Screenshots: [`screenshots/phase-02b1/`](./screenshots/phase-02b1/)

- `login-link-error-390.png`, `login-link-error-1440.png`;
- `maya-390-1-plan.png`, `maya-1440-1-plan.png`.

**Note on `.next`:** the smoke and integration runs build the app against the local stack. The `.next` folder left behind is that local build. Run `yarn build` again before any manual production check.

## 9. Blockers (items 8 and 9 of the brief)

1. **Production inventory not supplied.** Migrations 0100–0400 are still reconciled only against the code-derived baseline.
   - Before 0200 can run in production, the output of `sql/readiness-inventory-v2.sql` must confirm the column types, constraints, existing policies and grants.
   - It must also confirm whether `comments` has a `created_at` column: the code assumes it doesn't.
2. **No staging project.** None of these has run against real Supabase hosting:
   - the migrations;
   - `SLAVO_DB_TARGET=staging yarn test:db`;
   - the integration suite;
   - the backup and restore rehearsal.

   The scripts are ready; they refuse non-local targets unless explicitly configured.
3. **The readiness gate is still blocked**, so persistence stays off. It needs:
   - items 1 and 2;
   - a staging pass;
   - your approval.

## 10. Content readiness

- Unchanged: 18 written lessons, all `status: "preview"`, awaiting content review.
- No lesson text changed in this phase, so `LESSONS_VERSION` is unchanged.

## 11. Limitations

- **The session cookie is readable by page scripts** (§2 trade-off).
- **Untested locally:**
  - GitHub OAuth end to end;
  - the hosted email templates.
- **No `/api/v1/me/*` routes yet.** The contract exists; the routes come in 02B.2.
- **The issuer isn't called by any route**, and nothing is saved.
- **Unlinked legacy rows** stay public and read-only through the API until they're linked.
- **Proxy refresh happens only on page loads.** A long-open tab whose token expires gets refreshed by the browser client itself (supabase-js auto-refresh), which writes the cookie.

## 12. Security status

- **Fixed in code, enforced in the local schema:**
  - F3: anon-key writes with no user token;
  - F4: emails and like lists exposed;
  - F7: the contact route.

  They're fixed in production only when 0200–0400 and this code ship together.
- **Service role:**
  - no route uses it;
  - the only server code that holds it for learning records is `issuer.server.ts`, which can only call the two issuer functions;
  - the test runner holds the local stack's key only.
- **Secrets:** none printed or committed, and no secret has a `NEXT_PUBLIC_` prefix. The test runner reads local keys from `supabase status` and refuses a non-local stack.
- **Tokens and links:**
  - CSRF: cookie mutations and sign-out require the site's own origin;
  - email links are single use (replay was refused in the integration test);
  - callback errors carry no detail.
- **Still off:**
  - the subscription expiry job (Stripe renewal not yet verified);
  - learning persistence;
  - production migrations.

## 13. Owner actions

1. **Run the inventory** (`sql/readiness-inventory-v2.sql`, parts A–C) on production and share the CSVs.
2. **Create a staging project** and share its keys through Vercel or a local `.env.staging`, never in chat.
3. **Supabase Auth settings** (staging first, then production):
   - Email templates (confirm sign-up, reset password, magic link, change email, invite): link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=<type>`, where `<type>` is `signup`, `recovery`, `magiclink`, `email_change` or `invite`.
   - Redirect allow-list: `https://www.slavo.io/auth/callback`, `https://www.slavo.io/**` and the preview URLs.
4. **GitHub OAuth:** keep the app's callback URL as the Supabase project's `/auth/v1/callback`. Supabase then sends learners to `/auth/callback` on the site.
5. **Approve the cookie trade-off** (§2), or ask for the HttpOnly rewrite in a later phase.
6. **Still open from earlier phases:**
   - Stripe test-mode verification of `invoice.paid` and subscription updates;
   - `ASSESSMENT_HANDOFF_SECRET` and `CRON_SECRET` on Vercel;
   - content review of the 18 preview lessons.

## 14. Next phase: 02B.2, saved progress (after approval)

**Prerequisites:**

- the inventory reconciled;
- staging available, with 0100–0400 applied there and `yarn test:db`, the integration suite and the restore rehearsal all passing;
- your approval.

**Scope:**

1. `/api/v1/me/*` routes from `lib/learning/api/contracts.ts`: active plan, settings, today, lesson, checks, evidence, reflection, completion, progress, reviews and sync. All use `requireLearner` and the learner client; plans and sessions are issued only through `issuer.server.ts`.
2. `/app/today` and `/app/plan` on saved plans. Regeneration keeps completed history (`effective_from`).
3. Integration tests for saved progress across two accounts, on staging.
4. Production: with your explicit approval, the backfill and 0200–0400 in a maintenance window, together with this code.

**Out of scope:**

- the native mobile app;
- new tracks;
- runtime AI curriculum;
- the expiry job until Stripe is verified.

Phase 02B.1 is complete and stopped here for review.
