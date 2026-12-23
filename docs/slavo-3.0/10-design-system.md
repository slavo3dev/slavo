# 10 — Design System: Premium Monochrome

Status: **approved and implemented** (2026-12-16). **Revised 2026-12-17** by the owner: the base stayed too stark, so the identity is now **Premium Monochrome + one electric blue accent**, with slightly warmer neutrals (§3.1), and a 4-link navigation (§6.1). **Revised again 2026-12-17:** black is replaced by **midnight blue** (`#0F1E3D`) for warmth and trust; the greys take a slight blue cast, and the page background becomes a soft cool white (`#F7F9FC`) with cool borders (`#E2E8F0`) instead of warm grey. Contrast was re-checked; all text tokens still pass AA. This is the single source of truth for Slavo.io's visual identity. It **supersedes every earlier navy, royal-blue and light-blue proposal**, including `slavo-2.0/04-design-system.md`, the palette in `REDESIGN-BREAKDOWN.md` §7, and the earlier color section of [07](./07-design-and-learning-workspace.md).

## 1. Brand

| | |
|---|---|
| Philosophy | **Never Stop Learning.** |
| Positioning | **Education for the future of work.** |
| Core message | **Master technology. Build your future. Live on your own terms.** |
| The site communicates | Technology · artificial intelligence · continuous learning · professional development · remote work · digital freedom |

Slavo.io has its own identity. It never uses LearningWar branding, naming, visual language or personal-challenge content ([01 §1](./01-product-vision.md#1-vision)).

## 2. Principles

1. Premium monochrome aesthetic.
2. Minimalist and professional.
3. Editorial typography.
4. Generous whitespace.
5. Strong visual hierarchy.
6. Thin borders (1px, `border` token).
7. Minimal shadows.
8. No decorative gradients.
9. No glassmorphism (no backdrop blur, no frosted panels).
10. No unnecessary animations. Motion only communicates state: loading spinners, skeletons, hover and focus feedback.
11. Authentic founder photography.

## 3. Color tokens

| Token | Hex | Tailwind | CSS variable | Use |
|---|---|---|---|---|
| Primary (midnight blue) | `#0F1E3D` | `primary` | `--color-primary` | Body and heading text, primary buttons, dark bands, emphasis |
| Charcoal | `#1C2E55` | `charcoal` | `--color-charcoal` | Primary hover, secondary dark surfaces |
| Secondary text | `#3D4659` | `secondary` | `--color-secondary` | Paragraphs under headings, supporting copy |
| Muted text | `#687083` | `muted` | `--color-muted` | Captions, timestamps, placeholders, meta |
| Border | `#E2E8F0` | `border` | `--color-border` | Hairline borders, dividers; light text on dark bands |
| Subtle surface | `#F2F5F9` | `subtle` | `--color-subtle` | Hover, selected, inset panels, alternate sections (cool) |
| Page background | `#F7F9FC` | `page` | `--color-page` | `<body>` background (soft cool white) |
| Card background | `#FFFFFF` | `card` (or `white`) | `--color-card` | Cards, panels, inputs |
| Functional blue | `#2563EB` | `functional` | `--color-functional` | Focus indicators, links where needed, meaningful application states |

### 3.1 Brand accent: electric blue (added 2026-12-17)

| Token | Hex | Tailwind | Use |
|---|---|---|---|
| Accent | `#2563EB` | `accent` | One highlighted word in a headline, section eyebrows, progress bars, active nav underline, "done" checks, primary button hover, featured card border |
| Tint | `#EFF6FF` | `tint` | Soft background behind a highlight or a featured item; accent text on tint passes AA |
| Glow | `#60A5FA` | `glow` | The accent on dark (`primary`) bands: eyebrows, numbers, dots (7.3:1 on `#0F1E3D`) |

Rules: **one accent hue only**. Use it as a highlight, not a fill: at most one accent-filled button per view, and no accent-colored large surfaces. Black stays the default primary button; it turns accent on hover. Academies still get **no** individual colors.

**Functional state colors**, for accessibility, errors and meaningful states only:

| Token | Hex | Tailwind | Use |
|---|---|---|---|
| Danger | `#B91C1C` | `danger` | Errors, destructive actions (e.g. Cancel subscription) |
| Success | `#15803D` | `success` | Confirmations (e.g. payment succeeded, password reset) |

**Rules:**

- No colors beyond the tokens, including **per-academy colors**. Academies differ by name, icon and photography.
- Status is never shown by color alone. Pair it with text or an icon.
- Tailwind's default palettes (`gray-*`, `slate-*`, `blue-*`, …) and raw hex values outside this table are **not allowed** in `components/`, `pages/`, `lib/`, `context/` or `styles/`. A unit test enforces this ([§9](#9-enforcement)).

### Contrast (WCAG 2.2 AA)

| Text token | on Card `#FFFFFF` | on Page `#F7F9FC` |
|---|---|---|
| Primary `#0F1E3D` | 16.5 | 15.6 |
| Charcoal `#1C2E55` | 13.4 | 12.7 |
| Secondary `#3D4659` | 9.5 | 9.0 |
| Muted `#687083` | 5.0 | 4.7 |
| Accent / Functional `#2563EB` | 5.2 | 4.9 |
| Danger `#B91C1C` | 6.5 | 6.1 |
| Success `#15803D` | 5.0 | 4.8 |

All pass AA for normal text. Muted is the lightest color allowed for text. `border` (`#E2E8F0`) is never used as text on light backgrounds.

## 4. Typography

| Role | Font | Tailwind | Loaded via |
|---|---|---|---|
| Interface and marketing (default) | **Geist** | `font-sans` (default) | `next/font/google` → `--font-geist-sans` |
| Selected editorial headlines and personal stories | **DM Serif Display** (400) | `font-serif font-normal` | `next/font/google` → `--font-dm-serif` |
| Code examples | **Geist Mono** | `font-mono` | `next/font/google` → `--font-geist-mono` |

**Where DM Serif Display is used** (deliberately few places): the homepage hero headline, the About page headline and story heading, and the founder introduction heading. Everything else, including learning surfaces, uses Geist.

**Base scale** (`styles/globals.css`): h1 2.25rem, h2 1.75rem, h3 1.25rem, h4–h5 1rem; weight 600; letter-spacing −0.02em; line-height 1.2; balanced wrapping. Body line-height 1.6.

## 5. Surfaces, borders, shadows, radius

| Element | Spec |
|---|---|
| Page | `bg-page` |
| Card | `bg-white border border-border rounded-lg`; shadow `shadow-sm` or none |
| Dark band (footer, statement sections) | `bg-primary text-white`; secondary text `text-border` |
| Divider | `border-t border-border` |
| Shadows | Tailwind's `shadow-*` scale is redefined to subtle values (max `0 12px 28px -6px rgb(0 0 0 / 0.08)`). There are no colored shadows. |
| Overlays | `bg-black/30` to `bg-black/50` dim only, with no blur |
| Radius | 6px controls, 8–12px cards, full only for pills and avatars |

## 6. Components

| Component | Spec |
|---|---|
| Primary button | `bg-primary text-white hover:bg-charcoal`, rounded-md, focus ring functional |
| Secondary button | `bg-white text-primary border border-border hover:border-primary` |
| Destructive button | `bg-danger text-white` |
| Disabled | `bg-muted text-white cursor-not-allowed`, plus text explaining why |
| Link | `text-primary underline-offset-4 hover:underline`; `text-functional` where the link must stand out in dense text |
| Input | `bg-white border border-border focus:border-primary focus:ring-functional`, placeholder `text-muted` |
| Chip / filter | Inactive `bg-white border-border text-secondary`; active `bg-primary border-primary text-white` |
| Calendar day | Learned: `bg-primary text-white`; today: `border border-primary` |
| Focus | Global `:focus-visible` outline 2px `functional`, offset 2px |

### 6.1 Navigation (revised 2026-12-17)

- Header 72px, max width 80rem, white, hairline border once the page is scrolled.
- Logo `Slavo.io` with the `.` in accent.
- **Four links:** Learn · Programs · Porch · Blog. The active link gets a 2px accent underline.
- Right side: **Log in** (text) plus **Start free →** (black pill, accent on hover). Signed in: bell plus avatar menu (Dashboard, AI Mentor, Subscription, Free resources, Log out).
- Free resources, About and Contact live in the footer and the mobile menu. The newsletter **Subscribe** button moved from the header to the footer.

## 7. Motion

Allowed: `animate-spin` for loading, `animate-pulse` for skeletons, 150–200ms color/opacity transitions on hover and focus. All motion is disabled under `prefers-reduced-motion`.

Removed in this pass: animate.css, the dead wow.js classes, the 700ms first-load splash overlay, and the bouncing, pulsing and pinging decorative icons.

## 8. Photography

- Use real photos of the founder: working, teaching, building, and working remotely from real places.
- No stock team photos. No illustrations standing in for the founder.
- Natural light, neutral grading. Photos may be in color. The UI chrome stays monochrome.
- Alt text describes the scene.

**Open item:** the About page and founder section still use the illustrated portrait (`/images/profile/profile-image.png`), and the Programs page uses blue illustrations (`/images/components/*.svg`). They need real photography or monochrome replacements from the owner.

## 9. Enforcement

`tests/unit/design-system.test.ts` runs with `yarn test` and fails if:

- any Tailwind default palette class appears (`text-gray-500`, `bg-blue-600`, …);
- any hex value outside the token table appears;
- any old navy or royal-blue hex value reappears;
- a retired font family is referenced (Space Grotesk, Oswald, Montserrat, Lobster, Quicksand, Coiny, Lato, Sono);
- a gradient or `backdrop-blur` appears;
- a CSS `var(--…)` is used but never defined;
- tokens in `tailwind.config.js` and `styles/globals.css` drift apart;
- any text token drops below 4.5:1 contrast on card or page.

## 10. Implementation map

| File | Role |
|---|---|
| `tailwind.config.js` | Tokens (`colors`, `fontFamily`, `boxShadow`, typography plugin colors). `content` includes `lib/`. |
| `styles/globals.css` | CSS variables, base element styles, focus, code, reduced motion |
| `pages/_app.tsx` | Loads Geist, Geist Mono and DM Serif Display with `next/font`, and exposes them as CSS variables on `:root` |
| `pages/_document.tsx` | Google Fonts `<link>` tags removed; `theme-color` `#F7F9FC` |
| `public/manifest.json` | `theme_color` and `background_color` `#F7F9FC` |
