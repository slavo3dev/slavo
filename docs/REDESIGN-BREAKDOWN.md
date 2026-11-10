# Slavo.io — Full App Breakdown for the Redesign

This document breaks down everything in slavo.io today and recommends, for each part, whether to **keep, rework, merge or remove** it. It also gives a concrete plan for colors, typography and components.

It builds on:

- [`FEATURES.md`](./FEATURES.md): what every feature does (the reference).
- [`slavo-3.0/10-design-system.md`](./slavo-3.0/10-design-system.md): the approved Premium Monochrome design system (supersedes `slavo-2.0/04-design-system.md`).
- [`slavo-2.0/01-current-state-audit.md`](./slavo-2.0/01-current-state-audit.md): the architecture and security audit.

Every number below was measured in the code on `develop` (December 2026).

> **Updated by Slavo.io 3.0.** The 3.0 scope ([`slavo-3.0/`](./slavo-3.0/)) and its final brand amendment override parts of this document:
> - **Color and typography:** the navy/blue palette, amber accent and Space Grotesk are withdrawn. The approved identity is **Premium Monochrome** (Geist, DM Serif Display, Geist Mono), now implemented ([`slavo-3.0/10`](./slavo-3.0/10-design-system.md)). §7–§8 are rewritten to match.
> - **Navigation and routes:** "Learn" becomes **Academies**, and the signed-in experience moves to a single `/app` workspace that replaces `/dashboard` ([`slavo-3.0/07` §3–4](./slavo-3.0/07-design-and-learning-workspace.md#3-public-website)).
>
> Sections 1–6 describe the app **before** the Premium Monochrome pass and are kept as the audit record. Everything else (cleanup, primitives, per-page fixes) still applies.

---

## Contents

1. [The short version](#1-the-short-version)
2. [What the app is today](#2-what-the-app-is-today)
3. [Page-by-page inventory](#3-page-by-page-inventory)
4. [Feature verdicts: keep, rework, merge, remove](#4-feature-verdicts-keep-rework-merge-remove)
5. [Proposed information architecture](#5-proposed-information-architecture)
6. [Visual design audit](#6-visual-design-audit)
7. [Color system: what to change](#7-color-system-what-to-change)
8. [Typography](#8-typography)
9. [Components, icons and motion](#9-components-icons-and-motion)
10. [Page-by-page redesign notes](#10-page-by-page-redesign-notes)
11. [Code cleanup that goes with the redesign](#11-code-cleanup-that-goes-with-the-redesign)
12. [Suggested order of work](#12-suggested-order-of-work)

---

## 1. The short version

**The product has a clear core but too many side features around it.** The core is the loop *Learn (lessons) → Practice → Share on the Porch → Track your streak on the Dashboard*. Most other features (videos, the resource board, the quote widget, the standalone AI mentor page, the Programs sales page) grew up separately. They look different from each other and pull the user in different directions.

**The visual style is half migrated.** A new navy/blue brand (DM Serif Display + Space Grotesk) exists on the homepage, About, Learn and Day 1. Everything else still uses the old look: Tailwind default blues and grays, fonts that are never loaded, a text shadow on all body text, and leftover CSS from an earlier app.

**Top recommendations:**

1. **Remove** the Videos section, the dead components and APIs, and about 10 unused or duplicate packages.
2. **Merge** Free Resources (and any videos you want to keep) into one **Library**. Fold the AI Mentor into Learn and the Dashboard. Combine Programs and Subscription into **Mentorship** and **Account → Billing**.
3. **Cut the main nav from 9+ items to 5:** Learn, Porch, Library, Blog, Mentorship.
4. **Replace ~66 hard-coded hex colors and 4 Tailwind gray/blue families with one token set** defined in `tailwind.config.js`. Then ban raw `blue-500`/`gray-*` classes. *(Done with Premium Monochrome.)*
5. **Fix contrast.** The most-used color, Tailwind `text-blue-500`, measures **3.68:1** on white, which fails WCAG AA for body text.
6. **Load two fonts, not eight**, via `next/font`, and remove the global `text-shadow`.

---

## 2. What the app is today

### 2.1 Size

| What | Count |
|---|---|
| Page routes | 26 (19 public, 7 account/checkout) |
| API routes | 26 |
| React components | 86 files in `components/` |
| Components never rendered | 11 |
| Blog posts | 146 Markdown files in 11 categories |
| Curated videos | ~70 YouTube links |
| Distinct hex colors in code | 66 |
| Font families referenced | 11 (only 3 actually loaded) |
| Icon libraries | 3 (lucide, react-icons, heroicons) |
| npm dependencies | 42, of which ~10 are unused or duplicates |
| `public/images` | 13 MB |

### 2.2 The product, grouped by job

| Job for the user | Features that do it today |
|---|---|
| **Learn** | Learning paths (`/learn`), AI From Zero Day 1, Blog, Videos, Free Resources |
| **Practice** | Day 1 exercise and reflection |
| **Share and be accountable** | Porch feed, likes, comments, notifications, Stoic quote |
| **Track progress** | Dashboard (weekly goal, streaks, calendar, learner overview) |
| **Get help** | AI Mentor (3 personas), Contact form |
| **Pay** | Programs, product pages, Stripe checkout, Subscription page |
| **Account** | Login, sign-up, GitHub login, password reset, newsletter |
| **Brand** | Homepage, About |

The **Learn** job is spread over five features with five different looks. That spread, more than any single page, is why the site feels unfocused.

---

## 3. Page-by-page inventory

**Brand status:** ✅ uses the new navy brand · ◐ mixed · ✖ old look.
**Verdict:** see [section 4](#4-feature-verdicts-keep-rework-merge-remove).

| Route | What it is | Brand status | Verdict |
|---|---|---|---|
| `/` | Homepage: hero, learning system, Porch showcase, featured posts, founder, CTA | ✅ (featured post cards ✖) | **Keep, polish** |
| `/learn` | Learning paths catalog | ✅ | **Keep, expand** |
| `/learn/ai-from-zero/day-1` | Lesson, exercise, reflection | ✅ | **Keep** (becomes the lesson template) |
| `/porch` | Daily updates feed, post form, quote, filter | ✖ | **Keep, full redesign** |
| `/porch/[id]` | Single update permalink | ✖ | **Keep, redesign** |
| `/dashboard` | Learner overview + weekly goal, streaks, calendar | ◐ (overview ✅, rest ✖) | **Keep, full redesign** |
| `/mentor` | AI mentor with 3 personas | ✖ | **Merge** into Learn/Dashboard |
| `/free-resources` | Community link board with categories, likes, comments | ✖ (cyan legacy CSS) | **Merge** into Library |
| `/videos`, `/video/[id]` | YouTube embeds from 3 channels | ✖ | **Remove** (or fold a few into Library) |
| `/blog`, `/blog/[slug]` | 146 Markdown posts | ✖ | **Keep, redesign** |
| `/category/[...]` | Posts by category | ✖ | **Keep**, rebuild as blog filters |
| `/programs` | Mentorship sales page with Stripe pricing | ✖ | **Rework** as `/mentorship` |
| `/programs/[id]` | Product detail + purchase | ✖ | **Merge** into `/mentorship` |
| `/subscription` | Status, valid-until, cancel | ✖ | **Move** to Account → Billing |
| `/success`, `/cancel` | Checkout result | ✖ | **Keep, restyle** |
| `/login` (+ sign-up, reset) | Auth forms | ✖ (most legacy colors in the app) | **Keep, redesign** |
| `/update-password`, `/password-reset-success` | Password recovery | ✖ | **Keep, restyle** |
| `/auth/login`, `/auth/logout` | GitHub OAuth / sign-out helpers | n/a (prints raw text) | **Keep**, show a spinner instead of raw text |
| `/about` | Founder story and mission | ✅ | **Keep** |
| `/contact` | Contact form | ✖ (Oswald, wow.js classes) | **Keep, restyle** |

**Summary:** 4 pages are fully on the new brand, 2 are mixed, and about 20 still use the old look.

---

## 4. Feature verdicts: keep, rework, merge, remove

### 4.1 Remove

| Feature | Why remove it | What to do instead |
|---|---|---|
| **Videos** (`/videos`, `/video/[id]`, `data-videos.json`, `VideoContext`) | Third-party YouTube content in three hard-coded channel rows, edited by hand. It isn't connected to learning paths or progress, and it's the weakest-looking section. The embed even uses `origin=http://example.com`. | Link the best videos from lesson pages or the Library as ordinary resources. Add a 301 redirect from `/videos` to `/library`. |
| **Unused components (11)**: `FreeResourcesTeaser`, `ProgramsOverview`, `WhoItsFor`, `SeoTextBlock`, `Growth`, `TextEffect`, `SignIn`, `SignUp`, `PorchUserButton`, `NotificationTest`, `ReactQuillComponent` | Never rendered. They add confusion when restyling. | Delete. Restore `ProgramsOverview` or `WhoItsFor` later from git history if the new Mentorship page needs them. |
| **Dead APIs**: `/api/hello`, `/api/check-user-email`, `/api/getSources`, `/api/updateSources` | Not called. `updateSources` lets any caller write any column, and `check-user-email` can't work with the public key. | Delete. |
| **"Excellent" vote** (`PATCH /api/createDailyUpdate`, `porch.excellent`) | The UI uses `likes`. This is an older second voting system. | Delete the PATCH branch, and drop the column once confirmed unused in Supabase. |
| **First-load preloader overlay** (700 ms on every first visit) | Adds a fixed delay with nothing to wait for. The page is already server-rendered. | Delete. Keep only the small route-change loader. |
| **wow.js / animate.css scroll animations** | The `wow` classes appear in 11 files, but the wow library is never imported, so they do nothing. animate.css is imported globally for a few fades. | Remove both. Use a few CSS transitions that respect `prefers-reduced-motion`. |

### 4.2 Merge

| Merge | Into | Why |
|---|---|---|
| Free Resources + kept videos | **Library** (`/library`) | One place for "things to learn from", with type filters (article, video, course, tool) and topic filters. |
| AI Mentor page | **Learn** (an "Ask a mentor" panel in lessons) + **Dashboard** (a quick-ask card) | The mentor is most useful *in context*: stuck on a lesson, or planning your week. A separate page behind the user menu gets little traffic. Keep the three personas, but label them by job ("Code help", "Habits", "Career") instead of by name. |
| Programs + product pages | **Mentorship** (`/mentorship`) | One page that explains the offer and shows plans side by side, with checkout from the plan card. The product-detail page adds a click without adding information. |
| Subscription page | **Account → Billing** | Billing belongs with the account, not in the main experience. |
| Blog categories pages | **Blog filters** (`/blog?topic=react`, or keep `/category/*` URLs for SEO) | Same content, one layout. |

### 4.3 Rework (keep the feature, rebuild the experience)

| Feature | What's wrong today | Rework direction |
|---|---|---|
| **Porch** | Old styling. 100 posts load per page. Authors show as a generic label because there's no display name, and the full rows (including emails) are sent to the browser. Likes are stored as email lists. The quote widget competes with the feed. | Card-based feed with display names and avatars, a pinned "Post today's update" composer, streak badge on each post, likes and comments in one action row, 20 posts per page. Move the Stoic quote into the composer as a prompt, or drop it. |
| **Dashboard** | The new Learner Overview sits on top of old-style cards. The goal editor is a separate box at the bottom. The calendar is a custom month grid. | One-screen layout: **Today** (next lesson + "post your update"), **This week** (goal ring with inline edit), **Streak** (current/longest), **History** (contribution-style heatmap). |
| **Blog** | 146 posts with uneven categories (51 "Self Help", 1 "Python"). Category names like "Java Script", "Type Script", "Web_3.0". Old card design. About 2.8 MB of page data on `/blog`. | Group into 5 topics: **Learning & Habits**, **Web Fundamentals** (HTML/CSS/JS/TS), **React & React Native**, **Tools & Backend** (Node, Git, Python, dev tools), **Careers & Remote Work**. Fix category names. Paginate. Load only title, excerpt and image for listings. New reading layout with a table of contents and reading time. |
| **Auth** | Login and sign-up are the most off-brand screens (60+ legacy color classes). There's a full page and a modal with different designs. | One auth card component used by both the page and the modal. GitHub button first, then email. |
| **Navigation** | 7 links + Blog dropdown + bell + "Subscribe Now" + user menu or Login. Blog is missing from the desktop main list and lives only in a dropdown. | 5 links, bell and avatar. Move the newsletter to the footer and blog posts. See [section 5](#5-proposed-information-architecture). |
| **Notifications** | Works, but only for Porch comments, and polls every 15 s. | Keep. Add "liked your update" and "streak at risk" later. Restyle as a popover. |
| **Contact** | Old styling, department dropdown. | Simple form on the brand. Optionally merge into the Mentorship page as "Book a call / ask a question". |

### 4.4 Keep as is (restyle only)

Learning paths, Day 1 lesson, About, homepage structure, success/cancel pages, password recovery, SEO setup, PWA, analytics.

---

## 5. Proposed information architecture

### 5.1 Navigation

```
Desktop:   [Slavo.io]   Learn   Porch   Library   Blog   Mentorship        🔔  (avatar ▾)
                                                                          or  [Log in] [Start learning]

Avatar menu:  Dashboard · Account & billing · Log out
Footer:       About · Contact · Newsletter signup · Social links · Privacy
```

**Why five:** each link is one job from [section 2.2](#22-the-product-grouped-by-job). The logged-in home is the Dashboard. The public home is the marketing page.

### 5.2 Sitemap after the redesign

| New route | Replaces | Redirect old URLs |
|---|---|---|
| `/` | `/` | — |
| `/learn`, `/learn/[path]/[day]` | `/learn/...`, `/mentor` | `/mentor` → `/learn` |
| `/porch`, `/porch/[id]` | same | — |
| `/library` | `/free-resources`, `/videos`, `/video/[id]` | 301 to `/library` |
| `/blog`, `/blog/[slug]` | same + `/category/*` | `/category/x` → `/blog?topic=x` (or keep) |
| `/mentorship` | `/programs`, `/programs/[id]` | 301 to `/mentorship` |
| `/dashboard` | same | — |
| `/account`, `/account/billing` | `/subscription`, `/update-password` | 301 |
| `/login` | same | — |
| `/about`, `/contact` | same | — |

Add the redirects in `next.config.js` (`redirects()`) so search rankings and shared links carry over.

---

## 6. Visual design audit

### 6.1 Colors are not under control

- **66 distinct hex values** are hard-coded across components and CSS.
- **Tailwind default palettes are mixed freely**: `blue` (278 uses), `gray` (273), `slate` (70), `red` (26), `orange`, `green`, `yellow`, `sky`, `indigo`. Gray and slate are two different neutral scales used side by side.
- **`blueGray` classes (27 uses in 13 files) don't exist in Tailwind 3**, so they silently produce no color at all. Those elements fall back to the inherited color.
- **`globals.css` defines unused purple `--color-primary-*` variables** and a body color of `hsl(210, 90%, 40%)` (bright blue) for all text.
- **Leftover palettes:** `#11cdef` cyan, `#03be9f`/`#02afa1` teal, `#0070f3` (Next.js starter blue), `#4682b4` steelblue, mint greens `#cbffdc`, `#dafff7`.
- The new brand tokens from `04-design-system.md` (`#102A43`, `#1D4F91`, …) appear in only **11 files**.

**Files with the most legacy color classes** (fix these first): `Auth/Login/LoginForm`, `Auth/CreateAccount`, `PorchShowcase`, `NotificationsBell`, `Forms/NewResourceForm`, `CommentsFetcher`, `Posts/Post/PostContent`, `Auth/UpdateYourPassword`, `pages/porch/[id]`, `PorchDailyUpdate`, `OpenAI`, `Auth/ResetPassword`.

### 6.2 Contrast problems (WCAG AA needs 4.5:1 for normal text)

| Color | On | Ratio | Result | Where it's used |
|---|---|---|---|---|
| Tailwind `blue-500` `#3B82F6` | white | 3.68 | ✖ fails | Most links, headings and buttons in legacy pages |
| `blue-500` | `blue-50` | 3.38 | ✖ fails | Nav hover states |
| `gray-400` `#9CA3AF` | white | 2.54 | ✖ fails | Helper text, timestamps |
| `slate-400` `#94A3B8` | white | 2.56 | ✖ fails | Placeholders, meta text |
| Cyan `#11CDEF` | off-white | 1.83 | ✖ fails | Old resources container |
| Success `#12BD4B` | white | 2.50 | ✖ fails | `--color-success-500` |
| Brand navy `#102A43` | white | 14.64 | ✅ | New pages |
| Brand deep blue `#1D4F91` | white | 8.14 | ✅ | New pages |
| Brand blue `#3B78B8` | white | 4.60 | ✅ (barely) | New pages |
| Muted `#526A83` | white | 5.60 | ✅ | New pages |

The new brand passes. The old Tailwind defaults it replaces mostly fail. Finishing the migration is itself the accessibility fix.

### 6.3 Typography is fragmented

- `_document.tsx` loads **Lobster**, **DM Serif Display** and **Space Grotesk** from Google Fonts.
- `globals.css` sets the body to `"Quicksand", 'Montserrat', 'Helvetica' !important` and headings to **Oswald**. None of these are loaded, so most pages render in system Helvetica/Arial.
- Other files reference **Sono**, **Coiny**, **Lato**, **Work Sans**, **Montserrat** and a non-existent `font-family-jakarta` class.
- **Lobster is loaded but never used**, a wasted network request.
- `body { text-shadow: 0 3px 5px rgba(0,0,0,.1) }` blurs every piece of text on the site.
- `globals.css` resets `h1`–`h5` to browser defaults, so heading sizes differ page to page.

### 6.4 Leftover CSS

`globals.css` is 404 lines. Over half is from an earlier "Today I Learned"-style app: `.fact`, `.vote-buttons`, `.badsource`, `.fact-form`, `.btn-category`, `.wallpaper` (a Miami background photo), `.freeSourceContainer`, `#root`, global `section {}` and `h1 {}` rules. Global `.hidden { display: none !important }` has already broken responsive Tailwind utilities once (noted in the audit).

### 6.5 Other inconsistencies

- **Three icon sets** (lucide 10 files, react-icons 10, heroicons 2), so stroke widths and sizes don't match.
- **No dark mode** (one stray `dark:` class).
- **Radii, shadows and spacing are ad hoc**: `rounded`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-2xl` and `rounded-full` buttons all appear.
- **Buttons have no shared component**, so every page styles its own.

---

## 7. Color system (superseded: Premium Monochrome)

The navy/blue token set, amber accent and navy-tinted neutrals proposed here originally are **withdrawn**. The approved identity is **Premium Monochrome**, specified in [`slavo-3.0/10-design-system.md`](./slavo-3.0/10-design-system.md) and **implemented** on `develop` (2026-12-16):

| Token | Hex | Token | Hex |
|---|---|---|---|
| `primary` | `#111111` | `subtle` | `#F5F5F5` |
| `charcoal` | `#262626` | `page` | `#FAFAFA` |
| `secondary` | `#404040` | `card` | `#FFFFFF` |
| `muted` | `#737373` | `functional` | `#2563EB` (focus, links where needed, meaningful states) |
| `border` | `#E5E5E5` | `danger` / `success` | `#B91C1C` / `#15803D` (errors and confirmations only) |

What happened to the problems in §6:

- All Tailwind default palettes (`blue`, `gray`, `slate`, `blueGray`, `red`, `green`, `orange`, …) and the ~66 hard-coded hex values were migrated to the tokens across 77 files.
- The `text-blue-500` contrast failure is gone: every text token is ≥ 4.5:1 on card and page.
- Purple/blue variables in `globals.css`, the body text-shadow and the leftover palettes were removed.
- No decorative colors, no per-academy colors, no gradients, no glassmorphism.
- Enforced by `tests/unit/design-system.test.ts` (see [`slavo-3.0/08` §6.1](./slavo-3.0/08-qa-plan.md#61-design-system-regression-premium-monochrome)).

Dark mode stays out of scope.

---

## 8. Typography (superseded: Geist + DM Serif Display + Geist Mono)

| Role | Font |
|---|---|
| Interface and marketing (default) | **Geist** |
| Selected editorial headlines and personal stories | **DM Serif Display** |
| Code | **Geist Mono** |

All three load through `next/font/google` in `_app.tsx`. The Google Fonts `<link>` tags, Space Grotesk, Lobster, Quicksand, Oswald, Montserrat, Sono, Coiny and Lato are removed, along with the global text-shadow. Details: [`slavo-3.0/10` §4](./slavo-3.0/10-design-system.md#4-typography).

---

## 9. Components, icons and motion

### 9.1 Build a small primitives set

Make these once in `components/ui/` and use them on every page. This is what keeps the redesign consistent after it ships.

| Primitive | Variants |
|---|---|
| `Button` | primary, secondary (outline), ghost, danger · sm/md/lg · loading state |
| `Card` | default, interactive (hover), muted |
| `Input`, `Textarea`, `Select`, `Checkbox`, `Radio` | with label, help text, error text |
| `Badge` | neutral, brand, accent (streak), success, danger |
| `Avatar` | image or initials |
| `Modal` / `Dialog` | one implementation (today `Modal`, `CommentsPopup` and the Porch form overlay each do it differently) |
| `Popover` | for notifications and the user menu |
| `EmptyState` | icon + text + action |
| `Skeleton` | for loading lists |
| `PageHeader` | eyebrow + title + description + actions |
| `Section` | consistent vertical spacing and max width |

### 9.2 Icons

Use **lucide-react** only (already the most used, consistent 1.5–2px stroke). Replace react-icons and heroicons, then uninstall both.

### 9.3 Motion

- Remove animate.css, the dead `wow` classes, `react-typing-effect`, `react-countup` and `react-visibility-sensor`.
- Allowed motion: 150–200 ms color, opacity and shadow transitions; loading spinners and skeletons. No decorative entrance or celebration animation (Premium Monochrome: no unnecessary animations).
- Done: animate.css, the `wow` classes, the first-load preloader overlay and the decorative bounce, pulse and ping animations are removed.
- Wrap all of it in `@media (prefers-reduced-motion: no-preference)`.

### 9.4 Layout rules

- Max content width 1200px (marketing) and 720px (reading: blog, lessons).
- An 8px spacing scale; section padding 64–96px desktop, 48px mobile.
- Radius: 6px inputs and buttons, 10px cards, 16px large panels. Avoid fully rounded buttons except avatars and pills.
- One shadow (`0 1px 2px rgba(16,42,67,.06), 0 4px 12px rgba(16,42,67,.06)`), or none with borders.

---

## 10. Page-by-page redesign notes

### Homepage (`/`)

- **Keep:** the hero ("Never Stop Learning."), the learning system, the Porch showcase and the founder intro.
- **Change:** too many sections (10). Merge *Deliberate Practice*, *Daily Session* and *Build and Share* into one "How a day on Slavo works" strip with 3 steps. Restyle Featured Posts to the new card. Show the Porch showcase as real cards with display names and streaks.
- **CTA:** one primary action everywhere, "Start AI From Zero (free)". The secondary action is "See the Porch".

### Learn (`/learn`, lesson pages)

- Path cards show status (available, preview, planned), duration and progress.
- The lesson page layout becomes the template for all future days: progress bar for the day's steps at the top, reading column, exercise card, reflection card, "Ask a mentor" side panel (from the merged AI Mentor).
- Use the accent color for "Lesson complete".

### Porch (`/porch`)

- Top: composer card ("What did you learn today?") with an optional link, and today's quote as placeholder text.
- Feed: cards with avatar, display name, time, streak badge, text, link preview, and an action row (like · comment · share).
- Tabs: **Everyone** · **Following** (later) · **Mine**.
- Side column on desktop: your streak, this week's goal, top learners this week.
- 20 posts per page; show a skeleton while loading.
- **Privacy:** never render emails. This needs a display-name field on `profile` (see the audit).

### Dashboard (`/dashboard`)

- Row 1, **Today**: next lesson card + "Post today's update" button.
- Row 2: **This week** (goal ring, editable inline) · **Streak** (current, longest, accent flame).
- Row 3: **History** (12-month heatmap instead of the month grid) · **Quick ask** (mentor).
- Empty state for new users: "Start Day 1" and "Post your first update".

### Library (`/library`)

- One searchable list with filters: **type** (article, video, course, tool) and **topic** (the 5 blog topics).
- Cards: title, source domain, type badge, like count, comment count.
- "Suggest a resource" opens the new `Dialog` with the `Input` primitives.

### Blog (`/blog`, `/blog/[slug]`)

- Index: featured post on top, topic chips, a paginated grid (12 per page), search.
- Post: 720px reading column, serif title, author and date, reading time, table of contents for long posts, code blocks with a brand-tuned syntax theme, related posts at the end, newsletter signup at the end (moved from the nav).
- Fix category names and consolidate them into 5 topics.

### Mentorship (`/mentorship`)

- Hero: what mentorship with Slavo includes, and who it's for (reuse copy from the unused `WhoItsFor`).
- Plans: 2–3 cards side by side from Stripe, with the recommended plan highlighted and the checkout button on the card.
- FAQ, plus a short contact form or "book a call" link.
- Remove the animated statistics counters unless the numbers are real and current.

### Account (`/account`, `/account/billing`)

- Profile: display name, avatar, email, password change (moved from `/update-password`).
- Billing: plan, status badge, renewal or end date, cancel (danger button with confirmation dialog).

### Auth (`/login`, modal)

- One `AuthCard` component: logo, "Continue with GitHub", divider, email and password, switch between sign in, sign up and reset. The same component is used in the page and the modal.

### About, Contact, Success/Cancel

- About is already on brand. Contact and Success/Cancel need only the primitives and tokens.

---

## 11. Code cleanup that goes with the redesign

### 11.1 Dependencies to remove

| Package | Reason |
|---|---|
| `wow.js`, `wowjs`, `react-wow` | Never imported |
| `animate.css` | Replaced by CSS transitions |
| `react-quill` | Duplicate; the code uses `react-quill-new` |
| `graphql`, `graphql-request` | Never imported |
| `uuid` | Never imported |
| `next-seo` | Never imported (SEO uses `HeadBasePage`) |
| `npm` | Should never be a dependency |
| `caniuse-lite` | Transitive dependency; run `npx update-browserslist-db` instead |
| `react-typing-effect`, `react-countup`, `react-visibility-sensor` | Only used by removed animations |
| `react-icons`, `@heroicons/react` | After switching to lucide |
| `axios` | Five call sites; `fetch` covers them |

That's about 15 packages, which means a smaller install and less to audit.

### 11.2 CSS to delete

- All legacy rules in `styles/globals.css` (`.fact*`, `.vote-buttons`, `.badsource`, `.btn*`, `.wallpaper`, `.freeSourceContainer`, `#root`, global `section`/`h1`, the unused color variables, `body` text-shadow and font override, `.hidden !important`). Keep `@tailwind` directives and a minimal base layer.
- `styles/Home.module.css` (Next.js starter leftovers).
- `components/LearningSources/LearningSources.module.css`, `ContactForm/contact.module.css`, `Layout/Logo/logo.module.css`, `MainNavigation/navigation.module.css` once their components use the primitives.

### 11.3 Performance

- `/blog` and `/category/*` send about 2.8 MB of page data because every post's content is included. Send only listing fields, and paginate.
- `public/images` is 13 MB. Convert post images to WebP/AVIF and use `next/image` everywhere.
- Drop the 700 ms preloader overlay and the unused Lobster font.
- `swcMinify` in `next.config.js` is deprecated in Next 16; remove it. Check that `next-pwa` still works with Next 16, or switch to a maintained alternative.

### 11.4 Security fixes to do alongside

These are listed in [`FEATURES.md` §23](./FEATURES.md#23-known-gaps-and-caveats). The redesign touches the same code, so fix them in the same pass:

- Verify the session on the server for cancel-subscription, notifications, user activity, comment edit/delete and Porch create/edit.
- Stop sending emails to the browser in Porch data; add display names.
- Protect the cron route with a secret, and schedule it.
- Extend `interval` on Stripe renewals (`invoice.paid`).

---

## 12. Suggested order of work

| Phase | Work | Why this order |
|---|---|---|
| **1. Foundation** | ✅ Premium Monochrome tokens, `next/font`, clean `globals.css` (done). Open: `components/ui` primitives, lucide only. | Every later page depends on these. |
| **2. Remove** | Delete Videos, the dead components and APIs, the preloader and the unused packages. Add redirects. | Less to redesign; quick wins. |
| **3. Shell** | New nav (5 items), footer with newsletter, auth card, account and billing. | Seen on every page. |
| **4. Core loop** | Dashboard, Porch (with display names and auth fixes), Learn and lesson template with mentor panel. | The product's main value. |
| **5. Content** | Library (merged resources), Blog (5 topics, pagination, new reading layout). | High traffic, lower complexity. |
| **6. Commerce** | `/mentorship` replacing Programs; restyle success/cancel. | Depends on primitives and account. |
| **7. Enforce** | ✅ Raw-color, font, gradient and contrast checks in `tests/unit/design-system.test.ts`. Open: Playwright screenshot checks. | Keeps the redesign from drifting back. |

### Decisions you need to make

1. **Videos:** remove completely, or keep a hand-picked few inside the Library?
2. ~~**Warm accent**~~: resolved. Premium Monochrome, no decorative accent.
3. **AI Mentor:** merge into Learn/Dashboard (recommended), or keep a standalone page?
4. **Blog:** consolidate into 5 topics and keep `/category/*` URLs as redirects?
5. **Porch identity:** add a display-name field to `profile`? This is required before emails can stop being shown.
