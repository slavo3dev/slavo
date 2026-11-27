# Slavo.io — Feature Reference

A complete inventory of what slavo.io does today, based on the code in this repository (version `2.0.3`, branch `develop`). Each feature lists where it lives, how it works, and any limitations.

For the roadmap and design rationale, see [`slavo-2.0/`](./slavo-2.0/).

---

## Contents

1. [Platform overview](#1-platform-overview)
2. [Homepage and marketing](#2-homepage-and-marketing)
3. [Learning paths (AI From Zero)](#3-learning-paths-ai-from-zero)
4. [Porch: daily learning community](#4-porch-daily-learning-community)
5. [Learning dashboard](#5-learning-dashboard)
6. [AI Mentor (Mica, AI Mentor, Mimi)](#6-ai-mentor-mica-ai-mentor-mimi)
7. [Free learning resources](#7-free-learning-resources)
8. [Comments system](#8-comments-system)
9. [Notifications](#9-notifications)
10. [Blog](#10-blog)
11. [Videos](#11-videos)
12. [Programs, payments and subscriptions](#12-programs-payments-and-subscriptions)
13. [Accounts and authentication](#13-accounts-and-authentication)
14. [Contact form](#14-contact-form)
15. [About page](#15-about-page)
16. [Navigation, layout and footer](#16-navigation-layout-and-footer)
17. [SEO, analytics and PWA](#17-seo-analytics-and-pwa)
18. [Small extras and unused code](#18-small-extras-and-unused-code)
19. [API reference](#19-api-reference)
20. [Data model (Supabase tables)](#20-data-model-supabase-tables)
21. [External services and environment variables](#21-external-services-and-environment-variables)
22. [Testing and quality](#22-testing-and-quality)
23. [Known gaps and caveats](#23-known-gaps-and-caveats)

---

## 1. Platform overview

Slavo.io is a learning and builder community for AI and technology, built around four ideas: **Learn. Practice. Build. Grow.** It combines structured lessons, a public daily-progress feed, habit tracking, an AI mentor, curated free resources, a large blog, and paid mentorship programs.

| Area | Stack |
|---|---|
| Framework | Next.js 16 (Pages Router), React 19, TypeScript, Node.js 24 |
| Styling | Tailwind CSS 3 (+ typography plugin), CSS Modules, animate.css |
| Database & auth | Supabase (Postgres + Auth) |
| Payments | Stripe (Checkout, Subscriptions, Webhooks) |
| AI | OpenAI (`gpt-6-luna`, openai SDK 7) |
| Email | Resend (transactional), Mailchimp (newsletter) |
| Hosting & perf | Vercel, Vercel Speed Insights |
| Analytics | Google Analytics 4 |
| Testing | Vitest (unit), Playwright (smoke) |

### Site map

| Route | Purpose | Auth |
|---|---|---|
| `/` | Homepage | Public |
| `/learn` | Learning paths catalog | Public |
| `/learn/ai-from-zero/day-1` | AI From Zero, Day 1 lesson | Public (sign-in optional) |
| `/porch` | Daily learning updates feed | Public to read; sign-in to post |
| `/porch/[id]` | Single shareable Porch update | Public |
| `/dashboard` | Habit and learning dashboard | Signed in (noindex) |
| `/mentor` | AI Mentor | Signed in to use |
| `/free-resources` | Community-curated learning links | Public to read; sign-in to vote |
| `/blog`, `/blog/[slug]` | Blog index and posts | Public |
| `/category/[...category]` | Blog posts by category | Public |
| `/videos`, `/video/[videoId]` | Curated YouTube video library | Public |
| `/programs`, `/programs/[id]` | Paid programs and checkout | Public; sign-in to buy |
| `/subscription` | Manage subscription | Signed in |
| `/success`, `/cancel` | Stripe checkout outcomes | Public (noindex) |
| `/login` | Sign in, sign up, reset password | Public (noindex) |
| `/update-password`, `/password-reset-success` | Password recovery flow | Public |
| `/auth/login`, `/auth/logout` | Redirect to `/login` / sign out this browser | Public |
| `/auth/callback`, `/auth/confirm` | Finish OAuth and email-link sign-in, confirmation and recovery (server) | Public |
| `POST /auth/signout` | Sign out (same-origin requests only) | Signed in |
| `/about` | Founder story and mission | Public |
| `/contact` | Contact form | Public |

---

## 2. Homepage and marketing

**File:** `pages/index.tsx`

The homepage is statically generated (`getStaticProps`, revalidated every 60 s) and composed of these sections, in order:

1. **Hero** (`components/Hero`): headline and primary calls to action.
2. **Solution** (`components/Sections/Solution`): the problem Slavo.io solves.
3. **Learning Paths** (`components/Marketing/LearningExperience`): introduces the path-based curriculum.
4. **Deliberate Practice**: explains the practice-first method.
5. **Daily Session**: what a single learning session looks like.
6. **Build and Share**: encourages building real projects and posting progress.
7. **Community / Porch Showcase** (`#community`): the 6 most recent Porch updates, loaded live from Supabase.
8. **Featured Posts**: blog posts marked `isFeatured: true` in their front matter.
9. **Founder Introduction**: short intro to Slavo.
10. **Final Call to Action**.

It also emits `WebSite` JSON-LD structured data for search engines.

Other components in `components/Marketing` and `components/Sections` (some unused, see section 18): `ProgramsOverview`, `WhoItsFor`, `FreeResourcesTeaser`, `SeoTextBlock`, `Growth`, statistics counters (`react-countup`), feature cards, pricing cards, info section and breadcrumb.

---

## 3. Learning paths (AI From Zero)

**Files:** `pages/learn/index.tsx`, `pages/learn/ai-from-zero/day-1.tsx`, `lib/learning/*`, `context/LearningPreviewContext.tsx`

### Learning paths catalog (`/learn`)

- Shows the **AI From Zero** path ("Practical AI literacy for beginners"), its outcomes and success criteria, and a **Preview Day 1** button.
- Lists upcoming paths: **Coding & Technology**, **AI Automation & Agents**, **Build & Launch** (marked "Planned").
- Displays a persistence notice explaining that enrollment and saving are not yet enabled.

### Day 1 lesson: "What AI Can and Cannot Do" (`/learn/ai-from-zero/day-1`)

Estimated 25 minutes. The lesson follows a **Learn → Practice → Reflect** loop:

1. **Learn one concept.** Three content blocks ("Useful assistance, not a guarantee", "Know the limits", "Keep a human checkpoint") plus a worked example. The learner ticks "I have read the lesson and example."
2. **Practice: choose a safe next action.** Three realistic scenarios (summarizing your own notes, a surprising AI-cited statistic, an urgent medical question). For each, the learner picks one of:
   - Draft with AI and compare with the original
   - Verify the claim in a reliable original source
   - Seek qualified human or emergency help

   **Check practice** grades the answers against an answer key and shows per-criterion feedback ("Met" / "Needs improvement") with an explanation. Every attempt is recorded in memory.
3. **Recall and reflect.** A free-text reflection (20 to 1,000 characters) on where AI could help and what human check you'd apply.
4. **Complete.** The complete button stays disabled until all requirements are met. A status message explains what's still missing:
   - reading not confirmed,
   - practice not passed,
   - answers changed since the last check (must re-check),
   - reflection too short or too long.
5. **Reset** clears the preview and starts over.

### Learning engine (`lib/learning/`)

- `contracts.ts` defines the domain model: `LearningPath`, `LearningModule`, `Lesson`, `Exercise`, `ExerciseAttempt`, `Feedback`, `Enrollment`, `LessonProgress`, `ReviewSchedule` (for spaced repetition), `LearningSignals` and request types.
- `day-one.ts` holds the Day 1 content, exercise and path/module definitions.
- `engine.ts` contains pure functions: `evaluateDayOne`, `recordPreviewAttempt`, `completionBlocker`, `checkedPreviewFeedback`, `completePreview`, `previewSignals`.
- The engine keeps **completion**, **consistency** and **proficiency** as separate signals. Passing an exercise is never treated as mastery (`proficiency: "not_assessed"`).

### Persistence status

- **Production:** learning is an unsaved preview. `LEARNING_PERSISTENCE_ENABLED` is unset, so the saved-learning routes answer "not available" and `/start` shows only the unsaved plan. Turning it on needs migration 0700 first and the owner's approval for each.
- **Built and tested on the local stack (Phase 02B.2 Part B):** saved plans, recall-first daily sessions, mastery gating, the adaptive review ladder and the student workspace (below). See [`slavo-3.0/21`](./slavo-3.0/21-phase-02b2-part-b-implementation-report.md).
- The original Day 1 path (`/learn/ai-from-zero/day-1`) is still a session-only preview in React context.

A read-only catalog endpoint, `GET /api/learning/catalog`, returns the path, module, lesson, exercise and persistence status.

### Onboarding, placement, personal plan and daily sessions (Slavo.io 3.0, Phases 01B–01D)

- **`/start`** collects the learner's goals, session length (12, 24 or 45 minutes), study days and time zone, then runs a server-scored placement check for AI From Zero or AI for Marketing.
- **Generate my plan** (`POST /api/plans/preview`) builds a dated plan without AI, using a deterministic engine (`lib/learning/curriculum/`):
  - monthly milestones, weekly objectives and daily tasks;
  - projects and a capstone;
  - spaced reviews;
  - an explanation of why each skill is included.
- If the plan doesn't fit the learner's time, it offers options instead of cramming. The learner can change the schedule and regenerate.
- The placement reaches the plan route as a signed, 2-hour token, so browser-sent scores are never trusted.
- **Daily microlearning:** each study day is one session: 12 minutes (Daily Focus), 24 (Skill Builder) or 45 (Deep Learning). Each runs Learn → Practice → Recall → Reflect.
- **Today** (from the plan, `POST /api/sessions/preview`):
  - the day's session in the learner's time zone;
  - activities, reviews and upcoming milestones;
  - honest rest-day, future-start and outline states.
- **Session and lesson player:**
  - step-by-step stages with Back and Continue;
  - knowledge checks marked on the server (`POST /api/lessons/check`; answers never reach the browser);
  - exercises with criteria, flashcards and a written reflection;
  - optional time guidance, never a timer.

  A session completes when its activities are done.
- **Lessons** at `/lessons/<id>`: 18 preview lessons, covering all of AI From Zero's 3-month path (Day 1 is `/lessons/ai-zero-day-1`) and AI for Marketing month one. Later marketing months are labelled outlines. AI From Zero's lessons were audited in Phase 02C (version `2026-12-28.1`): each has measurable objectives, its own four explain prompts and role examples, and its questions are balanced so the right answer can't be picked out by length. All stay preview until the content owner approves them.
- **PDF roadmap** (`POST /api/plans/roadmap`): milestones, weekly objectives, every scheduled session, projects and versions, marked as an unsaved preview.
- For visitors everything is an unsaved preview. Details: [`slavo-3.0/14`](./slavo-3.0/14-phase-01c-implementation-report.md) and [`slavo-3.0/16`](./slavo-3.0/16-phase-01d-implementation-report.md).

### Saved learning, mastery and the student workspace (Phase 02B.2 Part B; behind `LEARNING_PERSISTENCE_ENABLED`, off on production)

- **Save this plan** on `/start` for a signed-in learner, with an optional learning goal (up to 200 characters).
- **Daily sessions composed on the server** (`lib/learning/progression/`) for AI From Zero:
  - **recall first** (from the second session): the last lesson, then safety skills, then overdue reviews, within a recall budget (3/5/8 minutes for 12/24/45-minute sessions);
  - **Practise again** after a failed mastery check: a corrective explanation, the summary, a worked example, a practical retry and unseen questions; when unseen questions run out, the skill needs a mentor review;
  - new lessons in roadmap order; a lesson whose prerequisite isn't demonstrated stays locked only when that prerequisite is reviewed content, and is "recommended after" otherwise (all lessons are preview, so nothing locks yet);
  - **Show what you understood** after a lesson's practice: 3 one-try questions and a four-part explanation;
  - reflection.
- **Mastery (*Demonstrated*)**: 2 of 3 first-try questions right (a question seen before never counts) plus the explanation, decided in the database. Placement can credit non-safety skills.
- **Reviews** on a 1 → 3 → 7 → 14 → 30-day ladder that moves with the learner's results, counted from the day they actually studied. Missed days are never issued late; today's session says how far behind the learner is.
- **Catch-up and resume** (B6): a part-done session resumes for up to 14 days; when behind, free roadmap days and days after the roadmap's end become catch-up sessions; an **adaptive schedule** projects the finish date within the daily budget and study days. My journey and the saved PDF show the adaptive schedule separately from the **initial roadmap**.
- **Mentor review** (B6): when a lesson's unseen questions run out, the learner asks for a mentor review; mentors (added by the owner) decide on `/app/mentor` with required feedback; one decision per request, kept as an audit trail.
- **History is permanent**: completion and mastery are never removed.
- **AI Learning Mentor overlay** (B7): an "Ask AI Mentor" button on the workspace pages (not `/app/mentor`) opens a chat beside the lesson: a side panel on desktop, a full-height drawer on tablets and phones. It shows the current lesson, its objectives and suggested questions, and keeps a bounded multi-turn conversation for the tab (not stored). The server resolves the lesson from the learner's own session and sends OpenAI only its teaching text, never checks, answers, recall questions, journal, evidence, goals or other learners' data. It gives hints rather than graded answers, can't change progress, and shares `/mentor`'s limits and settings. Works only with saved learning on.
- **Workspace** (signed in): `/app/today`, `/app/journey` (adaptive schedule, initial roadmap, skill states, lock reasons, mentor request, PDF), `/app/mentor` (mentors only), `/app/review`, `/app/progress` (Completed, Recall, Demonstrated, Refresh due, kept separate), `/app/journal` (the learner's explanations).
- Recall questions: 144 for AI From Zero, all in preview pending the owner's review. Answers never reach the browser.

---

## 4. Porch: daily learning community

**Files:** `pages/porch/*`, `components/PorchElements/*`

The Porch is a public feed where learners post what they learned each day. It is the core accountability feature, and the dashboard streaks are calculated from it.

**Privacy and ownership (Phase 02B.1):** public pages read only the post text, date, link and like count; authors' emails and like lists are never sent to browsers. Editing, deleting, liking and commenting go through the learner's own verified session, so the database enforces that learners change only their own posts and comments. Likes are one row per learner. Comment notifications are created by the database.

**Author names (Phase 02B.2, migrations 0500 and 0600):** posts and comments show the author's username; a learner without one shows as **Community learner** (since 0600 no part of an email is shown), with "(you)" on their own. A learner can show their full email on their posts and comments so others can contact them; it is off by default. Both are set in "How you appear on the Porch" on the dashboard. Public reads go through the views `porch_public`, `porch_comments_public` and `comments_public`, which publish only these display fields. These need the hardened database migrations, which ship together with this code. If the database can't serve the feed, the Porch never shows an empty page: a build stops, a refresh keeps the last good page, and loading more shows "More updates are unavailable right now."

### Feed (`/porch`)

- Server-rendered first page, then **infinite scroll** loading 100 updates per page from Supabase, newest first, ending with "Yay! You have seen it all".
- **My updates / All updates toggle** filters the feed to the signed-in user's own posts.
- Shows the user's **total learning days** (count of their Porch posts).
- **Post your progress** opens a modal form (with blurred backdrop) with:
  - the update text,
  - an optional learning-resource URL.
  The post is saved via `POST /api/createDailyUpdate` and added to the feed instantly. The button click is tracked in Google Analytics.
- Signed-out visitors who try to interact get a **login popup** (`PorchInteractivity`, `LoginModal`).

### Each update card (`PorchDailyUpdate`)

- Author, date and text. Long text (over 180 characters) is truncated with **Show more**.
- **Resource link** icon if a URL was attached.
- **Likes**: toggle a like (stored as an array of emails on the row). Shows the like count and a heart when you've liked it.
- **Edit**: authors can edit their own update inline.
- **Comments**: threaded rich-text comments (see [Comments](#8-comments-system)). Commenting on someone else's update **notifies the author**.

### Single update page (`/porch/[id]`)

A shareable permalink for one update: author avatar or initials, date, optional streak badge, full text, optional topic chips, and Open Graph meta tags so links preview well on social media. Shows "Update not found" for missing IDs.

### Homepage showcase (`PorchShowcase`)

Shows the latest N updates (default 6) on the homepage with skeleton loading states.

---

## 5. Learning dashboard

**File:** `pages/dashboard.tsx` (noindex, excluded from the sitemap)

A personal habit dashboard for signed-in users:

- **Learner Overview** card: the current learning-path step (AI From Zero Day 1), the next action (e.g. "Read today's lesson", "Practice choosing a safe action", "Write your reflection"), a 0–3 progress bar, and a link to continue.
- **Weekly Learning Goal**: `X / Y` days learned this week (Monday–Sunday) with status **Nice! 🚀**, **On Track** (at least half) or **Off Track**, plus an encouraging message.
- **Current Streak** in consecutive days, and **Longest Streak**. A streak resets if you skip more than one day.
- **Learning Calendar** (`components/PorchElements/Calendar`): a monthly calendar that highlights days you posted to the Porch, with month/year selectors and previous/next buttons.
- **Update Your Weekly Goal**: choose 1 to N days/week (N = days left in the current week) and save. Creates the `user_activity` row if it doesn't exist. Shows a "✅ Weekly goal updated!" toast.

All activity data comes from Porch post dates (`GET /api/getUserActivity`).

---

## 6. AI Mentor (Mica, AI Mentor, Mimi)

**Files:** `pages/mentor.tsx`, `components/MentorAI`, `components/OpenAI`, `pages/api/answerByAi.ts`

A 24/7 AI mentor, available from the user menu.

- **Signed out:** a landing section ("The AI Mentor is available 24/7!") listing three example topics and a **Log in to use the AI Mentor** button. (The animated typing effect was removed in 02B.2: its package renders React 16 elements and crashed the page under React 19.)
- **Signed in:** a chat-style question box with a persona selector. Answers are rendered as Markdown with a loading state and error messages.

### Personas

| Persona | Role | Focus | Answer format |
|---|---|---|---|
| **Mica** (default) | Senior Lead Software Engineer | JS/TS, React, Next.js, React Native, Node, NestJS, Python, Django, APIs, testing, architecture, performance, debugging | Diagnosis/plan, code examples, trade-offs, pitfalls, verification checklist |
| **AI Mentor** (internal id `ari`; repositioned in Phase 01C) | Professional AI learning and career mentor | What to learn next, study planning, prompting, verifying AI output, safe use of confidential data, AI in your role and career | Concrete next steps sized to the learner's time; points to Slavo.io tracks without inventing content or links; no medical, psychological, legal or financial advice |
| **Mimi** | Tech career coach | Role switching, senior/staff leveling, resumes, portfolios, interviews, salary negotiation | 30/60/90-day roadmap, resume/portfolio examples |

Runs on OpenAI `gpt-6-luna` (set by the server-only `OPENAI_MODEL`; only models whose parameters were checked are accepted, see `lib/ai/mentor.server.ts`) through the openai SDK 7. As a reasoning model it gets no temperature, `reasoning_effort: "low"` and `max_completion_tokens: 4000`; each attempt has a 25-second timeout, with at most one retry (connection errors, 408, 409, 429, 5xx only), and the whole call, retry waits included, stops at a 50-second overall deadline within the 60-second route limit. An answer cut off at the cap says so. Empty questions, an unsupported model setting and API failures return friendly messages; failures are logged as error class and HTTP status only, never the key, the question, the answer or the provider's message. Rate limited to 5 questions a minute and 30 an hour per client, using the shared rate-limit store (Redis when configured; see [14 §3.6](./slavo-3.0/14-phase-01c-implementation-report.md#36-shared-rate-limit-store-libsecurityratelimitstorets)). The budget is per learner and shared with the workspace overlay (`lib/ai/mentorLimits.server.ts`).

**In the workspace (B7):** the same mentor, with lesson context, as an overlay on `/app/*`; see §5 and [21 §1 B7](./slavo-3.0/21-phase-02b2-part-b-implementation-report.md#b7-ai-learning-mentor-overlay-28-dec). `/mentor` stays the full-page experience.

---

## 7. Free learning resources

**Files:** `pages/free-resources.tsx`, `components/LearningSources`, `components/FreeSourcesList`, `components/Forms/NewResourceForm`

A community-curated library of free learning links.

- Statically generated, revalidated every 60 s, sorted by most liked.
- **Category filter**: all, FrontEnd, JavaScript, TypeScript, NodeJS, NextJS, Git, DataBase, Learning, Science, News.
- **Share a resource** form: title/topic, URL (validated as http/https), category, and a short description (max 200 characters). Saved via `POST /api/createSource`.
- Each resource card shows its category, description and link, plus:
  - **Likes** (one per user, toggleable),
  - **Show more** for long descriptions,
  - **Comments** (see below).

---

## 8. Comments system

**Files:** `components/CommentsFetcher`, `components/CommentsPopup`

A reusable comments component used on both **Porch updates** and **Free resources**:

- Loads comments for an item and lists them oldest first (Porch).
- **Add a comment** with a **rich-text editor** (Quill), loaded client-side only.
- **Edit** your own comment in a modal editor.
- **Delete** your own comment.
- Backend routes: `getPorchComments` / `postPorchComments` for the Porch, and `getComments` / `postComments` for resources.

---

## 9. Notifications

**Files:** `components/NotificationsBell`, `pages/api/notifications/*`

- A **bell icon** in the desktop and mobile navigation with an **unread count badge**.
- Polls for new notifications every **15 seconds** (SWR), showing the latest 20.
- Dropdown panel lists notifications. Each item can be marked read (`PATCH /api/notifications/read`) and links to the Porch.
- Current trigger: **someone commented on your Porch update** (`type: "porch_comment"`). You aren't notified about your own comments.

---

## 10. Blog

**Files:** `pages/blog/*`, `pages/category/*`, `components/Posts/*`, `lib/posts-lib`, `posts/*.md`

A Markdown blog with **~146 articles** stored in `posts/`. Each file has front matter: `title`, `date`, `author`, `image`, `excerpt`, `isFeatured`, `category`.

### Content areas (by filename prefix)

| Prefix | Topic | Posts |
|---|---|---|
| `sf-` | Self-improvement & learning science: habits, microlearning, flow, spaced repetition, stoicism, focus, nutrition | 50 |
| `js-` | JavaScript fundamentals | 21 |
| `dn-` | Digital nomad & tech careers: freelancing, QA, PM, Scrum, prompt engineering, AI careers | 19 |
| `html-` | HTML & CSS | 15 |
| `r-` | React | 14 |
| `ts-` | TypeScript | 9 |
| `rn-` | React Native & OTT apps | 6 |
| `dev-` | Developer tools: Git, SSH, npm/yarn, VS Code, SSR vs CSR | 5 |
| `nodejs-` | Node.js | 4 |
| `web3-` | NFTs and Web3 | 2 |
| `py-` | Python | 1 |

### Features

- **Blog index** (`/blog`): all posts in a grid.
- **Category search**: dropdown that jumps to `/category/<slug>`.
- **Category pages**: posts filtered by category (slugified URLs, generated on demand).
- **Blog dropdown** in the desktop nav lists categories (loaded once via `/api/categories`).
- **Post page** (`/blog/[slug]`): header image, title, Markdown body with GitHub-flavored Markdown (tables, lists, etc.), **syntax-highlighted code blocks**, and links opening in new tabs. Open Graph type `article`.
- **Featured posts** appear on the homepage.
- All pages are statically generated with 60 s revalidation.

---

## 11. Videos

**Files:** `pages/videos.tsx`, `pages/video/[videoId].tsx`, `components/VideoElements`, `data/data-videos.json`, `context/VideoContext.tsx`

- A curated library of ~70 free YouTube tutorials in three horizontally scrolling channel rows: **Udacity**, **freeCodeCamp**, **WebDev Simplified**.
- Clicking a video opens `/video/[id]`: an embedded, sandboxed YouTube player (minimal branding, no related videos) and a grid of other videos from the same channel.

---

## 12. Programs, payments and subscriptions

**Files:** `pages/programs/*`, `pages/subscription.tsx`, `pages/success.tsx`, `pages/cancel.tsx`, `pages/api/checkout-sessions/create.ts`, `pages/api/webhook.ts`, `pages/api/cancel-subscription.ts`, `pages/api/cron/expire-subscriptions.ts`, `lib/stripe`, `lib/handleCheckout`, `lib/createStripeCustomer`

### Programs page (`/programs`)

Mentorship/consulting landing page: breadcrumb, info section, animated statistics, features, **pricing cards pulled live from Stripe** (active products with their default price, sorted by price), and a contact section. Revalidated every 6,000 s.

### Product page (`/programs/[id]`)

Product image, name, formatted price, "per month/year" or "One-time payment", and a feature list. **Purchase** button:

- asks signed-out users to log in,
- is disabled with "Already have access" if the user already has an active plan.

### Checkout

1. `POST /api/checkout-sessions/create` finds or creates a Stripe customer for the user, then creates a Checkout Session. It picks **subscription** mode for recurring prices and **payment** mode for one-time prices.
2. The user pays on Stripe and lands on `/success` (animated check icon and session ID) or `/cancel` (with a link back to Programs).

### Stripe webhook (`POST /api/webhook`)

Verified with the Stripe signature (400 on a bad or missing signature; 500 if `STRIPE_WEBHOOK_SECRET` isn't configured, so Stripe retries). The logic is in `lib/stripe/webhookSync.ts` (Phase 02B.2 Part A). Every subscription event **re-reads the subscription from Stripe** and writes its current state, so duplicate, late and out-of-order deliveries (and resent failures) are safe.

| Event | Effect on `profile` |
|---|---|
| `checkout.session.completed` | Only when paid: stores the customer; a subscription's current state (access, ID, `interval` = paid-until), or `"unlimited"` for a one-time purchase |
| `invoice.paid`, `invoice.payment_failed`, `customer.subscription.created/updated/deleted/paused/resumed` | Syncs the subscription: active or trialing → access on, paid until the period end; past due → access kept until `interval`, cancellation fields updated; cancelled, unpaid or expired → access off, **only if it is the profile's current subscription** |

### My Subscription (`/subscription`)

Status (**Active**, **Active (Cancels Soon)** or **Inactive**), **Valid Until** date (or "Unlimited access"), a warning banner with the end date when cancellation is scheduled, and **Cancel Subscription**, which cancels at period end via `POST /api/cancel-subscription`. Prompts signed-out users to log in.

### Expiry job (`GET /api/cron/expire-subscriptions`)

Finds subscribed users whose `interval` date has passed, marks them unsubscribed, and emails each one a "Your Subscription Has Expired" message with a **Renew now** link (via Resend). **Disabled:** it answers 503 and changes nothing unless `SUBSCRIPTION_EXPIRY_ENABLED=true`, and nothing schedules it (see [caveats](#23-known-gaps-and-caveats)).

---

## 13. Accounts and authentication

**Files:** `pages/login.tsx`, `pages/auth/*`, `app/auth/*`, `proxy.ts`, `components/Auth/*`, `context/UserInfoContext.tsx`, `lib/supabase/*`, `lib/auth/*`

Powered by Supabase Auth with `@supabase/ssr` (Phase 02B.1). The session lives in a first-party cookie (`sb-slavo-auth`), so the server can verify it; it is kept in sync with an auth-state listener and shared app-wide through `UserInfoContext`. Learners signed in before 02B.1 are moved to the cookie automatically on their next visit. Sign-in links use PKCE and finish on the server (`/auth/callback`, `/auth/confirm`); an expired or reused link returns to `/login` with a plain notice. The server refreshes the session on page loads. API routes accept the cookie (web) or a bearer token (future mobile app) through one guard, `requireLearner`, and refuse cross-site cookie writes.

- **Email + password sign in** (`LoginForm`).
- **Create account** (`CreateAccount`).
- **Sign in with GitHub** (OAuth), from the login form or `/auth/login`.
- **Sign out** from the user menu (`/auth/logout`); signs out this browser only.
- **Forgot password**: sends a reset email; the link (via `/auth/confirm` or `/auth/callback`) signs the learner in and leads to `/update-password` to set a new one, then `/password-reset-success`.
- **Login modal** (`LoginModal`) reused wherever a feature needs a signed-in user.
- `/login` redirects already signed-in users to the homepage.

---

## 14. Contact form

**Files:** `pages/contact.tsx`, `components/ContactForm`, `pages/api/contact.ts`

Fields: name, email, department, subject and message. The API accepts POST only, is rate limited (5 per 10 minutes), validates and bounds every field on the server (`lib/contact/parse.ts`), stores the message in the Supabase `contact_messages` table (tagged `website: "slavo.io"`) without reading it back, and never echoes input. On-screen success/error notifications.

---

## 15. About page

**File:** `pages/about.tsx`

Founder story: Slavo learned to code between two full-time jobs (pool service technician by day, valet at night), went on to a senior software engineering role, and won recognition at a Miami hackathon. Includes the mission ("A place to learn, practice, build, and grow"), and links to learning paths, the contact page, the full learning-story blog post and the Porch community.

---

## 16. Navigation, layout and footer

- **Desktop nav**: Programs, Learning Paths, Porch, Free Resources, Blog (category dropdown), About, Contact, notifications bell, **Subscribe Now** newsletter button, and a **user menu** (My Subscription, Mentor, Dashboard, Logout) or a login button.
- **Mobile nav**: slide-out menu with the same links, user menu, notifications and social links.
- **Footer**: Learning paths, Free resources, Porch community, About Slavo; social links to X/Twitter, Instagram and LinkedIn; credit link to prototypenext.com.
- **Loading UX**: a short first-load overlay (700 ms, client-only so SSR HTML stays crawlable) and a small route-change loader that appears only if navigation takes longer than 200 ms.

---

## 17. SEO, analytics and PWA

- **Per-page meta** via `HeadBasePage`: title, description, canonical URL, Open Graph, Twitter card, and `noindex` for private pages.
- **Global defaults** in `_app.tsx`: canonical URL stripped of query/hash, OG image (`/og-image.png`, 1200×630), `summary_large_image` Twitter card.
- **Structured data**: `WebSite` JSON-LD on the homepage.
- **Sitemap**: `next-sitemap` runs after every build; excludes `/dashboard`, `/login`, `/success`, `/cancel`. Custom `robots.txt`.
- **Google Analytics 4** (`@next/third-parties`) and custom GA events (`lib/ga`).
- **Vercel Speed Insights** for Core Web Vitals.
- **Progressive Web App** (`next-pwa`): service worker, installable app manifest ("slavo.io", standalone display, 192/512 px icons).

---

## 18. Small extras and unused code

**In use:**

| Item | Where | What it does |
|---|---|---|
| `components/Quotes.tsx` (`QuoteFetcher`) + `GET /api/get-quotes` | Porch header | Shows a random Stoic quote from `data/stoic-quotes.json` (56 quotes) |
| `components/Subscribe` + `POST /api/subscribe` | Desktop nav ("Subscribe Now" button) | Opens a newsletter modal ("Keep learning with Slavo") that adds the email to a Mailchimp audience |

**Exists but nothing renders or calls it:**

| Item | What it does |
|---|---|
| Components `FreeResourcesTeaser`, `ProgramsOverview`, `WhoItsFor`, `SeoTextBlock`, `Growth`, `TextEffect`, `SignIn`, `SignUp`, `PorchUserButton`, `NotificationTest`, `ReactQuillComponent` | Leftover or unreleased UI |
| `POST /api/check-user-email` | Checks whether an email has a Supabase account |
| `PATCH /api/updateSources` | Updates one column of a resource row |
| `GET /api/getSources` | Returns up to 1,000 resources ordered by likes |
| `GET /api/hello` | Next.js placeholder |

---

## 19. API reference

All routes live in `pages/api/`.

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/answerByAi` | AI mentor answer. Body: `questionInput`, `persona` (`mica` \| `ari` \| `mimi`) |
| GET | `/api/categories` | Blog categories |
| GET | `/api/learning/catalog` | Read-only learning catalog and persistence status (other methods return 405) |
| POST | `/api/createDailyUpdate` | Create a Porch update |
| PATCH | `/api/createDailyUpdate` | Set the `excellent` vote on a Porch update |
| GET | `/api/getPorchComments?sourceId=` | Porch comments |
| POST / PUT / DELETE | `/api/postPorchComments[?id=]` | Create (and notify owner) / edit / delete a Porch comment |
| GET | `/api/getComments?sourceId=` | Resource comments |
| POST / PUT / DELETE | `/api/postComments[?id=]` | Create / edit / delete a resource comment |
| POST | `/api/createSource` | Add a free resource |
| GET | `/api/getSources` | List resources (unused) |
| PATCH | `/api/updateSources` | Update a resource column (unused) |
| GET | `/api/notifications?email=` | Latest 20 notifications |
| PATCH | `/api/notifications/read` | Mark a notification read |
| GET | `/api/getUserActivity?email=` | Weekly goal, longest streak and Porch dates |
| PATCH | `/api/updateUserActivity` | Update weekly goal / longest streak |
| GET | `/api/products` | Active Stripe products with prices |
| POST | `/api/checkout-sessions/create` | Create a Stripe Checkout Session |
| POST | `/api/webhook` | Stripe webhook receiver |
| POST | `/api/cancel-subscription` | Cancel at period end |
| GET | `/api/cron/expire-subscriptions` | Expire lapsed subscriptions and email users |
| POST | `/api/contact` | Store a contact message |
| POST | `/api/subscribe` | Mailchimp newsletter signup |
| GET | `/api/get-quotes` | Random Stoic quote |
| POST | `/api/check-user-email` | Check if an email is registered (unused) |
| GET | `/api/hello` | Placeholder |

**Saved learning, API v1** (`app/api/v1/me/*`, App Router; signed-in learner by cookie or bearer token; `Slavo-Api-Version: v1`; behind `LEARNING_PERSISTENCE_ENABLED`; shapes in `lib/learning/api/contracts.ts`):

| Method | Route | Purpose |
|---|---|---|
| GET / PUT | `/api/v1/me/profile` | Profile and learning goal |
| GET / POST | `/api/v1/me/plan` | The saved plan; save one from a signed placement handoff |
| GET | `/api/v1/me/today?date=` | Today's composed session, progress and composition summary |
| POST | `/api/v1/me/sessions/{id}/checks` | Answer a practice knowledge check |
| POST | `/api/v1/me/sessions/{id}/recall` | Answer a recall question (one attempt) |
| PUT | `/api/v1/me/sessions/{id}/evidence/{blockId}` | Exercise, checklist, flashcard and project evidence |
| PUT | `/api/v1/me/sessions/{id}/explanation/{blockId}` | The four-part explanation |
| PUT | `/api/v1/me/sessions/{id}/reflection` | Reflection |
| POST | `/api/v1/me/sessions/{id}/complete` | Record the session; returns skills demonstrated and reviews scheduled |
| GET | `/api/v1/me/progress` | Completion, consistency, recall, mastery, reviews, days behind |
| GET | `/api/v1/me/reviews` | The review ladder |
| GET | `/api/v1/me/skills` | Each skill's state and lock reason |
| GET | `/api/v1/me/journal` | The learner's explanations |
| GET | `/api/v1/me/roadmap` | The saved plan's PDF (adaptive schedule, then initial roadmap) |
| GET | `/api/v1/me/schedule` | The adaptive schedule: next sessions, projected and planned end, days behind |
| POST | `/api/v1/me/skills/{skillId}/mentor-review` | Ask for a mentor review of a skill whose questions ran out |
| GET | `/api/v1/mentor/reviews` | Open mentor review requests (mentors only; others get 404) |
| POST | `/api/v1/mentor/reviews/{requestId}` | A mentor's decision and feedback |
| GET | `/api/v1/me/ai-mentor/context` | The AI Mentor overlay's lesson (title, objectives, status) and suggested questions, from the learner's own session (`sessionId`, `lessonId`, `stepId`) |
| POST | `/api/v1/me/ai-mentor/messages` | One AI Mentor answer for a bounded conversation, with optional lesson context. Stores and writes nothing |

---

## 20. Data model (Supabase tables)

| Table | Used for | Key columns (as referenced in code) |
|---|---|---|
| `profile` | Subscription state per user | `id`, `email`, `is_subscribed`, `stripe_customer`, `subscription_id`, `interval`, `cancel_at`, `cancel_at_period_end` |
| `porch` | Daily learning updates | `new_id`, `email`, `text`, `source`, `likes` (email array), `excellent`, `created_at` |
| `porch-comments` | Comments on Porch updates | `id`, `sourceId`, `userInfo`, `message`, `created_at` |
| `sources` | Free learning resources | `id`, `text`, `source`, `category`, `email`, `like`/`likes`, `created_at` |
| `comments` | Comments on resources | `id`, `sourceId`, `userInfo`, `message` |
| `notifications` | In-app notifications | `id`, `recipient_email`, `actor_email`, `type`, `source_id`, `message`, `is_read`, `created_at` |
| `user_activity` | Habit goals | `user_email`, `weekly_goal`, `longest_streak` |
| `contact_messages` | Contact form submissions | `name`, `email`, `department`, `subject`, `message`, `website` |

Learning records (migrations 0300, 0400 and 0700; owner-only RLS, written only through database functions): `learner_profiles`, `learning_plans`, `plan_revisions`, `scheduled_sessions`, `knowledge_check_results`, `exercise_evidence`, `reflections`, `review_schedules`, and from 0700 `recall_results`, `skill_mastery`, `journal_entries`, `mentor_review_requests`, `mentor_review_decisions` (plus `private.mentors`). Migration 0700 is on the local stack only. See [`slavo-3.0/06`](./slavo-3.0/06-data-model.md).

Static data: `data/data-videos.json` (video library), `data/stoic-quotes.json` (quotes), `posts/*.md` (blog).

---

## 21. External services and environment variables

| Service | Used for | Variables |
|---|---|---|
| Supabase | Database, auth | `NEXT_PUBLIC_SUPPABASE_URL`, `NEXT_PUBLIC_SUPPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (admin client) |
| Stripe | Products, checkout, subscriptions | `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` |
| OpenAI | AI mentor | `OPENAI_API_KEY`, `OPENAI_MODEL` (optional, default `gpt-6-luna`; both server-only) |
| Resend | Subscription-expired emails | `RESEND_API_KEY` |
| Mailchimp | Newsletter | `MAILCHIMP_API_KEY`, `MAILCHIMP_API_SERVER`, `MAILCHIMP_AUDIENCE_ID` |
| Google Analytics | Analytics | `NEXT_PUBLIC_GOOGLE_ANALYTICS` |
| App URLs | Stripe redirect URLs | `NEXT_PUBLIC_BASE_URL` |
| Saved learning | Turns on the `/api/v1/me/*` learning routes | `LEARNING_PERSISTENCE_ENABLED` (exactly `true`; unset on production until the owner approves) |

---

## 22. Testing and quality

| Command | What it runs |
|---|---|
| `yarn typecheck` | `tsc --noEmit` |
| `yarn lint` | ESLint (TypeScript, React, hooks, a11y, Prettier) |
| `yarn test` | Vitest unit tests |
| `yarn test:smoke` | Playwright smoke tests against a production build on port 3100 |
| `yarn test:integration` | Two-account auth, isolation, CSRF, saved learning and the student workspace (local Supabase stack) |
| `yarn test:db` | Database security suite against the local stack |

- **Unit tests** (`tests/unit`): 13 tests for the learning engine (no fake persistence, targeted feedback, passing ≠ mastery, re-check after answer changes, reflection limits, clean reset, no stale feedback) and newsletter email validation.
- **Smoke tests** (`tests/smoke`): key routes stay reachable; the learning catalog is read-only; Day 1 feedback, completion and reset-on-reload work; the Day 1 layout is usable on mobile and desktop.

---

## 23. Known gaps and caveats

Things noticed while documenting. Worth reviewing, but none of them were changed.

- **Learning progress isn't saved on production yet.** Saved learning is built (Phase 02B.2 Part B) but off until the owner approves migration 0700 and persistence.
- **The expiry cron isn't scheduled in this repo.** There is no `vercel.json`, so `/api/cron/expire-subscriptions` only runs if something external calls it. It requires `Authorization: Bearer $CRON_SECRET` (at least 16 characters) and refuses to run without it. It stays off until Stripe renewals are verified in test mode.
- **Several API routes trust client input without auth checks**, e.g. `cancel-subscription` (any `userId`), `notifications?email=` (anyone's notifications), `getUserActivity?email=`, comment PUT/DELETE by `id`, and `updateSources` (writes any column name).
- **`check-user-email` lists users with the public anon key**, which normally lacks admin rights, so it would likely fail if called.
- **The `subscribe` error message references a third party's email address** (`ogbonnakell@gmail`), likely copied from a template.
- **Renewals verified in Stripe test mode, not yet live.** The webhook handles `invoice.paid` and moves `interval` to the new period end; a test-clock renewal passed on 23 Dec (`tests/integration/stripe-test-mode.spec.ts`). Existing subscribers' dates on production haven't been reconciled yet, so the expiry job stays off (see [`slavo-3.0/17`](./slavo-3.0/17-phase-02a-database-readiness-report.md)).
- **`/category/[...category]` passes the post list as the page description** (`description={props.posts}`).
- **`/api/getSources` always throws** after responding, because of a missing `else` before the error block.
- **The video player embed uses `origin=http://example.com`.**
