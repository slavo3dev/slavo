# 15 — Mobile and Microlearning Architecture

Date: 2026-12-20 · Phase 01D · Status: **the microlearning domain and the preview routes are implemented. The saved-progress API and the mobile app are designed here but not built.**

This document explains:

- how daily microlearning works in the domain;
- how the web app uses it today;
- how a future React Native (Expo) app will use **the same engine and the same server APIs**, with no second engine and no mobile database.

## 1. Principles

1. **One engine, on the server.** Plans, today's session and the roadmap are computed by `lib/learning/` on the server. Web and mobile are both thin clients of the same routes.
2. **Pure, shared domain code.** `lib/learning/` has no React, Next.js or React Native imports. A future Expo app may import the *client-safe* parts directly:
   - the types;
   - `lib/learning/microlearning/sessions.ts` (formats);
   - `lib/learning/microlearning/player.ts` (player state and completion rules).

   It never imports the lesson library, the engine, assembly or anything `server-only`.
3. **Public shapes only.** Clients receive a `PlayerScript` (lesson or session) built from `toPublicLesson`. Knowledge-check answers, option feedback and explanations stay on the server.
4. **Completion is shown by activity, never by time.** `blockStatus`, `stepDone` and `scriptDone` decide what "done" means on every platform. Minutes are guidance only.
5. **No mobile-specific database.** The app has no local source of truth. It may cache the last response for offline reading and queue submissions (§7), but the server decides.
6. **Same identity rules.** Identity comes from a verified Supabase session, never from a request body (§8).

## 2. The microlearning method

One session per study day, in one of three formats (`lib/learning/microlearning/sessions.ts`):

| Minutes | Name | Learn | Practice | Recall | Reflect |
|---|---|---|---|---|---|
| 12 | Daily Focus | 5 | 4 | 2 | 1 |
| 24 | Skill Builder | 9 | 9 | 4 | 2 |
| 45 | Deep Learning | 15 | 22 | 5 | 3 |

- The allocations are **defaults, not quotas**. The engine fills the day's capacity (`session − reflect`) with whatever the skill graph needs next:
  - a short lesson may leave room for review;
  - a long practice part may take most of the day.
- Required work on a day never exceeds the selected session length, and never exceeds 45 minutes.
- Long lessons and projects are **split into parts across days** ("part 2 of 3"). Nothing is silently dropped. If the work doesn't fit the plan length, the engine refuses and offers tested alternatives:
  - a focused plan;
  - a longer session;
  - more study days;
  - a longer plan.
- In microlearning plans the smallest schedulable part is 3 minutes (`MICRO_MIN_PART_MINUTES`). The reflection is the session's reflect allocation, not the legacy fixed 5 minutes.
- **Legacy compatibility.** Plans requested with the old `dailyMinutes` keep their exact Phase 01C schedules. Fingerprints in `tests/unit/fixtures/legacy-plan-fingerprints.json` pin them. The onboarding mapping from old settings to sessions is:
  - ≤ 15 minutes → 12;
  - ≤ 30 → 24;
  - otherwise → 45.

## 3. Domain modules

| Module | Responsibility | Client-safe |
|---|---|---|
| `content/model.ts` | `LessonContent` model, validation, `toPublicLesson`, `checkAnswer` | Types and `toPublicLesson` only; `checkAnswer` runs on the server |
| `content/lessons.ts`, `content/library/*` | The lesson registry (18 lessons) | **No** |
| `curriculum/engine.ts` | Plan generation (legacy and microlearning rules) | **No** |
| `microlearning/sessions.ts` | Formats and allocations | Yes |
| `microlearning/assemble.ts` | `buildToday` and `buildSessionScript`: a plan day → today summary → session script | **No** |
| `microlearning/player.ts` | `PlayerScript` and player state, completion rules, `scriptForLesson` | Types and state functions: yes. `scriptForLesson` is used by the server. |
| `roadmap/*` | PDF roadmap from the same plan | **No** |

The content model's fields are:

- id, version and status (`preview` | `reviewed`);
- skill reference, module and order, objectives, `technical`;
- sections tagged `learn` or `practice`, each with minutes;
- blocks: `text`, `worked_example`, `code`, `callout`, `exercise`, `knowledge_check`;
- flashcards, reflection prompt, summary and completion criteria;
- review offsets (days 2, 7, 21 and 60) and an optional safety note.

Rendering is the client's job. Strings carry no HTML or Markdown.

## 4. API contracts

All routes:

- are App Router Route Handlers under `app/api/*`;
- use `readGuardedJson` (rate limit, `application/json` and a size limit) and exact-key parsing;
- respond `Cache-Control: no-store`;
- use the error envelope `{ "error": { "code", "message" } }`.

Dates are `YYYY-MM-DD` in the plan's time zone.

### 4.1 Implemented now (unsaved preview)

| Route | Body | Response | Limit |
|---|---|---|---|
| `POST /api/plans/preview` | `{ handoff, answers: {…, sessionMinutes}, … }` (as in 01C, with `sessionMinutes` 12/24/45 or legacy `dailyMinutes`) | `PlanOutcome` | 01C limit |
| `POST /api/sessions/preview` | the plan request + `date` (`null` = today in the plan's time zone) | `SessionPreview { today, session: TodaySession, script: PlayerScript \| null }` | 120 per 10 min |
| `POST /api/plans/roadmap` | the plan request | `application/pdf` attachment; 409 `PLAN_NO_FIT` | 20 per 10 min |
| `POST /api/lessons/check` | `{ lessonId, version, checkId, optionId, attempt }` (512 B max) | `{ correct, feedback, explanation?, correctOptionId? }`. The explanation and answer are revealed when correct or from attempt 2. 409 `LESSON_CHANGED` if the version is stale. | 300 per 10 min |

`TodaySession.state` is one of:

- `scheduled`;
- `rest_day`;
- `before_start`;
- `after_end`.

Every activity carries an `availability`:

- `lesson`: playable;
- `outline`: shown honestly as "not written yet", never playable;
- `self_guided`.

In the preview, the placement reaches these routes only as the server-signed, 2-hour handoff token. Mobile can use these routes unchanged for an anonymous preview.

### 4.2 Version 1 for saved progress (contract 02A; built in 02B.2 Part B, local stack only)

These replace the handoff with the signed-in learner's saved placement and plan. The request and response types are fixed in [`lib/learning/api/contracts.ts`](../../lib/learning/api/contracts.ts) (`API_VERSION = "v1"`). Built in Phase 02B.2 Part B ([21](./21-phase-02b2-part-b-implementation-report.md)) behind `LEARNING_PERSISTENCE_ENABLED`, which is off on production until the owner approves migration 0700 and persistence. `GET /api/v1/lessons/:id`, `POST /study-time` and `POST /sync` are **not built** yet.

| Route | Purpose | Notes |
|---|---|---|
| `GET /api/v1/me/plan` | The active plan, its revision and pinned versions | `NOT_FOUND` if none |
| `POST /api/v1/me/plan` | Create or regenerate from the saved placement and new settings | A new append-only revision; completed history is kept (§6) |
| `GET /api/v1/me/today?date=` | The issued session for the date, with the player script, progress and `composition` | Today's session is composed by `composeDay` (recall first, remediation, new work, mastery check) and issued on first request; a missed past day is never issued; a future day is a preview |
| `GET /api/v1/lessons/:id` | `PublicLesson` + `PlayerScript` for one lesson | Public content; `ETag` = lesson version |
| `POST /api/v1/me/sessions/:sessionId/checks` | `{ lessonId, lessonVersion, checkId, optionId }` | Graded in the database (`submit_knowledge_check`) against server-only keys. Each answer is a new attempt; explanation and answer only when right or from attempt 2 |
| `PUT /api/v1/me/sessions/:sessionId/evidence/:blockId` | `{ kind, itemsDone, note?, clientEventId }` | Practice, checklist, flashcard, project and self-recall evidence; self-assessed, never mastery |
| `PUT /api/v1/me/sessions/:sessionId/reflection` | `{ text, clientEventId }` | 20–1,000 characters; never sent to AI or analytics |
| `POST /api/v1/me/sessions/:sessionId/complete` | `{ clientEventId }` | **No** done flag, score or duration. `complete_session` verifies the recorded evidence against the issued requirements, then writes the completion and review schedule in one transaction |
| `POST /api/v1/me/study-time` | `{ sessionId, localDate, activeSeconds, source, clientEventId }` | Informational only; never evidence of learning or completion |
| `POST /api/v1/me/sessions/:sessionId/recall` | `{ blockId, optionId }` | One attempt per recall question, graded by `submit_recall`; `counts` is false for a question seen before |
| `PUT /api/v1/me/sessions/:sessionId/explanation/:blockId` | `{ clientEventId, answers }` | The four-part explanation, each answer ≤ 1,000 characters; self-assessed |
| `GET /api/v1/me/skills` | Each skill's state and lock reason | `locked`, `available`, `completed`, `practise_again`, `needs_mentor_review`, `demonstrated`, `credited` |
| `GET /api/v1/me/journal` | The learner's explanations | Owner only |
| `GET /api/v1/me/progress` | Completion, consistency, milestones, recall, mastery, reviews, days behind, kept separate | Completion never implies mastery |
| `GET /api/v1/me/reviews?from=&to=` | Due spaced reviews | Created on verified completion |
| `POST /api/v1/me/sync` | Up to 50 queued events, applied in order (§7) | Idempotent by `clientEventId`; returns accepted and rejected IDs and the new `today` |

Rules for every `/api/v1/me/*` route:

- identity from the verified request (§8), never from the body;
- a per-request Supabase client carrying the learner's JWT (`supabaseAsLearner`), so RLS enforces ownership; no service role for learner operations;
- another learner's resource answers `NOT_FOUND`, never `FORBIDDEN`, so IDs can't be probed;
- every mutation except a check answer (each answer is a new attempt) carries `clientEventId` and is idempotent; in a sync batch every event, checks included, has one;
- clients send the `Slavo-Api-Version` header, and an unknown version gets 400 `UNSUPPORTED_VERSION`; breaking changes get a new version path;
- strict parsing, `no-store`, and no learner text in logs.

## 5. Review scheduling

**Built in Part B** ([21 §1 B3](./21-phase-02b2-part-b-implementation-report.md#b3-mastery-based-progression-liblearningprogression-pure)) for saved plans: a 1, 3, 7, 14, 30-day ladder that moves up a step on a recalled review and back one on a not-recalled one, counted from the day the session was actually done in the plan's time zone. Recall opens each session after the first. A missed review is never dropped and never counts as a failure; it comes back in the next session's recall, within the recall budget. Safety skills keep a 30-day maintenance review after the ladder. The shared blocks `recall_check` and `explanation` are in `PlayerScript`, so a mobile client renders the same sessions. B6 adds `GET /api/v1/me/schedule` (adaptive schedule) and the mentor-review routes; a mobile client uses them unchanged with a bearer token. Block ids are lowercase letters, digits and hyphens only.

The unsaved preview still uses each lesson's `review.offsets` (default `[2, 7, 21, 60]` days): the engine schedules reviews into the plan as `review` tasks, and the PDF shows them. In a saved plan those planned days are informational; the ladder decides when reviews are due.

## 6. Plans changing over time

- A plan records `{ engine, template, skillGraph, lessons, catalog, assessment }` versions.
- Regenerating (a new schedule, a new session length or a new content version) **never rewrites completed history**:
  - completions and reflections keep the plan version, task ID and lesson version they were made against;
  - the new plan starts from the regeneration date;
  - skills already completed are treated as known (as placement-skipped skills are now).
- A lesson whose version changed after completion stays completed. The learner may be offered the update as a review.
- Missed days are rescheduled with the same engine, not by a mobile-only rule.

## 7. Offline and progress sync (mobile)

- The app caches the last `SessionPreview` and the lesson scripts it has opened, for reading offline. This is a cache, not a source of truth.
- Answers to knowledge checks need the server (answers aren't on the device). Offline, the player shows "Check when you're back online" and lets the learner continue to other blocks. The step completes once the check is answered.
- Written exercises, flashcard ratings, reflections and completions are queued locally as events with a `clientEventId` (a UUID) and sent to `POST /api/me/sync`.
  - The server applies them idempotently and in order.
  - It rejects events for stale lesson versions with `LESSON_CHANGED`.
  - It returns the authoritative `today`.
- Conflicts: the server wins. A completion is never undone by a later sync from another device.

## 8. Authentication: cookie sessions and mobile

**Implemented in Phase 02B.1** ([18 §2–3](./18-phase-02b1-implementation-report.md#2-session-architecture)):

- **Web:** `@supabase/ssr`. The browser client keeps the session in the first-party cookie `sb-slavo-auth` (SameSite=Lax, Secure on HTTPS). It is **not HttpOnly** yet, because the legacy Pages Router screens use the browser client; revisit when they move to the App Router.
  - PKCE sign-in; `/auth/callback` exchanges codes, `/auth/confirm` verifies email token hashes, `POST /auth/signout` is origin-checked.
  - `proxy.ts` refreshes the session on page loads. API routes never refresh tokens.
  - An old local-storage session moves into the cookie once, so existing learners stay signed in.
- **One server helper:** `requireLearner(req, res)` (`lib/auth/server.ts`) over `resolveRequestIdentity`:
  1. a bearer token first; if it is invalid or expired the request is **rejected**, never retried with the cookie;
  2. a bearer token and a cookie for a different user, or a corrupt cookie, is a conflict and is rejected;
  3. cookie-authenticated mutations need the site's own origin (or `Sec-Fetch-Site: same-origin`); bearer requests are exempt;
  4. it returns the user and `supabaseAsLearner(token)`, so RLS applies the same way for web and mobile.
- **Mobile (Expo, not built):** the Supabase client stores the session in `expo-secure-store` and sends `Authorization: Bearer <access token>`. Cookies are not used on mobile.
- **Compatibility:** no second auth system, no mobile database; the service-role key is never used for learner reads or writes. Only the issuer (`lib/learning/persistence/issuer.server.ts`) holds it, and it can only call `issue_plan` and `issue_session`.

## 9. React Native and Expo client (not built)

| Concern | Approach |
|---|---|
| Screens | Today, Session player, Lesson, Plan, Roadmap (opens the PDF from `POST /api/plans/roadmap` or `GET /api/me/roadmap`) |
| Player | Renders `PlayerScript` blocks natively. Uses `player.ts` state and completion functions directly, so "done" matches the web. |
| Design | The tokens from [10](./10-design-system.md) mapped to a native theme; no new palette |
| Accessibility | Screen-reader labels per block, focus to the step heading on Continue, dynamic type |
| Timers | None that block. Time guidance is optional text, as on the web. |
| Notifications | A local daily reminder at the learner's chosen time (future). No server push until persistence exists. |

## 10. What this phase did not do

- No mobile app.
- No `/api/me/*` routes.
- No database tables or migrations. (Phase 02A drafted them for staging and the local stack: [06 §3.2](./06-data-model.md#32-learning-records-phase-02a-migration-0300).)
- No persistent progress.

The web player keeps progress in `sessionStorage` (lesson pages) or in memory (the Today preview). Both are labelled unsaved.
