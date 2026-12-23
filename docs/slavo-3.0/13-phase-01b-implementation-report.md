# 13 — Phase 01B Implementation Report: Personalized Onboarding & Assessment Engine

Date: 2026-12-18 · Branch: `develop` (uncommitted) · Base commit: `247ef1f` (Phase 01A)

This report is for review before Phase 01C starts. Nothing is committed, pushed or deployed. No database changes were made, and nothing in this phase stores learner data.

---

## 1. Summary

| Area | Result |
|---|---|
| Approved decisions | Applied: Learn stays the nav label; AI for Software Engineers moved to AI Engineering & Automation (same ID and URL), cross-listed in Software Engineering; midnight-blue design system; App Router for all new work; no LearningWar dependency; persistence stays off. |
| `/start` onboarding | An 8-step wizard (track → background → goals → experience → coding → plan length → study time → review), then the placement check and a placement summary. Optional `?track=` preselection. Responsive, keyboard-operable, with focus moved to each step's heading. |
| Help me choose | A deterministic rules table (objective × coding preference × profession → track). Unready recommendations are explained, and only *related* ready checks are offered. |
| Assessment engine | `lib/learning/assessment/`: typed contracts, versioned bank and blueprints, seeded selection, coding gate, deterministic scoring, per-skill `skip`/`review`/`learn`, required safety competencies, strict validation. |
| Question bank v1 | 33 questions: 10 shared AI foundations, 9 profession context, 4 AI From Zero, 10 AI for Marketing. Each assessment has 6 (AI From Zero) or 7 (AI for Marketing) questions. |
| Assessment security | Answer keys and scoring are server-only (`import "server-only"`, verified absent from browser bundles). The server re-derives the issued questions and rejects duplicate, missing, unexpected or malformed answers and any client-sent score. Body-size limit, content-type check and per-address rate limits. Nothing is stored or sent to an AI provider. |
| Placement summary | Track, provisional starting level, what you know, what to review, what to learn, required safety topics, curriculum focus, plan length, and weekly and total hours. Explanations are in words, never percentages. It says that curriculum generation is the next phase. There is no Generate button. |
| Readiness | Separate indicators: **assessment** (`ready`/`planned`) and **curriculum** (the catalog's `availability`). AI for Marketing has a ready assessment and a planned curriculum. |
| Catalog | AI for Software Engineers moved; coverage review done; Frontend, Backend, Full-Stack and AI Engineering documented as future additions (no new tracks). Catalog version `2026-12-18.1`. |
| Security work | Free Resources privacy fixed at the app level (like lists no longer reach the browser; likes go through a session-checked API). AI Mentor rate limits. A read-only schema/RLS inventory script. Session-architecture, two-account and Stripe test plans. The database gate is still blocked. |
| Tests | Unit 78 → **132**, smoke 76 → **89**. Typecheck, lint (0 errors) and build pass (§7). |

---

## 2. Approved decisions applied

| Decision | How |
|---|---|
| Keep **Learn** as the main nav label | Unchanged. |
| Move AI for Software Engineers to AI Engineering & Automation, preserving its ID and URL | `academyId: "ai-engineering-automation"`, position 4. ID and slug are still `ai-for-software-engineers`, and `/tracks/ai-for-software-engineers` is unchanged. |
| Cross-link it from Software Engineering | New `crossListedIn: ["software-engineering"]` on the track. The Software Engineering academy page has an "Also relevant from other academies" section, and the track page says "Also listed in Software Engineering". `validateCatalog()` rejects unknown or self cross-listings. |
| Midnight-blue design system | Only existing tokens and `components/ui` primitives are used. The design guardrail test passes (it scans `app/` and `components/`). |
| App Router for new functionality | `/start` is in `app/(onboarding)/start`; the APIs are Route Handlers in `app/api/assessments/*`. |
| Independence from LearningWar | No imports, data or copy from LearningWar. The catalog's banned-words test still passes. |
| Persistence stays disabled | All onboarding and assessment state lives in React state in one browser tab. The APIs are stateless. |

---

## 3. Implemented features

### 3.1 `/start` onboarding

`app/(onboarding)/start/page.tsx` (Server Component, `noindex`) renders `StartWizard` (`components/Learning/onboarding/`). `?track=<slug>` is accepted only if it's a real catalog slug.

| # | Step | Fields (03 §2.2) |
|---|---|---|
| 1 | Choose a learning track | Ready tracks (AI From Zero, AI for Marketing), each with "Placement check ready" and its curriculum status. **Help me choose** panel. If `?track=` names a track without a ready check, a notice explains its availability and links back to it. |
| 2 | Professional background | `profession` (18 options), `role_level` |
| 3 | Goals | `career_objective`; up to 3 of the track's own outcomes |
| 4 | Experience | `ai_experience`, `technical_experience` |
| 5 | Coding preferences | `coding_preference`, with a conflict explanation (§3.1.1) |
| 6 | Plan length | 3, 6, 9 or 12 months. Lengths the track doesn't offer are shown but disabled with "Not offered for this track" (AI From Zero offers 3 only and pre-selects it). |
| 7 | Study time | Study days (Mon–Sun), minutes per day (15–120), start date (today to +90 days), with a live **estimated learning time** panel: weekly hours, total hours, weeks and planned end date |
| 8 | Review | Every answer with an **Edit** link per section ("Save and return to review" brings you back) |
| 9 | Continue to the knowledge assessment | One question per screen, "Question 3 of 7" with a progress bar, Back/Next, no time limit |

**Behavior:**
- **Back and Continue on every step.** Answers persist while navigating. Continue validates the step and shows inline errors plus an alert.
- **Changing a field that affects the questions** (track, profession, AI or technical experience, coding preference) discards an already-issued assessment, so questions always match the profile.
- **Schedule maths** (`lib/learning/onboarding/schedule.ts`):
  - weekly = minutes × distinct study days;
  - total = weekly × months × 52/12, computed in integers to avoid rounding drift;
  - end date = start + months, clamped to month end.

  Example: 30 min × 5 days for 6 months = 2.5 h a week, about 65 h in total.
- **Exit and restart.**
  - The layout's **Exit** link goes to `/academies`.
  - **Start over** opens a confirmation dialog (native `<dialog>`) and clears everything.
  - The placement summary also offers **Retake** (issues a fresh assessment) and **Start over**.
- **Unsaved-preview disclosure** sits on every screen: "Your answers stay in this browser tab and aren't saved. Reloading, signing out or switching accounts clears them."
- **Sign-out and account switch** (`previewOwnerChange`, unit-tested):
  - if the signed-in account signs out or changes, the preview is cleared and a notice explains why;
  - a guest who signs in keeps their own answers.
- **Accessibility:**
  - native radios and checkboxes inside `fieldset`/`legend`, with labels, hints and errors linked by `aria-describedby`;
  - a single `h1` per screen, focused on every step change;
  - progress bars have accessible names;
  - smoke tests check that no input lacks a label, no button lacks a name, and there's no horizontal overflow at 390 px.

#### 3.1.1 Coding preference conflicts

`codingConflict(level, trackName, preference)`:

| Track coding | Preference | Result |
|---|---|---|
| `none` | wants or already codes | *Info:* the plan won't include code; link to the Software Engineering tracks |
| `optional` | no code or light formulas | *Info:* code exercises stay hidden and the placement asks no coding questions |
| `required` | no code or light formulas | *Blocking:* explains the mismatch; Continue is refused until the preference or track changes |

### 3.2 Help me choose

`lib/learning/catalog/recommend.ts`: an ordered rules table (first match wins), stored in the catalog as 03 §2.3 specifies.

- **Use AI in my role, grow or change role:**
  - a coder in software engineering or IT operations → AI for Software Engineers;
  - otherwise the matching profession track: marketing, content creators, finance, sales, HR, project management, business owners or data analysis;
  - otherwise AI for Productivity.
- **Automate my work:** already codes → AI Automation & Agents; otherwise Automate Your Workflow.
- **Move into tech:**
  - wants to code and works in data → Python;
  - wants to code → JavaScript & Web Development;
  - already codes → Build & Launch;
  - no code → No-Code and Low-Code Automation.
- **Work remotely** → Remote Career Launch. **Start freelancing** → Freelancing in Tech.
- **Start or grow a business:** business owner → AI for Business Owners; otherwise Digital Entrepreneurship.
- **Personal interest, or no match** → AI From Zero.

**If the recommended track has no ready assessment:**
- The UI says it is coming soon, shows its availability note and links to the track page.
- It offers only **related** ready checks:
  - the learner's own profession track;
  - or AI From Zero when the recommendation builds on AI foundations.
- For example, Finance → "AI for Finance and Accounting is coming soon…", offering AI From Zero. JavaScript or Remote Career Launch → "There's no related placement check yet."
- It never substitutes an unrelated track.
- Accepting a recommendation pre-fills profession, goal and coding preference.

**Deviations from the 03 §2.3 example table (to review):**
- `automate_my_work` + `want_to_learn_code` → **Automate Your Workflow**, not AI Automation & Agents, because Agents requires programming fundamentals the learner doesn't have yet.
- `move_into_tech` maps to **JavaScript** or **Python** (the 2.0 "Coding & Technology" track was split in 01A).
- Remote and freelancing goals apply to every coding preference.

Tests assert that a no-code or low-code learner is never recommended a coding-required track, for every combination of goal × coding preference × profession (648 cases).

### 3.3 Assessment engine (`lib/learning/assessment/`)

| File | Contents | Runs in |
|---|---|---|
| `types.ts` | Contracts: `AssessmentItem` (with key), `PublicItem` (without), `Blueprint`, `AssessmentProfile`, `IssuedAssessment`, `AssessmentSubmission`, `SkillPlacement`, `PlacementResult`, API result and error codes | Shared |
| `blueprints.ts` | Versioned blueprints: AI From Zero `ai-from-zero.bp.1` (3 universal, 2 profession, 1 track core = 6) and AI for Marketing `ai-for-marketing.bp.1` (2/3/2 = 7). Focus skills and **safety skills** per track. | Shared |
| `readiness.ts` | Assessment readiness (`ready` iff a blueprint exists), separate from curriculum availability; `startHref` | Shared |
| `select.ts` | Seeded selection (03 §3.5): filter by status, track, profession and coding gate; per pool, greedily pick uncovered safety skills, then new skills, then profession-specific items, then difficulty nearest to experience, then a seeded hash tiebreak (FNV-1a over `seed:itemId`, independent of bank order); borrow track core → profession → universal; order universal → profession → core → technical; **refuse to start below 6** (`coverage`) | Shared (pure) |
| `score.ts` | Scoring and placement (03 §3.6): per skill `learn` if unmeasured, any wrong at difficulty 1, or nothing right; `skip` if all right with difficulty ≥ 2; otherwise `review`. **Safety skills are capped at `review`.** Starting level: `foundations`, `building` or `intermediate` (intermediate only if the track supports it). Plain-language explanations; `proficiency: "not_assessed"`. | Server (pure) |
| `validate.ts` | Strict parsers (exact keys, enums, ID pattern, seed range, at most 9 answers) and `matchAnswers` against the re-derived items | Shared (pure) |
| `validateBank.ts` | Bank and blueprint integrity checks | Shared (pure) |
| `bank.server.ts` | **The question bank, with answer keys.** `import "server-only"`. `BANK_VERSION = "bank.2026-12-18.1"`. | **Server only** |
| `service.server.ts` | `issueAssessment` and `scoreAssessment` | **Server only** |
| `http.server.ts` | Route guards: rate limit, content type, size, JSON parsing, `Cache-Control: no-store` | **Server only** |

**Coding gate (03 §3.4).** Code items are eligible only when:
- the track's coding level isn't `none`; and
- the learner opted in, or the track requires code.

On an optional track, `want_to_learn_code` gets at most one difficulty-1 code item. Both ready tracks are `none`, and the v1 bank has no code items. The gate is still tested by injecting code items into the bank: they are never selected for a no-code track, for any coding preference.

**Required safety competencies.**
- AI From Zero: verify claims, protect confidential information, keep a person responsible.
- AI for Marketing: verify claims, protect confidential information, brand safety.

Each must be covered by at least one all-profession question (`validateBank`). Every issued assessment covers all of them, across all 1,800 profile combinations per track. They appear in every summary as "Full lessons" or "Short review", never skipped.

### 3.4 Question bank v1

33 single-answer items: 27 `scenario_choice` and 6 `single_choice`, each with 3–4 options, feedback and 1–2 catalog skills. Correct answers are spread across positions a–d.

| Pool | Count | Scope |
|---|---|---|
| Shared AI foundations (universal) | 10 | Verify claims, confidentiality, human oversight, AI limits, bias, prompt structure |
| Profession context | 9 | 2 for every profession (meeting prep, customer interviews), plus finance (2), HR, sales, project management and operations, customer support, education |
| AI From Zero core | 4 | Iterating, a no-additions instruction, first tasks, invented links |
| AI for Marketing, for marketers | 4 | Personas, repurposing in brand voice, brief prompts, A/B noise |
| AI for Marketing core | 6 | Unsupported claims, celebrity likeness, bulk descriptions, CRM exports, small surveys, "traffic doubled" |

Eight new skills were added to the catalog (`ai.human-oversight`, `ai.bias-fairness`, `ai.everyday-tasks`, `ai.iterate`, `mkt.audience-research`, `mkt.content-workflow`, `mkt.brand-safety`, `mkt.campaign-analysis`). Safety skills carry `safety: true`.

**Review status: `reviewed`.** This means the items follow the 03 §3.2 style rules and pass every automated check. **A subject-matter review by the content owner is still required before the assessment leaves preview** (see §8).

### 3.5 Assessment API (Route Handlers)

| Route | Request | Response |
|---|---|---|
| `POST /api/assessments/issue` | `{ trackId, profile: { profession, aiExperience, technicalExperience, codingPreference } }` | `{ trackId, blueprintVersion, bankVersion, seed, items: [{ id, type, prompt, options }] }`. No keys, feedback, skills or difficulty. |
| `POST /api/assessments/score` | Issue fields plus `profile` and `answers: [{ itemId, optionId }]` | `PlacementResult`, including per-question feedback after submission |

**Security controls (Task 6):**

| Requirement | Implementation |
|---|---|
| Keys and scoring server-side | `bank.server.ts` and `service.server.ts` import `server-only`, so a client import fails the build. A unit test scans every `"use client"` file for imports of them. A smoke test scans `.next/static` for key and feedback text: none found. |
| No correct answers in the initial payload | `toPublicItem` whitelists `id`, `type`, `prompt` and `options`; tested at the unit, route and smoke levels |
| Validate IDs and options against the issued assessment | **Stateless re-derivation:** the server recomputes the item list from `(track, profile, seed, blueprint version, bank version)` and requires exactly one answer per issued item, with an option from that item |
| Reject duplicate, missing, malformed or unexpected answers | `parseSubmission` takes exact keys only, so `score`, `placement` and per-answer extras are rejected. Then `matchAnswers`. Stale versions get 409. |
| Don't trust client scores | The client never sends a score; any extra field is rejected (400) |
| Size limits and abuse protection | `application/json` only (415); 4 KB body cap via `Content-Length` and actual bytes (413); 30 requests per 10 minutes per client address for each route (429 + `Retry-After`) |
| No external AI | The assessment modules don't import any AI SDK (static test) |
| No persistence | Nothing is written. Responses are `Cache-Control: no-store`. |
| Clear on sign-out or account change | §3.1 |

### 3.6 Placement summary

`PlacementSummary` shows:
- "Provisional placement" and "Preview: not saved" badges;
- the **starting point** (label, explanation, and "Based on 7 questions. You chose the recommended approach on N of them. This is a starting point for your plan, not a grade or a certificate.");
- **You already know**, **To review** and **To learn from the basics**, each skill with a one-line reason;
- **Required AI safety topics**;
- **Recommended curriculum focus**: safety gaps first, then new skills, then reviews, plus the learner's chosen goals;
- **Your plan settings**: track, length, weekly and total hours, dates;
- collapsible **Feedback on each question**;
- **What happens next**: "Personalized curriculum generation is coming in the next phase…". Links: the Day 1 preview (AI From Zero), the track page, Retake, Start over.

**There is no Generate Plan button.** Smoke tests assert no button or link matches "generate", and that the placement explanations contain no percentages or mastery claims.

### 3.7 Catalog and page updates

- **Track move and cross-listing:** §2.
- **Coverage review against the product vision:**
  - The four role areas are recorded as **documented future additions** in `lib/learning/catalog/roadmap.ts` (`plannedAdditions`). They are not tracks, because each overlaps an existing track and gets scoped once those have curricula:

    | Proposed | Academy | Covered in part today by |
    |---|---|---|
    | Frontend Development | Software Engineering | JavaScript & Web Development |
    | Backend Development | Software Engineering | Python Programming, JavaScript & Web Development |
    | Full-Stack Development | Software Engineering | JavaScript & Web Development, Build & Launch |
    | AI Engineering | AI Engineering & Automation | AI Automation & Agents, AI for Software Engineers |

  - They have no page, assessment or curriculum. Academy pages show them under **On the roadmap**, with links to the covering tracks. `validateCatalog()` checks that no proposed slug collides with a track. `/tracks/frontend-development` returns 404.
- **Track pages:**
  - a **Start the placement check** button and a "Placement check ready" badge appear only when that track's assessment is ready (AI From Zero, AI for Marketing);
  - all other tracks keep the previous copy;
  - availability labels are unchanged (AI for Marketing still says **Coming soon** for its curriculum).
- **`/academies`:** the AI From Zero band adds a **Find your starting point** link to `/start`.
- **IDs and URLs:** all 22 track URLs from 01A are unchanged (unit test). `CATALOG_VERSION` is `2026-12-18.1`.

### 3.8 Security work (Task 9)

| Item | Status |
|---|---|
| **Free Resources privacy** (01A §6.2) | **Fixed at the app level.** `/free-resources` page data now contains `{id, text, source, category, likesCount, likedByMe}`, with no submitter email and no like list (smoke test). Likes go through `POST /api/sources/[id]/like` (session required; toggles only the caller's own entry; returns a count), and the viewer's own liked state comes from `POST /api/sources/viewer`. The browser no longer writes `sources.likes` directly. **Still open at the database level:** the anon key can read and write `sources` directly if grants allow (§9). |
| **AI Mentor rate limits** | `answerByAi`: per signed-in user, 5 requests a minute and 30 an hour, returning 429 with `Retry-After`. The UI shows "You've asked a lot of questions in a short time…". |
| **Rate-limit store** | `lib/security/rateLimit.ts` is in memory and **per server instance** (bounded to 10,000 keys). It blunts bursts and scripted abuse but is not a global quota. A shared store (Vercel KV or Upstash) is required for strict limits; that's a new dependency and needs approval. |
| **Schema, RLS and grants inventory** | **Still blocked:** no database access in this session. Added `docs/slavo-3.0/sql/readiness-inventory.sql`: seven **read-only** catalog queries (tables with RLS flags, columns, `pg_policies`, table and column grants to `anon`/`authenticated`, security-definer functions, triggers). It reads no row data. Run it in the Supabase SQL editor and share the output. |
| **Owner-only access with two accounts** | **Not executed:** needs two test accounts in a non-production project. Plan in §9.2. |
| **Server-side session architecture** | Designed, not implemented (needs a dependency). §9.3. |
| **Stripe test-mode verification** | **Not executed:** needs test-mode keys and the Stripe CLI against a local or preview deployment. Script in §9.4. |

---

## 4. Modified files

**New:**
- `app/(onboarding)/start/page.tsx`
- `app/api/assessments/issue/route.ts`, `app/api/assessments/score/route.ts`
- `components/Learning/onboarding/{StartWizard,TrackStep,ProfileSteps,AssessmentRunner,PlacementSummary}.tsx`
- `lib/learning/assessment/{types,blueprints,readiness,select,score,validate,validateBank,index}.ts`, `{bank,service,http}.server.ts`
- `lib/learning/onboarding/{options,answers,schedule}.ts`
- `lib/learning/catalog/{recommend,roadmap}.ts`
- `lib/security/rateLimit.ts`
- `lib/sources/public.ts`
- `pages/api/sources/[id]/like.ts`, `pages/api/sources/viewer.ts`
- `server-only.d.ts` (type declaration for Next's bundled `server-only`)
- `tests/unit/{assessment,assessment-routes,onboarding}.test.ts`
- `tests/smoke/onboarding.spec.ts`
- `docs/slavo-3.0/13-phase-01b-implementation-report.md`, `docs/slavo-3.0/sql/readiness-inventory.sql`, `docs/slavo-3.0/screenshots/phase-01b/*`

**Changed:**

| Area | Files |
|---|---|
| Catalog | `lib/learning/catalog/types.ts` (`SkillRef.safety`, `Track.crossListedIn`, `PlannedAddition`), `reference.ts` (version, 8 skills, safety flags), `tracks.ts` (move), `index.ts` (`getTrackById`, `crossListedTracks`, `plannedAdditionsFor`, validation) |
| Pages | `app/(marketing)/tracks/[track]/page.tsx`, `app/(marketing)/academies/[academy]/page.tsx`, `app/(marketing)/academies/page.tsx`, `pages/free-resources.tsx` |
| Free Resources | `components/FreeSourcesList/index.tsx`, `components/FreeSourcesList/FreeSource/index.tsx`, `components/LearningSources/LearningSources.tsx`, `components/Layout/CardsLayout/index.tsx`, `pages/api/createSource.ts` |
| AI Mentor | `pages/api/answerByAi.ts`, `components/OpenAI/index.tsx` |
| Tests and config | `tests/unit/catalog.test.ts`, `tests/unit/api-security.test.ts`, `tests/smoke/security.spec.ts`, `vitest.config.ts` (`server-only` alias) |
| Docs | 01, 02, 03, 08, 09, README |

## 5. Routes

| Route | Router | Rendering | Notes |
|---|---|---|---|
| `/start`, `/start?track=<slug>` | App | Dynamic | `noindex`, onboarding layout |
| `POST /api/assessments/issue` | App Route Handler | Dynamic | Public, rate-limited, no storage |
| `POST /api/assessments/score` | App Route Handler | Dynamic | Public, rate-limited, no storage |
| `POST /api/sources/[id]/like` | Pages API | — | Session required |
| `POST /api/sources/viewer` | Pages API | — | Session required |

No existing routes moved. The build generates 211 static pages (210 in 01A).

---

## 6. Screenshots

Captured by the smoke suite from the production build, signed out, in `docs/slavo-3.0/screenshots/phase-01b/` (E1, Maya, AI for Marketing):

| Screen | Desktop (1440) | Mobile (390) |
|---|---|---|
| Track choice (preselected) | `maya-1440-1-track.png` | `maya-390-1-track.png` |
| Study time with estimate | `maya-1440-7-schedule.png` | `maya-390-7-schedule.png` |
| Review | `maya-1440-8-review.png` | `maya-390-8-review.png` |
| Question 1 of 7 | `maya-1440-9-question.png` | `maya-390-9-question.png` |
| Placement summary | `maya-1440-10-placement.png` | `maya-390-10-placement.png` |

---

## 7. Test results

All five commands were run after the final code change (2026-12-18). Documentation was written afterwards.

| Check | 01A | 01B |
|---|---|---|
| `yarn typecheck` | ✅ pass | ✅ pass |
| `yarn test` | ✅ 78/78 (8 files) | ✅ **132/132 (11 files)** |
| `yarn lint` | ✅ 0 errors, 79 warnings | ✅ **0 errors, 78 warnings**, all already present; new files add none |
| `yarn build` | ✅ 210 pages | ✅ **211 pages** |
| `yarn test:smoke` | ✅ 76/76 | ✅ **89/89** |

**New unit coverage:**
- **`assessment.test.ts` (29 tests).** Bank integrity, size and spread, and broken-bank detection.
  - *Blueprints:* sizes 6–9, no technical items on no-code tracks.
  - *Readiness:* assessment vs. curriculum.
  - *Selection:*
    - 6–9 items and all safety skills for every profile × both tracks × 2 seeds (7,200 selections);
    - determinism, with seed variation;
    - pool order and profession preference;
    - borrowing, and refusal below 6;
    - the coding gate with injected code items, across every coding preference;
    - gate and technical-slot rules for optional and required tracks.
  - *Placement:* 03 §3.6 rules, safety cap, beginner vs. experienced, AI From Zero capped below intermediate, no percentages or mastery, starting-level thresholds.
  - *Service:* public items carry no key fields; unready tracks are refused; deterministic scoring; tampering (duplicate, missing, unexpected, valid-but-not-issued, bad option, changed profile); stale versions; strict parsing (17 malformed shapes, including a `score` field).
  - *Static checks:* no client file imports server-only modules; no AI-provider imports in assessment or onboarding code.
- **`assessment-routes.test.ts` (3 tests).** The real Route Handlers: issue → score; tampering and client score rejected; 415, 400, 413 and 404; 30 then 429 with `Retry-After`.
- **`onboarding.test.ts` (17 tests).**
  - Hours for all four durations, and day de-duplication.
  - End-date clamping (Jan 31 + 3 months, leap year) and invalid dates.
  - Step order and per-step validation (beginner, intermediate, every offered duration).
  - Track switching keeps the profile and drops track answers.
  - Coding conflicts.
  - Sign-out and account-switch rules.
  - The 4-field profile.
  - Help-me-choose: ready, unready with a related check, and unrelated; all 648 combinations deterministic, with no coding-required recommendation for non-coders.
  - The rate limiter: windows, memory bound, client key.
- **`catalog.test.ts` (+3).** The move and cross-listing; future additions aren't tracks; all 22 published URLs and IDs are unchanged.
- **`api-security.test.ts` (+1).** The Free Resources public shape has no emails.

**New smoke coverage (Playwright, production build):**
- **`onboarding.spec.ts` (11 tests):**
  - **E1 Maya** at 390 and 1440 px: preselection, validation errors, Back keeps answers, all four durations offered, 2.5 h and about 65 h, review content, 7 questions, every summary section, no Generate, labels and names, no overflow, screenshots.
  - **E8 guest on AI From Zero:** a coding-conflict notice, 3 months only (6, 9 and 12 disabled), 6 questions, the Day 1 link, Retake issues a fresh check.
  - Direct entry; unknown, hostile and unready `?track=`.
  - Start over (dialog).
  - Help me choose: three outcomes; accepting pre-fills the profession.
  - Keyboard operation and focus.
  - The Start button only on ready tracks.
  - The track move, cross-listing and roadmap.
  - The API rejecting tampering and returning 404, 405 and 415.
  - **No key or feedback text in `.next/static`.**
  - Pages Router routes still return 200.
- **`security.spec.ts`:** +2 session-required endpoints (`/api/sources/*`), and `/free-resources` HTML contains no `"likes":`.
- **Existing smoke tests** (01A catalog, security, routes, Day 1) unchanged and passing, including the Software Engineering academy test (AI for Software Engineers now appears there via the cross-listing).

**Not verified by automation:**
- signed-in behavior (Free Resources like/unlike, the viewer's liked state, AI Mentor limits as a real user);
- sign-out and account switch in a live browser (the rule is unit-tested; the wiring needs two real accounts);
- Stripe webhooks;
- screen readers (VoiceOver and NVDA).

**Known log noise:** requests for un-generated slugs on `dynamicParams = false` routes (e.g. `/tracks/frontend-development`) log `Error: Internal: NoFallbackError` on the server while correctly returning 404. Already present in 01A.

---

## 8. Known limitations

| Limitation | Why and next step |
|---|---|
| **Issue tokens are not signed.** A client could ask to be scored against a different seed. | It can only get a *different valid* set of questions scored honestly. Nothing is stored, and the result is shown only to that browser. When assessments are persisted (Phase 2), store issued assessments server-side, or sign `(track, profile, seed, versions, issuedAt)` with an HMAC secret. |
| Rate limits are per instance | §3.8 |
| Feedback after submission reveals the recommended answers | By design (03 §3.6). Retakes draw a seeded selection from a small bank; acceptable for a placement check, not for certification. |
| Bank reviewed by the author and by automated checks only | **Owner's subject-matter review required** before the check leaves preview: accuracy, regional advertising rules for the marketing items, tone. |
| Item types are single-answer only | `multi_choice`, `ordering` and `self_rating` (03 §3.2) are not needed for v1. They'd need partial-credit scoring. |
| Prerequisite inference ("prerequisites of a `skip` skill are inferred `review`", 03 §3.6) not implemented | Needs the skill graph (Phase 01C). |
| Retake limit (once per 7 days) not enforced | Needs persistence. |
| Fields from 03 §2.2 not collected | `industry`, free-text `professional_background`, `time_zone` (needed by the scheduler in 01C), `ai_personalization_consent` (no AI personalization exists). |
| Answers live in memory; reloading clears them | Deliberate, matching Day 1 and the "do not persist" rule. `sessionStorage` was not used, so nothing outlives the page. |
| Free Resources likes still stored as an email array | The schema change (`source_likes(source_id, user_id)`) waits for the readiness gate. |
| AI Mentor "Ari" persona covers habits, discipline and motivation | Its system prompt predates the LearningWar separation and may conflict with "no LearningWar personal-challenge content". **Decision needed:** reword it as a professional-development coach, or remove it. |

---

## 9. Remaining security blockers and required access

### 9.1 Database readiness gate: still blocked

Unchanged from [12 §6.2–6.3](./12-phase-01a-implementation-report.md#62-still-exposed-at-the-database-level-needs-access).

- The app no longer sends emails or like lists to the browser for Porch, comments, notifications or Free Resources.
- But **the anon key may still read or write those tables directly** if RLS and grants allow it. This now includes `sources.likes` writes, since the browser no longer needs them.

**Needed from the owner:**
1. The output of `docs/slavo-3.0/sql/readiness-inventory.sql`. It is read-only, returns no row data, and can run on production or a copy.
2. A staging or disposable Supabase project.
3. The `user_id` backfill decision.
4. The Phase 01A configuration items:
   - Stripe `invoice.paid` and `customer.subscription.updated` events;
   - the Supabase redirect allow-list;
   - `CRON_SECRET` (after `invoice.paid` is live);
   - `SUPABASE_SERVICE_ROLE_KEY` on Vercel.

**Once the inventory is in, the expected change is:**
- revoke `anon` update and delete on `porch`, `porch-comments`, `comments` and `sources`;
- column grants or views without `email`, `likes` or `userInfo`;
- owner-only `profile` reads, with no client updates.

These are additive and reviewed migrations, applied to staging first.

### 9.2 Owner-only access test plan (two accounts)

Run on staging with accounts **A** and **B** (test users, not real people):
1. A creates a Porch update, a comment and a Free Resources entry. B likes each.
2. B tries each of these and expects the result shown:
   - `PATCH /api/porch/<A's id>` → 403;
   - `PUT` and `DELETE` on A's comment → 403;
   - notifications for A → none;
   - `GET /api/getUserActivity` → only B's data.
3. **Direct anon-key checks** (Supabase JS with the public key; these probe the database gate):
   - `select email, likes from porch` → must fail or return no `email` and `likes` columns;
   - `update porch set text = 'x' where new_id = <A's>` as B → 0 rows;
   - the same checks for `porch-comments`, `comments`, `sources` and `profile`.
4. Sign out B mid-onboarding → `/start` clears. Sign in A in the same tab → `/start` stays clear.

These can be automated as a Playwright project gated on `E2E_USER_A/B` environment variables, once staging exists.

### 9.3 Server-side session architecture (future workspace)

**Today:**
- The Supabase session lives in `localStorage`, so Server Components and middleware can't see the user.
- API routes accept a bearer token.

**Proposed for Phase 2** (needs approval to add `@supabase/ssr`):
1. **Cookie sessions.** Use `createBrowserClient` and `createServerClient` from `@supabase/ssr`. The session lives in HTTP-only cookies readable by both routers.
2. **Middleware** refreshes the session on `/app/*` and `/start`, and redirects signed-out users from `/app/*` to `/login?next=…` (replacing the client-side `RequireSession`).
3. **Per-request Supabase clients** carry the user's JWT, so **RLS enforces ownership** (`auth.uid()`) instead of email comparisons in API code. The service role stays limited to webhooks, cron and notifications.
4. **Migration:**
   - keep bearer-token API routes working during the transition;
   - move `useSupabaseUser` to the cookie client;
   - test sign-in, OAuth return (`?next=`), password reset and sign-out in both routers;
   - then remove `localStorage` sessions.
5. **CSRF:** cookie-authenticated mutating routes need an origin check or a double-submit token. The bearer-token routes don't.

### 9.4 Stripe test-mode verification (not executed)

With test-mode keys on a local or preview deployment, and `stripe listen --forward-to <host>/api/webhook`:

| Command | Expected `profile` change |
|---|---|
| `stripe trigger checkout.session.completed` | `is_subscribed = true`, `interval` = period end |
| `stripe trigger invoice.paid` | `interval` extended to the new period end |
| `stripe trigger invoice.payment_failed` | Logged only; access unchanged until `interval` |
| `stripe trigger customer.subscription.updated` (cancel at period end) | Cancel fields synced; `interval` kept |
| `stripe trigger customer.subscription.deleted` | Access deactivated |
| `GET /api/cron/expire-subscriptions` with `Authorization: Bearer $CRON_SECRET` | Only `interval < now()` and non-`unlimited` rows expire |

---

## 10. Manual QA checklist

Run on the Vercel preview, at desktop and mobile widths, signed out and then signed in.

- [ ] `/tracks/ai-for-marketing` → **Start the placement check** → `/start?track=ai-for-marketing` with AI for Marketing selected.
- [ ] Complete all 8 steps. Check that Back keeps answers, that **Edit** from Review returns to Review, and that the hours estimate updates as you change days and minutes.
- [ ] Coding step: choose "I want to learn to code" on AI for Marketing → an info message, and you can continue.
- [ ] AI From Zero: only 3 months selectable; 6 questions. AI for Marketing: all four durations; 7 questions.
- [ ] Placement summary reads sensibly, with no percentages; "What happens next" mentions the next phase; no Generate button.
- [ ] **Retake** gives a new set; **Start over** asks first, then clears.
- [ ] Help me choose: Marketing → AI for Marketing ready; Finance → coming soon, with AI From Zero offered; "Move into tech" + "learn to code" → JavaScript, with no check offered.
- [ ] `/start?track=python` → explains that Python's check isn't ready.
- [ ] Signed in mid-onboarding → sign out in another tab → `/start` clears with a notice.
- [ ] Keyboard only: Tab, Space and arrow keys through a whole run; focus is visible; each step's heading receives focus. Repeat with VoiceOver.
- [ ] Software Engineering academy page: AI for Software Engineers under "Also relevant", plus the roadmap. AI Engineering & Automation academy page lists AI for Software Engineers.
- [ ] Free Resources signed in: like and unlike change the count and highlight; reload keeps your liked state; devtools shows no emails or like lists in page data or API responses.
- [ ] AI Mentor: a 6th question within a minute shows the slow-down message.
- [ ] Content owner reviews all 33 questions in `lib/learning/assessment/bank.server.ts`.

---

## 11. Exact scope for Phase 01C: Curriculum Engine & Plan Preview

**Goal:** turn a placement and onboarding answers into a deterministic, explainable plan preview for AI From Zero and AI for Marketing. It replaces the summary's "coming in the next phase" with a real plan, still session-only.

**In scope:**
1. **Skill graph v1** (04 §2) for the two tracks: about 40 skills with prerequisite edges, durations and `requires_coding`. Graph validation: acyclic, no coding edges from no-code tracks, every focus and safety skill present. Prerequisite inference for `skip` skills (03 §3.6).
2. **Track templates** (04 §3): months → modules → weeks → day types (lesson, practice, review, project, rest) for 3, 6, 9 and 12 months (AI From Zero: 3).
3. **Plan generation** (04 §4–6), pure and deterministic:
   - drop or shorten skills by placement; safety is always included;
   - goal outcomes first;
   - fit to weekly capacity, flagging plans that don't fit with options to adjust;
   - month, week and day schedule from start date, study days and a **time zone** (add the onboarding field);
   - "why this is in your plan" explanations.
   - Versioned (`engine_version`, `template_version`), so plans are reproducible.
4. **Plan preview UI** in the onboarding flow: a month and week overview, a "this week" view, and per-day items labelled with their source skill. Labelled "Your plan isn't saved yet". The **Generate my plan** button appears only now that generation actually works.
5. **Content mapping:** plan days link to the existing Day 1 preview. Other days show titles and outcomes only (writing AI From Zero Days 2–9 and marketing month 1 is Phase 1 content work, unless pulled forward).
6. **Tests:** engine unit and property tests (08 §3 "Curriculum engine": coverage, ordering, capacity fit, determinism, no code on no-code tracks, safety always present), E1 and E8 extended to the plan preview, and accessibility checks.

**Out of scope for 01C:** persistence and `/app/*` (Phase 2, after the gate); PDF export (unless approved as 01D); AI-generated text; new database tables; new tracks.

**Do in parallel (owner action):**
- §9.1 access (inventory output, staging project);
- the Phase 01A configuration items;
- the content review of the 33 questions;
- the Ari persona decision;
- approval of `@supabase/ssr` and a shared rate-limit store, if wanted for Phase 2.
