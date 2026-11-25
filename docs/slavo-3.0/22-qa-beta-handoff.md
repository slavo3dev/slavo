# 22. QA beta handoff (Phase 02B.2 B6)

For the QA testers and the owner. Handoff and feature freeze: **3 Jan 2027**. QA: **4–6 Jan**. Conditional production launch: **7 Jan**, only with the owner's three separate approvals ([runbook §0700](./sql/release-02b-runbook.md#migration-0700-part-b-not-approved-yet)).

What's under test: AI From Zero with saved progress. The learner saves a plan, takes daily sessions, submits practical evidence, answers recall and mastery questions, and resumes after missed days with an adaptive schedule. Lessons whose question pool runs out go to a mentor review. Build details are in [report 21](./21-phase-02b2-part-b-implementation-report.md).

## 1. Scope

**In scope:**

- registration and sign-in;
- `/start` (track, profile, placement check, plan preview) and **Save my plan**;
- `/app/today`, with the saved lesson player;
- `/app/journey`: adaptive schedule, initial roadmap, skill states, mentor request;
- `/app/review`, `/app/progress` and `/app/journal`;
- `/app/mentor` (mentors only);
- the saved PDF;
- 390 px phones and 1440 px desktops.

**Out of scope:** AI for Marketing on the mastery path, gamification, native mobile, attachments, AI grading, Stripe changes. The AI Mentor chat (`/mentor`) works as before but isn't part of this test.

## 2. Environment

There's no staging project (owner decision), so QA runs on an **isolated local stack**: a disposable Supabase (Postgres 15, the same schema as production plus migration 0700) and the production build of the app. Nothing in it touches production or real learners.

```bash
nvm use                      # Node 24
yarn install
supabase start               # project slavo-local
supabase db reset            # fresh database with every migration, 0700 included
node scripts/test/local-app.mjs   # production build, http://localhost:3100, persistence ON (local only)
# in a second terminal:
node_modules/.bin/jiti scripts/qa/seed-local.ts
```

`local-app.mjs` refuses any non-local Supabase. The local stack sends no email and doesn't ask for email confirmation: a new sign-up is signed in straight away. Confirmation and recovery links are covered by the integration suite and by the production live checks (runbook R3).

## 3. Synthetic accounts

`scripts/qa/seed-local.ts` creates these accounts through the real app and prints one password for all of them, generated per run. Re-run it to reset them; it deletes only earlier `qa-*@example.test` accounts. "Days ago" states are made by moving that account's saved history back in time in the local database.

| Account | State | Scenario |
|---|---|---|
| `qa-new@example.test` | Signed up, no plan | QA-1 |
| `qa-day1@example.test` | 45 min, every day; first session issued, untouched | QA-1 |
| `qa-recall@example.test` | Day one recorded yesterday | QA-2 |
| `qa-resume@example.test` | Yesterday's session half done | QA-3 |
| `qa-behind@example.test` | 24 min Mon/Wed/Fri; a few sessions, then 2 weeks missed | QA-4 |
| `qa-kiritimati@example.test` | Plan in Pacific/Kiritimati (UTC+14) | QA-5 |
| `qa-needs-mentor@example.test` | Every mastery check failed; one lesson needs a mentor review | QA-6 |
| `qa-mentor-requested@example.test` | Mentor review requested | QA-6 |
| `qa-mentor@example.test` | Mentor | QA-6 |
| `qa-outsider@example.test` | No plan; for isolation checks | QA-7 |

Testers can also register new accounts with any `@example.test` address.

## 4. Scenarios and expected results

Automated: `tests/integration/journey.spec.ts` runs QA-1 to QA-6 on every `yarn test:integration`. The table is for manual testing on top of that.

| # | Steps | Expected |
|---|---|---|
| **QA-1** Register to day one | Register (or `qa-new`), `/start?track=ai-from-zero`, answer the profile, pick every day and 45 minutes, take the 6-question check, Generate my plan, enter a goal, **Save my plan**, Go to Today, Start today's session, play it to the end, Record session | Plan preview says "unsaved" until saved; after saving, "Your plan is saved." The player says "Saved to your account." Day one has no recall; it ends with 3 "Check your understanding" questions and a four-part explanation. Recording before everything is saved says "A few activities aren't saved yet (n)…". After recording: the skills demonstrated and the next review date. Elapsed time is never shown as completion |
| **QA-2** Next day | `qa-recall` → Today | Session starts with "Recall: start with what you remember" for yesterday's lesson. Each recall question takes one answer; after answering you see whether it was right and why. Double-tapping an answer records one attempt |
| **QA-3** Resume | `qa-resume` → Today | "You started this session on <yesterday>. It continues today with your saved answers…"; the button says **Resume this session**; the items done yesterday are still done |
| **QA-4** Missed days | `qa-behind` → Today, then My journey, then Download PDF | Today: a session for today (no back-dated sessions), "you'd finish around <date>" when it differs from the plan. My journey: **Your adaptive schedule** (next 6 sessions, moved work shows "(planned <date>)", "about N study days behind the roadmap; nothing you've done is lost", projected vs planned end) above **Your initial roadmap** ("as first planned… these dates don't move"). Completed and demonstrated counts on Progress unchanged. PDF: "SAVED PLAN", Part 1 adaptive schedule, Part 2 initial roadmap; never "UNSAVED PREVIEW" |
| **QA-4b** Free and catch-up days | Any learner who's behind, on a roadmap day with no new work | "A catch-up session: your roadmap left today free, but some work is still waiting…". A learner on track sees the free day as free |
| **QA-5** Time zones | `qa-kiritimati` → Today; compare with a UTC account | Today's date is Kiritimati's date (a day ahead of UTC for most of the day). The session and review dates follow the plan's zone, not the device or server |
| **QA-6** Exhausted pool and mentor | `qa-needs-mentor` → My journey → the lesson marked *Needs a mentor review* → optional note → **Ask for a mentor review**. Then `qa-mentor` → `/app/mentor` → write feedback → **Understanding demonstrated** (or **Not yet**). Back as the learner → My journey | Learner: "Mentor review requested on <date>". The adaptive schedule mentions it assumes the review passes. Mentor sees the lesson, "Learner xxxxxx" or a username (never an email), attempts, "x of 9 recall answers right", the learner's explanation and note; **no questions, options or answers**. Feedback is required. After deciding, the request leaves the queue; the learner sees "A mentor confirmed your understanding" (skill *Demonstrated*) or "not yet" with the feedback and can ask again. A second decision on the same request is refused |
| **QA-6b** Mentor page for others | `qa-outsider` (or any learner) → `/app/mentor` | "This page isn't available for your account." |
| **QA-7** Isolation | Sign in as `qa-outsider`; paste another learner's session URL or API path (for example `/api/v1/me/sessions/<their id>/complete`) | "Not found" every time; outsider's Today says there's no saved plan; journal empty |
| **QA-8** Retries and two tabs | Open Today in two tabs; answer the same recall question in both; record the session in both | One attempt counts; the second tab shows the recorded result. One completion; no duplicate mastery |
| **QA-9** Wrong answers | Answer a practice check wrongly, then rightly; fail a mastery check (2 of 3 wrong) | Practice: second try allowed, answer revealed after. Mastery failed: lesson stays *Completed* (not lost); next session has **Practise again** with corrective explanations and 3 questions not seen before |
| **QA-10** Phone and desktop | Every `/app/*` page and `/start` at 390 px and 1440 px | No sideways scrolling; one main heading; every button and field labelled; keyboard focus visible |
| **QA-11** Labels and honesty | Browse My journey and lessons | Every lesson shows **Preview lesson** (none is reviewed yet); dependants say "Recommended after…", never locked by an unreviewed lesson; safety topics labelled |
| **QA-12** Persistence off | Owner/dev only: start the app without `LEARNING_PERSISTENCE_ENABLED` (`yarn dev` against the local stack with the flag unset) | `/start` works as an unsaved preview; Save my plan says saving isn't switched on; `/api/v1/me/*` answers 503 `NOT_READY` |

## 5. Screenshots

Synthetic accounts on the local stack:

- [`screenshots/phase-02b2-b6/`](./screenshots/phase-02b2-b6/): plan saved and day-one player (390); resume (390, 1440); Today and My journey when behind (390, 1440); asking for a mentor (390); mentor queue (390, 1440); mentor page for a non-mentor (390); mentor confirmed (390).
- [`screenshots/phase-02b2-part-b/`](./screenshots/phase-02b2-part-b/): Today, player, Journey, Review, Progress and Journal (390, 1440).

## 6. Known limitations (not bugs)

1. **All lessons are `preview`.** The content owner hasn't marked any lesson reviewed, so nothing hard-gates; dependants are "Recommended after…". Safety topics are always in the plan.
2. **The projected finish assumes** a session on every study day and that each check passes. For 24-minute Mon/Wed/Fri plans it lands after the roadmap's end even with no missed days, because the roadmap doesn't count check and explanation minutes.
3. **Resume lasts 14 days.** After that a new session starts; earlier answers still count.
4. **No notifications** for mentors or learners. Mentors check `/app/mentor`. Adding a mentor is a database step for the owner.
5. **12-minute AI From Zero isn't offered.** The 3-month plan doesn't fit 12 minutes, and the wizard explains this and suggests alternatives. A 6-month version is deferred.
6. **The initial roadmap and Part 2 of the PDF show the engine's original review days.** Real reviews are adaptive (Today, Review, the adaptive schedule).
7. **Flashcard ratings** reload as "again" after a refresh.
8. **Locally, each page logs a 404** for `/_vercel/speed-insights/script.js`; it exists only on Vercel.
9. **Public lesson pages** (`/lessons/<id>`) show lesson text without answers, as before.

## 7. Reporting a bug

For each bug, give:

- the account (from §3) or "new account";
- the page and screen width;
- the steps;
- what you expected and what happened;
- a screenshot.

Never paste the shared password or anything from a real account. Severity:

- **blocker:** data lost, another learner's data visible, answers visible before answering, or can't continue;
- **major:** a scenario's expected result fails;
- **minor:** text or layout.

## 8. Release status (owner)

| Gate | Status |
|---|---|
| Local test suites ([21 §5](./21-phase-02b2-part-b-implementation-report.md#5-test-results-local-stack-only)) | Passing on 27 Dec (local stack only; not a staging or production pass) |
| Migration 0700 rehearsal on production's schema, with rollback and re-apply | Passing locally |
| Content review | Safety lessons and flagged questions revised; **owner approval pending**; all lessons `preview` |
| A. Migration 0700 on production | **Not approved** |
| B. Deploy | **Not approved** |
| C. `LEARNING_PERSISTENCE_ENABLED` on production | **Not approved** (needs A and B first) |
