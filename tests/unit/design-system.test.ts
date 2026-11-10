import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Premium Monochrome (+ one electric blue accent) guardrails. Spec: docs/slavo-3.0/10-design-system.md
const root = join(__dirname, "..", "..");
const scanned = ["app", "components", "pages", "lib", "context", "styles"];

const TOKENS: Record<string, string> = {
  primary: "#0F1E3D",
  charcoal: "#1C2E55",
  secondary: "#3D4659",
  muted: "#687083",
  border: "#E2E8F0",
  subtle: "#F2F5F9",
  page: "#F7F9FC",
  card: "#FFFFFF",
  accent: "#2563EB",
  tint: "#EFF6FF",
  glow: "#60A5FA",
  functional: "#2563EB",
  danger: "#B91C1C",
  success: "#15803D",
};
const allowedHex = new Set([...Object.values(TOKENS).map((hex) => hex.toLowerCase()), "#ffffff", "#fff", "#000", "#000000"]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "api" ? [] : sourceFiles(path);
    return /\.(tsx?|css)$/.test(name) ? [path] : [];
  });
}

const files = scanned.flatMap((dir) => sourceFiles(join(root, dir)));
const read = (file: string) => readFileSync(file, "utf8");

function findAll(pattern: RegExp): string[] {
  return files.flatMap((file) =>
    [...read(file).matchAll(pattern)].map((match) => `${relative(root, file)}: ${match[0]}`),
  );
}

function luminance(hex: string): number {
  const channel = (offset: number) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe("Premium Monochrome design system", () => {
  it("uses no Tailwind default color palettes", () => {
    const legacy = findAll(
      /\b(?:[a-z-]+:)*(?:text|bg|border(?:-[trblxy])?|ring|from|to|via|divide|placeholder|caret|accent|fill|stroke|outline|decoration|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|blueGray|coolGray)-\d{2,3}\b/g,
    );
    expect(legacy).toEqual([]);
  });

  it("uses only token hex values", () => {
    const offPalette = findAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g).filter(
      (hit) => !allowedHex.has(hit.split(": ")[1].toLowerCase()),
    );
    expect(offPalette).toEqual([]);
  });

  it("removes the old navy and royal-blue brand", () => {
    expect(findAll(/#(?:102a43|1d4f91|3b78b8|526a83|eaf3fc|f5f9fe|d5e3f2)\b/gi)).toEqual([]);
  });

  it("loads no retired font families", () => {
    expect(findAll(/Space Grotesk|Oswald|Montserrat|Lobster|Quicksand|Coiny|"Lato"|'Sono'/g)).toEqual([]);
  });

  it("has no decorative gradients or glassmorphism", () => {
    expect(findAll(/bg-gradient-|linear-gradient|radial-gradient|backdrop-blur/g)).toEqual([]);
  });

  it("only references CSS variables that are defined", () => {
    const defined = new Set(files.flatMap((file) => [...read(file).matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1])));
    // Set at runtime by next/font in pages/_app.tsx, and by Tailwind's own utilities.
    for (const runtime of ["--font-geist-sans", "--font-geist-mono", "--font-dm-serif"]) defined.add(runtime);
    const undefinedVars = findAll(/var\((--[a-z0-9-]+)/g).filter((hit) => {
      const name = hit.split("var(")[1];
      return !name.startsWith("--tw-") && !defined.has(name);
    });
    expect(undefinedVars).toEqual([]);
  });

  it("keeps tailwind tokens and CSS variables in sync", () => {
    const config = read(join(root, "tailwind.config.js"));
    const globals = read(join(root, "styles", "globals.css")).toLowerCase();
    for (const [name, hex] of Object.entries(TOKENS)) {
      expect(config).toContain(`${name}: "${hex}"`);
      expect(globals).toContain(`--color-${name}: ${hex.toLowerCase()};`);
    }
  });

  it("meets WCAG AA contrast for text tokens", () => {
    for (const background of [TOKENS.card, TOKENS.page]) {
      for (const text of [TOKENS.primary, TOKENS.charcoal, TOKENS.secondary, TOKENS.muted, TOKENS.accent, TOKENS.functional, TOKENS.danger, TOKENS.success]) {
        expect(contrast(text, background), `${text} on ${background}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrast(TOKENS.card, TOKENS.primary)).toBeGreaterThanOrEqual(4.5);
    // Accent on dark bands, and text on the accent tint.
    expect(contrast(TOKENS.glow, TOKENS.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(TOKENS.card, TOKENS.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(TOKENS.accent, TOKENS.tint)).toBeGreaterThanOrEqual(4.5);
  });
});
