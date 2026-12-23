# 12 — Phase 01A Implementation Report: Application Foundation & Academy Catalog

Date: 2026-12-17 · Branch: `develop` (uncommitted) · Base commit: `4ff4be5` (Phase 00 redesign)

This report is for review before Phase 01B starts. Nothing is committed, pushed or deployed, and no database changes were made.

---

## 1. Summary

| Task | Result |
|---|---|
| 1. Baseline | Recorded before any change (§8.1). All checks were green. |
| 2. App Router | `app/` now runs alongside `pages/`. It has a root layout, shared metadata and fonts, three route-group layouts (marketing, onboarding, workspace), and error and not-found boundaries. The new routes use Server Components. |
| 3. UI primitives | 13 primitives in `components/ui/`, built on the existing tokens, with accessibility wiring and unit tests. |
| 4. Catalog | A typed catalog in `lib/learning/catalog/`: 4 academies, 22 tracks, 18 professions and 15 prerequisite skills, plus validation. |
| 5. Academy pages | `/academies`, `/academies/[academy]` (4 pages) and `/tracks/[track]` (22 pages), all statically generated. `/learn` is kept, and no redirects were added. |
| 6. Return path | `/login?next=` is validated for same-site paths. It works for email login, GitHub OAuth, sign-up confirmation and the login modal. |
| 7. Security | Fixed 17 API routes plus their callers. Emails no longer leave the server through the app. Fixed the Stripe renewal bug. Removed 3 dead endpoints. Database-level blockers are documented (§6). |
| 8. Tests | Unit tests: 23 → 78. Smoke tests: 13 → 76. Typecheck, lint and build pass (§8). |
| 9. Docs | This report, plus updates to docs 01, 02, 06, 08, 09 and the README. |

---

## 2. Implemented features

### 2.1 App Router foundation (Task 2)

| File | Purpose |
|---|---|
| `app/layout.tsx` | Root layout. It imports `styles/globals.css` and applies the shared fonts as CSS variables on `<html>`. It also sets site metadata (title template, Open Graph, Twitter, manifest, icons), `viewport.themeColor`, GA and Speed Insights. |
| `app/providers.tsx` | A client provider that supplies the same `UserInfoContext` as `pages/_app.tsx`, using the shared `useSupabaseUser` hook. |
| `app/(marketing)/layout.tsx` | Public pages, with the same `MainNavigation` and `Footer` as the Pages Router (`components/app-shell/MarketingChrome.tsx`). Blog categories for the nav are read on the server at build time. |
| `app/(marketing)/error.tsx` | Error boundary for public pages. |
| `app/(onboarding)/layout.tsx`, `loading.tsx` | Focused layout (logo and an Exit link, no nav or footer) for `/start` in Phase 01B. **No routes yet.** |
| `app/(workspace)/layout.tsx`, `loading.tsx` | Signed-in workspace layout, marked noindex. `RequireSession` sends signed-out visitors to `/login?next=…`. **No routes yet:** `/app/*` needs persistence (Phase 2). |
| `app/not-found.tsx` | Branded 404 with the marketing chrome. It is used for unknown academies or tracks and for unmatched URLs. |
| `app/global-error.tsx` | Last-resort boundary, in case the root layout fails. |
| `lib/site.ts` | Shared site metadata used by `pages/_app.tsx` and `app/layout.tsx`. |
| `lib/fonts.ts` | One `next/font` setup (Geist, Geist Mono, DM Serif Display) shared by both routers. |
| `lib/auth/useSupabaseUser.ts` | Session hook shared by both routers, extracted from `_app.tsx`. |

**Rules followed:**
- **No route exists in both routers.** `app/` contains only `/academies`, `/academies/*` and `/tracks/*`. None of these exist in `pages/`.
- **Nothing was migrated.** The homepage, blog, Porch, auth and Stripe routes stay in the Pages Router.
- **Tailwind scans `app/`.** It was added to the content paths in `tailwind.config.js`.
- **The design guardrail test scans `app/`.** It was added to the scanned directories in `tests/unit/design-system.test.ts`.
- **Shared components now work under both routers.** `MainNavigation`, `BlogDropDown`, `LoginForm` and `CreateAccount` moved from `next/router` to `next/navigation` hooks, which Next also provides to Pages Router pages. `MainNavigation` and `Subscribe` are marked `"use client"`.

**Behavior notes:**
- Moving between a Pages Router page and an App Router page is a full page load. This is expected while both routers coexist.
- The Pages Router's route-change progress bar (`SmallRouteLoader`) does not run on App Router pages.
- Next added its plugin and `.next/types` includes to `tsconfig.json`. This is the standard App Router change.

### 2.2 Shared UI primitives (Task 3)

All primitives are in `components/ui/`. `index.ts` exports them all; only `Dialog` is a Client Component.

| Primitive | Accessibility |
|---|---|
| `Button`, `ButtonLink`, `buttonClasses` | `type="button"` by default; visible focus ring; variants primary, accent, secondary, ghost and inverse |
| `Card` | Can render as `section`, `article`, `li` or `aside`; tones default, highlight (accent on tint) and dark |
| `Badge` | Meaning is carried in the text, never by color alone |
| `Input`, `Textarea`, `Select` | Required `id`; `<label for>`; hint and error linked with `aria-describedby` and `aria-invalid` |
| `RadioGroup`, `Checkbox` | `fieldset` and `legend`; each option has a label; selected option highlighted with the accent |
| `Dialog` | Built on the native `<dialog>`, so the browser traps focus and closes it on Escape. It is labelled by its title, has a Close button, and returns focus to the trigger. |
| `PageHeader` | Exactly one `h1`; optional serif variant for editorial pages |
| `ProgressBar` | `role="progressbar"` with a required accessible name and its value |
| `EmptyState`, `Skeleton`, `LoadingStatus` | The skeleton is `aria-hidden` and pulses only when reduced motion is off; `LoadingStatus` announces loading to screen readers |

The new pages use these primitives. Existing pages were not refactored onto them.

### 2.3 Academy and track catalog (Task 4)

The catalog is in `lib/learning/catalog/` (`types.ts`, `reference.ts`, `academies.ts`, `tracks.ts`, `index.ts`).

- **Catalog version:** `2026-12-17.1` (`CATALOG_VERSION`). Every academy and track carries it.
- **Each track defines:**
  - stable `id` and `slug`;
  - `academyId`;
  - name, summary and description;
  - audience type and summary;
  - relevant `professions` (IDs from the onboarding list in [03](./03-onboarding-and-assessment-engine.md), or `*` for all);
  - beginner and intermediate support;
  - coding level and summary;
  - `durationsMonths` (a subset of 3, 6, 9 and 12);
  - outcomes;
  - `prerequisiteSkills` (validated skill IDs);
  - example projects;
  - availability (`planned`, `preview` or `available`, with an honest note and, for previews only, the preview link);
  - icon, position and catalog version.
- **`validateCatalog()` checks:**
  - unique IDs and slugs;
  - known academies, professions and skills;
  - durations;
  - at least 3 outcomes and at least 1 project per track;
  - no coding prerequisites on non-coding tracks;
  - audience and coding consistency;
  - preview links only on preview tracks.

**Tracks (22):**

| Academy | Tracks |
|---|---|
| AI for Everyone (11) | AI From Zero (**preview**), AI for Productivity, AI for Business Owners, AI for Marketing, Marketing Technology (MarTech), AI for Finance and Accounting, AI for Sales, AI for Human Resources, AI for Project Management, AI for Data Analysis, AI for Content Creators |
| Software Engineering (4) | **JavaScript & Web Development**, **Python Programming**, **AI for Software Engineers**, Build & Launch |
| AI Engineering & Automation (3) | Automate Your Workflow, No-Code and Low-Code Automation, AI Automation & Agents |
| Digital Careers & Remote Life (4) | Remote Career Launch, Freelancing in Tech, Digital Entrepreneurship, Personal Branding for Professionals |

**Catalog decisions to review:**
- **The 2.0 "Coding & Technology" track is split into JavaScript and Python**, as the Phase 01A brief requires distinct tracks. Its slug was never public, so `/tracks/coding-and-technology` returns 404 and no redirect was added.
- **AI for Software Engineers sits in Software Engineering.** Its audience is working developers who use AI while coding. AI Engineering & Automation is for building AI systems.
- **Availability is honest.**
  - AI From Zero is `preview`: Day 1 of 9, session-only, "Progress is not saved yet". It matches `aiFromZero.availability` in `lib/learning/day-one.ts`.
  - The other 21 tracks are `planned` ("Coming soon").
  - No track is `available`.
- **No LearningWar content.** A test fails if catalog copy mentions LearningWar, habits, discipline, body, fitness, willpower or challenges.
- **Plan lengths are labelled "Planned plan lengths".** The curriculum engine will use them in Phase 01B and later.

### 2.4 Academy and track pages (Task 5)

| Route | Content |
|---|---|
| `/academies` | All 4 academies with their tracks and availability. A midnight band offers the AI From Zero Day 1 preview. A truthfulness note explains "Coming soon". |
| `/academies/[academy]` | Who it's for; what you'll learn; coding summary with a per-track coding badge; track cards (availability, coding, level, first 2 outcomes, an example project) |
| `/tracks/[track]` | Breadcrumb; badges for availability, coding and level; an outcomes card and an audience card (with professions); coding requirement; prerequisites; example projects; planned plan lengths; related tracks. The status panel shows: **Try the Day 1 preview** (preview tracks only); "Personalized plans are on the way" plus a newsletter opt-in (planned tracks); and **Log in**, which returns to the same track. |

- **Rendering:** all pages are static, using `generateStaticParams` with `dynamicParams = false`, so unknown slugs return 404. Each page sets its own title, description and canonical URL.
- **No simulated curriculum generation.** There is no Start button that pretends to build a plan. `data-track-id` and `data-catalog-version` on the track page are ready for the onboarding entry point in Phase 01B.
- **`/learn` is kept and still works.** Its hard-coded "Upcoming paths" list (which still named Coding & Technology) is now catalog-driven and links to `/academies`. No redirects were added, because `/learn` keeps the Day 1 preview it already has.
- **Discoverability:**
  - Footer: an **Academies** link was added.
  - Main nav: **Learn** is highlighted on `/academies` and `/tracks/*`. The nav labels are unchanged; renaming Learn → Academies (doc 07 §3.1) is an open decision.
- **Sitemap:** `next-sitemap` picks up the new static routes at build time.

### 2.5 Authentication return path (Task 6)

`lib/auth/returnPath.ts` provides three functions:
- `safeReturnPath(value)` accepts only root-relative, same-site paths. It rejects:
  - absolute URLs and protocol-relative `//host`;
  - backslash variants;
  - `javascript:` and other schemes;
  - control characters and whitespace;
  - values over 512 characters;
  - `/login`, `/auth/*`, `/api/*`, `/update-password`, `/password-reset-success` and `/_next/*`.

  Anything rejected falls back to `/`.
- `loginHref(path)` builds `/login?next=<encoded path>`.
- `absoluteReturnUrl(path, origin)` builds a same-origin absolute URL, used for OAuth and email-confirmation redirects.

| Flow | Behavior |
|---|---|
| `/login?next=/porch/123`, email login | Returns to `/porch/123`. Already signed in → `router.replace(next)`. |
| `/login?next=…`, GitHub | `redirectTo` = the same-origin URL of `next`. **Supabase only honors URLs on its redirect allow list**; otherwise it falls back to the Site URL (safe, but lands on the homepage). See §6.3. |
| `/login?next=…`, Create account | `emailRedirectTo` = the same-origin URL of `next`, also subject to the allow list. After sign-up it navigates to `next` instead of `/`. |
| Login modal (nav, Porch header) | Stays on the current page after email login. GitHub returns to the current page. |
| Password recovery | Unchanged (`redirectTo: https://slavo.io/update-password`). |

**Links that use it:**
- the track page "Log in" link → `/login?next=/tracks/<slug>`;
- the Porch update "Join free" link → `/login?next=/porch/<id>`;
- the existing `PorchShowcase` links (`/login?next=/porch`), which now actually work;
- workspace `RequireSession`.

**Fixed along the way:**
- The nav login modal used a *toggle* as `onClose`, which could reopen it after sign-in. It now closes explicitly.
- `CreateAccount` logged the new user's **password** to the browser console. That logging is removed.

---

## 3. Modified files

**New:**
- `app/**`
- `components/app-shell/{MarketingChrome,RequireSession}.tsx`
- `components/ui/{Button,Card,Badge,Field,Choice,Dialog,PageHeader,ProgressBar,EmptyState,Skeleton,index}`
- `components/Learning/catalog/{icons,TrackBadges,TrackCard,TrackAuthPrompt}.tsx`
- `lib/learning/catalog/*`
- `lib/auth/{server,client,email,returnPath,useSupabaseUser}.ts`
- `lib/porch/public.ts`
- `lib/comments/handlers.ts`
- `lib/stripe/subscriptionPeriod.ts`
- `lib/site.ts`
- `lib/fonts.ts`
- `pages/api/porch/{feed,viewer}.ts`, `pages/api/porch/[id]/{index,like}.ts`
- `tests/unit/{catalog,return-path,api-security,stripe-subscription,ui-primitives}.test.ts`
- `tests/smoke/{app-router,security}.spec.ts`
- this report and `docs/slavo-3.0/screenshots/phase-01a/*`

**Changed:**

| Area | Files |
|---|---|
| API routes | `answerByAi`, `cancel-subscription`, `checkout-sessions/create`, `createDailyUpdate`, `createSource`, `cron/expire-subscriptions`, `getComments`, `getPorchComments`, `getUserActivity`, `notifications/index`, `notifications/read`, `postComments`, `postPorchComments`, `updateUserActivity`, `webhook` |
| Client callers | `NotificationsBell`, `CommentsFetcher`, `PorchForm`, `PorchList`, `PorchDailyUpdate`, `NewResourceForm`, `OpenAI`, `pages/dashboard.tsx`, `pages/subscription.tsx`, `lib/handleCheckout`, `lib/createStripeCustomer` |
| Pages | `pages/porch/index.tsx`, `pages/porch/[id].tsx`, `pages/free-resources.tsx`, `pages/learn/index.tsx`, `pages/login.tsx`, `pages/_app.tsx` |
| Auth | `LoginForm`, `CreateAccount`, `LoginModal` |
| Navigation | `MainNavigation` (and mobile view), `BlogDropDown`, `Footer`, `Subscribe` |
| Types | `Types/PorchTypes` |
| Config | `tailwind.config.js`, `vitest.config.ts` (path aliases and dummy Supabase env), `tsconfig.json` (added by Next) |
| Tests | `tests/unit/design-system.test.ts` (scans `app/`) |

**Deleted:**
- `pages/api/updateSources.ts`: unused, and let anyone write any column.
- `pages/api/check-user-email.ts`: unused user-enumeration attempt.
- `pages/api/getSources.ts`: unused, and returned submitter emails.

`public/sitemap-0.xml` is regenerated by every build (lastmod dates only).

---

## 4. New routes

| Route | Router | Rendering |
|---|---|---|
| `/academies` | App | Static |
| `/academies/{ai-for-everyone, software-engineering, ai-engineering-automation, digital-careers-remote-life}` | App | Static (SSG) |
| `/tracks/{22 slugs}` | App | Static (SSG) |
| `GET /api/porch/feed?offset&limit` | Pages API | Public Porch feed: display fields and like count only |
| `POST /api/porch/viewer` | Pages API | Signed in: which of the given updates are mine and which I liked, plus my learning-day count |
| `PATCH /api/porch/[id]` | Pages API | Signed in and owner: edit an update's text |
| `POST /api/porch/[id]/like` | Pages API | Signed in: toggle my like |

## 5. App Router migration status

| Step | Status |
|---|---|
| `app/` coexists with `pages/`; shared CSS, fonts, metadata and session | ✅ Done |
| Marketing, onboarding and workspace layouts; error, loading and not-found boundaries | ✅ Done (onboarding and workspace have no routes yet) |
| First new 3.0 routes (`/academies`, `/tracks`) | ✅ Done |
| `/start` onboarding in `(onboarding)` | Phase 01B |
| `/app/*` workspace in `(workspace)` | Phase 2 (needs the readiness gate) |
| Migrating existing Pages Router routes | Not started, on purpose. Each needs its own change with the same URL, metadata, sitemap entry and smoke test. |
| Server-side session (cookies) | Not started. The Supabase session lives in local storage, so Server Components can't see the user. Moving to `@supabase/ssr` cookies is a prerequisite for server-rendered workspace pages and middleware protection. |

---

## 6. Security fixes and database readiness

### 6.1 Code-level fixes

**How identity works now:**
- API routes verify `Authorization: Bearer <Supabase access token>` with Supabase Auth (`lib/auth/server.ts`).
- The browser sends the token via `authFetch` and `authHeaders` (`lib/auth/client.ts`).
- Identity never comes from a body, query string, email or user ID.

| # | Issue before | Fix |
|---|---|---|
| S1 | `GET /api/notifications?email=` used the **service role** to return anyone's notifications, including actor emails | Session required; the recipient is the session email; actor emails are not returned; old messages that contain an actor email show a neutral text |
| S2 | `PATCH /api/notifications/read` let anyone mark any notification read | Session required; only the caller's own notifications are updated |
| S3 | `POST /api/cancel-subscription` cancelled the Stripe subscription of **any `userId`** | Session required; uses `user.id`; reads the profile with the service role |
| S4 | `POST /api/checkout-sessions/create` trusted the `userId` and `email` in the body, and could attach a Stripe customer to someone else's profile | Session required; validates `priceId` and that the price is active; adds `client_reference_id` and subscription metadata |
| S5 | `GET /api/getUserActivity?email=` and `PATCH /api/updateUserActivity` read and wrote anyone's activity | Session required; email from the session; `weekly_goal` (1–7) and `longest_streak` validated |
| S6 | Comments (`postPorchComments`, `postComments`): the author email came from the body, and edit and delete had **no ownership check** | Session required; author = session email; edit and delete check ownership on the server (403 otherwise); length limits |
| S7 | Comment reads (`getPorchComments`, `getComments`) returned the author email (`userInfo`) of every comment | Return `{id, message, sourceId, created_at, isMine}` only |
| S8 | Porch page static props (`select("*")`), embedded in every page's HTML, and the client "load more" sent **every author's email and every liker's email** to every visitor | The server maps rows to `PublicPorch` (`likesCount`, `likedByMe`, `isMine`); "load more" uses `/api/porch/feed` |
| S9 | Porch edits and likes were written **directly from the browser** with the public key, for any row, overwriting the whole likes array | Moved to `/api/porch/[id]` (session and owner) and `/api/porch/[id]/like` (session; changes only the caller's own entry) |
| S10 | `POST /api/createDailyUpdate` inserted the request body as-is (any columns, any email); `PATCH` set the unused `excellent` vote without auth | Session required; inserts only `text`, a valid http(s) `source` and the session email; PATCH removed |
| S11 | `POST /api/createSource` took the email from the body | Session required; validated fields; email from the session |
| S12 | `/free-resources` static props contained submitter emails | Stripped on the server (see S16 for its likes) |
| S13 | `POST /api/answerByAi` was open to anyone (OpenAI cost abuse) | Session required; question capped at 4,000 characters; persona allow-list. The mentor UI shows "Please log in to ask the AI Mentor." **This is a behavior change:** guests can no longer get AI answers. |
| S14 | `GET /api/cron/expire-subscriptions` had no auth: anyone could trigger expirations and emails | Requires `Authorization: Bearer $CRON_SECRET` (the header Vercel Cron sends); fails closed if the secret is unset; uses the service role; skips `unlimited` |
| S15 | **Stripe renewals:** `interval` was set only at checkout, so the expiry cron switched off paying subscribers after their first period. `invoice.payment_failed` revoked access immediately, even though Stripe retries. The webhook wrote `profile` with the public key. | The webhook handles `invoice.paid` and extends `interval` to the new period end (read from subscription items, the 2025-08-27.basil API). `payment_failed` keeps access until the paid period ends. `subscription.updated` syncs the period while the subscription is active or trialing. Writes use the service role. |
| S16 | `CreateAccount` logged the new user's password to the console | Removed |

### 6.2 Still exposed at the database level (needs access)

**Removing emails from the app's responses is not enough.** The public anon key ships to every browser, so anyone can query Supabase directly with it.

**Whether they can read or write these tables depends on RLS policies and column grants. I could not inspect them: there is no schema export in the repo and no database access in this session.**

| Risk if RLS or grants are permissive | Table | What closes it |
|---|---|---|
| Read every author email and every like list | `porch` (`email`, `likes`) | Revoke `select` on `email` and `likes` from `anon` and `authenticated`, or expose a `porch_public` view; move likes to `porch_likes(porch_id, user_id)` |
| Read comment author emails | `porch-comments`, `comments` (`userInfo`) | Column grants or views; backfill `user_id` |
| Edit or delete any row directly | `porch`, `porch-comments`, `comments`, `sources`, `user_activity` | RLS: owner-only `update` and `delete` by `auth.uid()` (needs `user_id` columns, backfilled from email) |
| Read or modify subscription state | `profile` (`is_subscribed`, `interval`, `stripe_customer`, `subscription_id`) | RLS: owner-only `select`; **no client `update`**, only the service role |
| Read or write the likes list on Free Resources | `sources.likes` (email array) | Same as Porch likes. **The Free Resources like button still updates `sources.likes` directly from the browser**, and the static props still include each resource's likes list. |
| Insert activity rows for other users | `user_activity` (the dashboard inserts directly with `user_email`) | RLS by `auth.uid()`, or move to an API |

The API routes still use the public-key client for Porch, comments and activity, so their writes depend on the same RLS. When RLS is tightened to `auth.uid()`, those routes must pass the user's token to Supabase (a per-request client), or use the service role after their ownership checks.

### 6.3 Database readiness gate

**Status: still blocked.** Persistent learning progress stays disabled (`learningPersistence.available === false`).

**Exact blockers:**
1. **A schema-only export of the production Supabase project**, with no row data. Either `supabase db dump --schema-only`, or the output of `select * from pg_policies;` and `select * from information_schema.role_table_grants where grantee in ('anon','authenticated');`, plus column grants.
2. **A staging or disposable Supabase project** to run the additive migrations from [06](./06-data-model.md) and the database tests in [08 §4](./08-qa-plan.md#4-api-and-database-tests).
3. **A decision on the `user_id` backfill** for `porch`, `porch-comments`, `comments`, `sources` and `user_activity`, mapping email to `auth.users.id` and reporting unmapped rows.
4. **Display names** (§6.4).

**Configuration to confirm (owner access):**
- **Supabase Auth → URL configuration:** add `https://www.slavo.io/**` and `https://slavo.io/**` (and the preview domains) to the redirect allow list. Without it, GitHub and confirmation-email returns land on the Site URL.
- **Stripe dashboard → webhook endpoint:** subscribe to `invoice.paid` and `customer.subscription.updated` as well as the existing events. Without `invoice.paid` the renewal fix does nothing.
- **Vercel:** set `CRON_SECRET` (16+ characters). There is no `vercel.json` in the repo, so confirm how `/api/cron/expire-subscriptions` is scheduled. Until the secret is set the cron refuses to run, so expired access is not switched off. Set the secret **after** `invoice.paid` is live, or active subscribers may be expired.
- **`SUPABASE_SERVICE_ROLE_KEY` must be set on Vercel.** The webhook, checkout, cancellation, notifications and cron now need it.

### 6.4 Public display names

Every Porch post shows "Community learner" and comments show "Community member", because no public name field exists, and emails must not be used as names. This needs:
- an opt-in `display_profiles(user_id, display_name, avatar_url, visibility)` table, readable by `anon` only where `visibility = public`;
- a settings UI;
- Porch and comment APIs that join on `user_id`.

It is part of the readiness migrations (Phase 2).

---

## 7. Behavior changes to be aware of

| Change | Who notices |
|---|---|
| AI Mentor requires login (S13) | Signed-out visitors on `/mentor` |
| Notification text no longer includes the commenter's email | Members with notifications |
| A failed renewal payment no longer removes access immediately (S15) | Subscribers with a failed card |
| The cron does nothing until `CRON_SECRET` is set (S14) | Ops |
| Default page title and description now use the 3.0 brand (`lib/site.ts`); it applies only to pages without their own title | Search snippets for pages without their own title |
| A login from the nav modal keeps you on the current page | Everyone |
| Unmatched URLs show the branded App Router 404 instead of the default Next.js 404 | Everyone |

---

## 8. Test results

### 8.1 Baseline (before changes, on `4ff4be5`)

| Check | Result |
|---|---|
| `yarn typecheck` | ✅ pass |
| `yarn test` | ✅ 23/23 |
| `yarn lint` | ✅ 0 errors, 89 warnings |
| `yarn build` | ✅ 182 static pages |
| `yarn test:smoke` | ✅ 13/13 |

Build warnings already present: `swcMinify` is not a valid `next.config.js` key, and `/blog` and `/category/*` page data is 2.78 MB (threshold 128 kB).

### 8.2 After Phase 01A

All five commands were run after the final code change (2026-12-17).

| Check | Result |
|---|---|
| `yarn typecheck` | ✅ pass |
| `yarn test` | ✅ 78/78 in 8 files |
| `yarn lint` | ✅ 0 errors, 79 warnings, all already present (10 fewer than baseline) |
| `yarn build` | ✅ 210 static pages (182 + `/academies` + 4 academies + 22 tracks + `/_not-found`) |
| `yarn test:smoke` | ✅ 76/76 |

**New coverage:**

**Unit tests:**
- `catalog.test.ts` (12 tests):
  - integrity, with unique IDs and slugs and valid academy and skill references;
  - the required tracks are present, plus every previously approved track;
  - Digital Careers scope, with no LearningWar content;
  - availability accuracy: only AI From Zero is a preview, nothing is complete, and it matches `day-one.ts`;
  - coding consistency;
  - durations and levels;
  - catalog version.
- `return-path.test.ts` (20 tests): accepted paths, 15 hostile inputs, non-strings, auth and API paths, and encoded slashes.
- `api-security.test.ts` (11 tests):
  - bearer parsing;
  - forged-token rejection;
  - 401 before any database access;
  - comment write auth and 405;
  - source ID validation;
  - public shapes never contain emails;
  - like toggling;
  - text and URL validation.
- `stripe-subscription.test.ts` (4 tests): period end from items, invoice → subscription, access statuses, and the cron secret failing closed.
- `ui-primitives.test.ts` (8 tests): button type, label, hint and error wiring, fieldset and legend, checkbox, progressbar ARIA, a single `h1`, and skeleton and status.
- `design-system.test.ts` now also scans `app/`.

**Smoke tests (Playwright, production build):**
- **`app-router.spec.ts`:**
  - all 27 catalog routes return 200;
  - 3 unknown slugs return 404;
  - availability labels and preview link;
  - Log in link carries `?next=`;
  - academy page content;
  - for 4 routes at 390 px and 1440 px:
    - no horizontal overflow;
    - one `h1`, one `main` and `lang="en"`;
    - named links and buttons;
    - image `alt` text;
    - heading order;
    - screenshots;
  - shared fonts (Geist, DM Serif) and the page background token;
  - Learn nav active state and the `/learn` → `/academies` link.
- **`security.spec.ts`:**
  - 18 protected requests return 401 without a session, even when they name a user;
  - a forged token returns 401;
  - the 3 removed endpoints return 404;
  - the Porch feed has exactly the public keys;
  - `/porch` HTML has no `"email":` or likes list;
  - Porch comments have no `userInfo`;
  - `/free-resources` HTML has no `"email":`;
  - `/login` survives hostile `next` values.
- **Existing smoke tests** (routes, Day 1 preview, catalog API) are unchanged and pass.

**Not verified by automation (needs a real account):**
- signed-in behavior:
  - posting;
  - liking and unliking;
  - editing your own Porch update;
  - the All/Mine filter and learning days;
  - posting, editing and deleting comments;
  - notifications;
  - dashboard goals;
  - checkout;
  - cancellation;
  - AI Mentor;
- GitHub OAuth and email confirmation returning to `next`;
- Stripe webhook events (use `stripe trigger invoice.paid` against a test endpoint).

## 9. Remaining warnings

- **Lint:** 79 warnings, all already present (unused variables, `any`, hook dependencies in older files). New files add none.
- **Build:**
  - `swcMinify` is an unrecognized key in `next.config.js` (already present; safe to delete the key).
  - `/blog` and `/category/*` page data is 2.78 MB (already present; paginate or trim post bodies in list props).
- **Free Resources likes** still store emails and are written from the browser (§6.2).
- **The Porch feed and comment APIs depend on the public key's table access**, as before (§6.2).

## 10. Manual QA checklist

Run on the Vercel preview, at desktop and mobile widths, signed out and then signed in.

- [ ] `/academies`, all 4 academy pages and 3–4 track pages: layout, badges, links, footer and nav "Learn" underline.
- [ ] `/tracks/ai-from-zero` → **Try the Day 1 preview** opens Day 1, and the preview still works and resets on reload.
- [ ] `/tracks/python` → **Subscribe Now** opens the newsletter modal; **Log in** goes to `/login?next=%2Ftracks%2Fpython`; signing in with email returns to the track.
- [ ] Same with GitHub (after the allow-list change).
- [ ] `/porch/<id>` signed out → **Join free** → sign in → back on the same update.
- [ ] Porch signed in: post an update; like and unlike (the count changes and the heart fills); edit your own post; you can't edit others; the All/Mine toggle and learning-days count work.
- [ ] Comments on the Porch and Free Resources: post, edit and delete your own; others' comments show no edit controls.
- [ ] Notifications: a comment from a second account creates a notification without an email in its text; marking it read works.
- [ ] Dashboard: goal and streak load and save.
- [ ] Programs → checkout (Stripe test mode) → success → profile subscribed; subscription page → cancel schedules cancellation.
- [ ] `/mentor`: signed out shows the login message; signed in gets answers.
- [ ] Browser devtools on `/porch`: no response contains author emails or like lists.
- [ ] Keyboard pass on the new pages: visible focus everywhere; the track card is one tab stop.
- [ ] Unknown URL → branded 404.

## 11. Screenshots

Captured by the smoke suite from the production build, signed out, in `docs/slavo-3.0/screenshots/phase-01a/`:

| Page | Desktop (1440) | Mobile (390) |
|---|---|---|
| `/academies` | `academies-1440.png` | `academies-390.png` |
| `/academies/ai-for-everyone` | `academies_ai-for-everyone-1440.png` | `academies_ai-for-everyone-390.png` |
| `/tracks/ai-from-zero` | `tracks_ai-from-zero-1440.png` | `tracks_ai-from-zero-390.png` |
| `/tracks/automate-your-workflow` | `tracks_automate-your-workflow-1440.png` | `tracks_automate-your-workflow-390.png` |

---

## 12. Exact scope for Phase 01B: Personalized Onboarding and Assessment

**Goal:** a learner picks a track (or gets a recommendation), completes onboarding and a 6–9 question placement check, and sees an honest **placement summary**. This runs as a **session preview**, with nothing persisted until the readiness gate clears.

**In scope:**

1. **Route `/start`** in `app/(onboarding)/start/`, with `?track=<slug>` pre-selection from track pages. Track pages get a **Start** button only for tracks whose assessment bank is ready. For other tracks the button stays hidden.
2. **Onboarding form** using the new primitives (`RadioGroup`, `Select`, `Checkbox`, `ProgressBar`, `Dialog`). It covers the fields in [03 §2.2](./03-onboarding-and-assessment-engine.md#22-fields): profession, role level, objective, experience, technical experience, coding preference, outcomes, duration (from the track's `durationsMonths`), and weekly availability. Free text stays optional and never leaves the browser.
3. **"Help me choose"** (3 questions → recommended track) as a typed rules table in `lib/learning/catalog/`, with unit tests (E9).
4. **Assessment engine** in `lib/learning/assessment/`, pure and deterministic:
   - blueprint per track;
   - pool selection (universal, then profession, then track core, then technical);
   - coding gate, so a `none` track never shows code items;
   - seeded item selection;
   - scoring;
   - per-skill `skip`, `review` or `learn` placement.

   Answer keys are server-only: score in a Route Handler or Server Action, and never ship keys to the client.
5. **Item bank v1** for the Phase 1 tracks (D2): AI From Zero and AI for Marketing, about 30 items (universal, marketing, AI From Zero core). Extend `skills` in the catalog with the skills these items reference, and add graph validation (acyclic; no hard edge from a non-coding track to a coding skill).
6. **Placement summary page:** what you know, what your plan will focus on, and the chosen duration. Labelled clearly as "Your answers aren't saved yet". **No generated curriculum.** Plan generation is Phase 01C or Phase 1.
7. **Session handling:** state in memory or `sessionStorage`, cleared on sign-out or account change, following the Day 1 pattern.
8. **Tests:**
   - unit tests for blueprint, gate, selection, scoring and placement, plus property tests for coding-gate invariants;
   - catalog-coverage tests (6 or more eligible items per profession for each published track);
   - smoke tests E1 (Maya, marketer, no code) and E8 (guest session preview) at desktop and mobile widths, with accessibility checks.

**Out of scope for 01B:**
- persistence;
- the curriculum engine and plan generation;
- the PDF roadmap;
- `/app/*`;
- migrating existing routes;
- display names.

**Do in parallel (owner action, not code):**
- the §6.3 configuration changes;
- the schema export, so the readiness gate can be assessed.
