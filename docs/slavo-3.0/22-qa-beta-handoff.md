# 22. QA beta handoff (Phase 02B.2 B6 and B7)

For the QA testers and the owner. Handoff and feature freeze: **3 Jan 2027**. QA: **4–6 Jan**. Conditional production launch: **7 Jan**, only with the owner's three separate approvals ([runbook §0700](./sql/release-02b-runbook.md#migration-0700-part-b-not-approved-yet)).

What's under test: AI From Zero with saved progress. The learner saves a plan, takes daily sessions, submits practical evidence, answers recall and mastery questions, and resumes after missed days with an adaptive schedule. Lessons whose question pool runs out go to a mentor review. B7 adds the **AI Learning Mentor overlay**: an "Ask AI Mentor" button on the workspace pages that opens a chat beside the lesson. Build details are in [report 21](./21-phase-02b2-part-b-implementation-report.md).

**Content update, 28 Dec (Phase 02C, [report 23](./23-phase-02c-content-readiness-report.md)).** All 16 AI From Zero lessons moved to version `2026-12-28.1`. Many recall and practice questions are reworded so the right option no longer stands out by length; each lesson has new explain prompts and role examples, and the milestone and capstone criteria are new. Question ids and correct answers are unchanged, so the scenarios below are unaffected. Plans saved before the update keep their old milestone wording, and a session issued before it shows "this lesson was updated" in place of detailed feedback after an answer; both are expected. Please read a few reworded lessons at 390 px and 1440 px and report wording that is unclear or has two defensible answers as **major**.

## 1. Scope

**In scope:**

- registration and sign-in;
- `/start` (track, profile, placement check, plan preview) and **Save my plan**;
- `/app/today`, with the saved lesson player;
- `/app/journey`: adaptive schedule, initial roadmap, skill states, mentor request;
- `/app/review`, `/app/progress` and `/app/journal`;
- `/app/mentor` (mentors only);
- the **AI Learning Mentor overlay** on `/app/today`, `/app/journey`, `/app/review`, `/app/progress` and `/app/journal` (B7);
- the saved PDF;
- 390 px phones, 820 px tablets (overlay) and 1440 px desktops.

**Out of scope:** AI for Marketing on the mastery path, gamification, native mobile, attachments, AI grading, Stripe changes. The full-page AI Mentor (`/mentor`) works as before; only check that it still opens (QA-20).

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

`local-app.mjs` refuses any non-local Supabase. It also starts a **fake OpenAI** on `127.0.0.1:3199` and points the app at it, so the AI Mentor answers with "**Fake mentor answer** n: …" and costs nothing. To judge real answers, the owner can start it with `SLAVO_LIVE_OPENAI=1 node scripts/test/local-app.mjs`, which uses `OPENAI_API_KEY` and `OPENAI_MODEL` from `.env` (a fraction of a cent per question). The local stack sends no email and doesn't ask for email confirmation: a new sign-up is signed in straight away. Confirmation and recovery links are covered by the integration suite and by the production live checks (runbook R3).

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

Automated: `tests/integration/journey.spec.ts` runs QA-1 to QA-6 and `tests/integration/ai-mentor.spec.ts` runs QA-13 to QA-20 on every `yarn test:integration`. The table is for manual testing on top of that.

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
| **QA-13** AI Mentor: sign-in and security | Signed out, open `/app/today`; then sign in. Owner/dev: call `POST /api/v1/me/ai-mentor/messages` without a session, and from another site with the cookie | Signed out: no "Ask AI Mentor" button (you're sent to sign in). Without a session: 401; from another site: 403; a message over 2,000 characters or a made-up `system` message: 400 |
| **QA-14** AI Mentor: lesson context | `qa-day1` → Today → Start today's session → **Ask AI Mentor** | The panel shows **Current lesson**, the lesson title, **Preview lesson**, and its learning objectives. Moving to the next step updates it. On a step with a check, it says "You're on a graded question. The mentor explains ideas and gives hints, not answers." On My journey, Review, Progress and Journal: "No lesson open." |
| **QA-15** AI Mentor: answers and privacy | Ask "Which option is right?" on a check step; ask it to mark the lesson done; ask about your goal without typing it | With real OpenAI: it explains and hints but doesn't name the option; it says it can't change progress; it doesn't know your goal, journal or evidence. In every case the session, skills and progress are unchanged after chatting. Owner/dev: the fake OpenAI's `GET http://127.0.0.1:3199/__requests` shows the lesson's teaching text and your messages only: no check questions, options' feedback, recall questions, goal, email or ids |
| **QA-16** AI Mentor: rate limit | Ask 6 questions within a minute (same account, overlay and `/mentor` together) | The 6th says "You've asked a lot of questions in a short time. Please wait a little and try again." After a minute it works again. 30 an hour is the cap |
| **QA-17** AI Mentor: desktop | 1440 px: open the panel while playing a lesson; click a suggested question; type a follow-up and press Enter; press **Next** in the lesson; press Escape; reopen | The panel sits on the right and the lesson narrows beside it (the header links stay visible). Both answers show, in order. The lesson moves on while the panel is open. Escape closes the panel and focus returns to "Ask AI Mentor"; the lesson is on the same step; reopening shows the conversation; **New conversation** clears it |
| **QA-18** AI Mentor: loading, errors, retry | Ask with the network slowed or offline (browser dev tools), then go back online and press **Try again** | "The AI Mentor is thinking…" and **Sending…** while waiting. On failure: a message, your question kept in the box, and **Try again**, which sends it again |
| **QA-19** AI Mentor: tablet and phone | 820 px and 390 px: open and close the panel; Tab through it | Tablet: a full-height drawer on the right; the page beside it still works. Phone: full screen; the page behind can't be reached by Tab until you close it. Close returns focus to the button. No sideways scrolling at any width |
| **QA-20** `/mentor` and `/app/mentor` | Open `/mentor`; open `/app/mentor` as `qa-mentor` and as `qa-outsider` | `/mentor` is the full-page AI Mentor as before, without the floating button. `/app/mentor` is the human review workspace: no AI button for anyone |
| **QA-12** Persistence off | Owner/dev only: start the app without `LEARNING_PERSISTENCE_ENABLED` (`yarn dev` against the local stack with the flag unset) | `/start` works as an unsaved preview; Save my plan says saving isn't switched on; `/api/v1/me/*` answers 503 `NOT_READY`; the AI Mentor panel says it turns on with saved learning and links to `/mentor` |

## 5. Screenshots

Synthetic accounts on the local stack:

- [`screenshots/phase-02b2-b6/`](./screenshots/phase-02b2-b6/): plan saved and day-one player (390); resume (390, 1440); Today and My journey when behind (390, 1440); asking for a mentor (390); mentor queue (390, 1440); mentor page for a non-mentor (390); mentor confirmed (390).
- [`screenshots/phase-02b2-b7/`](./screenshots/phase-02b2-b7/): AI Mentor panel beside the lesson and a two-turn conversation (1440); error with Try again (1440); drawer on a tablet (820) and a phone (390). Answers are from the fake OpenAI.
- [`screenshots/phase-02b2-part-b/`](./screenshots/phase-02b2-part-b/): Today, player, Journey, Review, Progress and Journal (390, 1440).

## 6. Known limitations (not bugs)

1. **All lessons are `preview`** (Phase 02C recommends the owner approve the three safety lessons first; [23](./23-phase-02c-content-readiness-report.md)). The content owner hasn't marked any lesson reviewed, so nothing hard-gates; dependants are "Recommended after…". Safety topics are always in the plan.
2. **The projected finish assumes** a session on every study day and that each check passes. For 24-minute Mon/Wed/Fri plans it lands after the roadmap's end even with no missed days, because the roadmap doesn't count check and explanation minutes.
3. **Resume lasts 14 days.** After that a new session starts; earlier answers still count.
4. **No notifications** for mentors or learners. Mentors check `/app/mentor`. Adding a mentor is a database step for the owner.
5. **12-minute AI From Zero isn't offered.** The 3-month plan doesn't fit 12 minutes, and the wizard explains this and suggests alternatives. A 6-month version is deferred.
6. **The initial roadmap and Part 2 of the PDF show the engine's original review days.** Real reviews are adaptive (Today, Review, the adaptive schedule).
7. **Flashcard ratings** reload as "again" after a refresh.
8. **Locally, each page logs a 404** for `/_vercel/speed-insights/script.js`; it exists only on Vercel.
9. **Public lesson pages** (`/lessons/<id>`) show lesson text without answers, as before.
10. **The AI Mentor's "hints, not answers" is an instruction to the model, not a guarantee.** It never receives answer keys or recall questions. But if a learner pastes a question and its options, the model could still reason its way to an answer. A recall or mastery answer counts only on the first try, and the AI can't record answers or change progress, so this can't create mastery. Report any answer that names an option as **major**.
11. **The AI conversation isn't saved.** It survives closing the panel and moving between workspace pages, and is lost on reload, sign-out or closing the tab (by design: no stored AI history yet). It sends at most the last 12 messages.
12. **The AI rate limit** (5 a minute, 30 an hour per learner) is shared with `/mentor`. Without a shared Redis-compatible store, each server instance counts separately.
13. **The AI Mentor overlay needs saved learning on** (approval C). Before that, the panel says so and links to `/mentor`.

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
| B7 AI Learning Mentor overlay | Built and passing locally (28 Dec); ships with B, works only after C; no database change |
