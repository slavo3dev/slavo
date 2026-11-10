/* eslint-disable no-undef */
/* eslint-disable indent */
/**
 * Slavo.io 3.0 — Premium Monochrome design system.
 * Spec: docs/slavo-3.0/10-design-system.md
 * Use these tokens instead of Tailwind's default color palettes.
 * @type {import('tailwindcss').Config}
 */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx}",
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./lib/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Core monochrome tokens
        primary: "#0F1E3D", // midnight blue: headings, text, primary buttons, dark bands
        charcoal: "#1C2E55", // lighter midnight: primary hover, dividers on dark
        secondary: "#3D4659", // secondary text
        muted: "#687083", // captions, meta, placeholders (AA on white)
        border: "#E2E8F0", // hairline borders and dividers
        subtle: "#F2F5F9", // subtle surfaces, hover, selected (cool)
        page: "#F7F9FC", // page background (soft cool white, pairs with midnight)
        card: "#FFFFFF", // cards and panels
        // Brand accent (electric blue): one accent, used sparingly for emphasis
        accent: "#2563EB", // highlighted words, eyebrows, progress, active nav
        tint: "#EFF6FF", // soft accent background behind highlights
        glow: "#60A5FA", // accent on dark (primary) surfaces
        // Functional colors: links, focus, errors and meaningful states
        functional: "#2563EB",
        danger: "#B91C1C",
        success: "#15803D",
      },
      borderColor: {
        DEFAULT: "#E2E8F0",
      },
      fontFamily: {
        sans: [
          "var(--font-geist-sans)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Helvetica",
          "Arial",
          "sans-serif",
        ],
        serif: ["var(--font-dm-serif)", "Georgia", "serif"],
        mono: [
          "var(--font-geist-mono)",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
      // Minimal shadows: every elevation step stays subtle.
      boxShadow: {
        sm: "0 1px 2px 0 rgb(15 30 61 / 0.04)",
        DEFAULT: "0 1px 2px 0 rgb(15 30 61 / 0.05)",
        md: "0 2px 6px -1px rgb(15 30 61 / 0.06)",
        lg: "0 4px 12px -2px rgb(15 30 61 / 0.06)",
        xl: "0 8px 20px -4px rgb(15 30 61 / 0.07)",
        "2xl": "0 12px 28px -6px rgb(15 30 61 / 0.08)",
      },
      maxWidth: {
        "8xl": "1920px",
      },
      screens: {
        "sm-max": { max: "426px" }, // custom max-width for screens smaller than 426px
        "xs-max": { max: "326px" }, // custom max-width for screens smaller than 326px
      },
      typography: {
        DEFAULT: {
          css: {
            "--tw-prose-body": "#3D4659",
            "--tw-prose-headings": "#0F1E3D",
            "--tw-prose-lead": "#3D4659",
            "--tw-prose-links": "#0F1E3D",
            "--tw-prose-bold": "#0F1E3D",
            "--tw-prose-counters": "#687083",
            "--tw-prose-bullets": "#687083",
            "--tw-prose-hr": "#E2E8F0",
            "--tw-prose-quotes": "#0F1E3D",
            "--tw-prose-quote-borders": "#E2E8F0",
            "--tw-prose-captions": "#687083",
            "--tw-prose-code": "#0F1E3D",
            "--tw-prose-pre-code": "#F5F5F5",
            "--tw-prose-pre-bg": "#0F1E3D",
            "--tw-prose-th-borders": "#E2E8F0",
            "--tw-prose-td-borders": "#E2E8F0",
          },
        },
      },
    },
  },
  variants: {
    opacity: ({ after }) => after(["disabled"]),
    display: ["group-hover"],
    textColor: ["active"],
  },
  plugins: [require("@tailwindcss/typography")],
};
