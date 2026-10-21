import { describe, expect, it } from "vitest";
import { tracks } from "lib/learning/catalog/tracks";
import { lessonContentForSkill } from "lib/learning/content/lessons";
import { generatePlan } from "lib/learning/curriculum/engine";
import type { Plan, PlanInput } from "lib/learning/curriculum/types";
import type { LessonSource } from "lib/learning/microlearning/assemble";
import { extractPdfText, renderPdf, toWinAnsi } from "lib/learning/roadmap/pdf";
import { roadmapLines, roadmapPdf } from "lib/learning/roadmap/roadmap";

const lessons: LessonSource = { forSkill: lessonContentForSkill };

function input(overrides: Partial<PlanInput> = {}): PlanInput {
  const trackId = overrides.trackId ?? "ai-for-marketing";
  const entry = tracks.find((track) => track.id === trackId);
  if (!entry) throw new Error(trackId);
  return {
    trackId,
    trackName: entry.name,
    trackCodingLevel: entry.coding.level,
    trackOutcomes: entry.outcomes,
    profession: "marketing",
    professionLabel: "Marketing",
    roleLevel: "manager",
    objective: "use_ai_in_current_role",
    outcomes: [entry.outcomes[0]],
    codingPreference: "no_code",
    durationMonths: entry.durationsMonths[0],
    sessionMinutes: 24,
    studyDays: ["mon", "tue", "wed", "thu", "fri"],
    startDate: "2027-01-04",
    timeZone: "Europe/Belgrade",
    scope: "full",
    placement: { blueprintVersion: `${trackId}.bp.1`, bankVersion: "bank.test", startingLevel: "foundations", skills: {} },
    ...overrides,
  };
}

function planFor(overrides: Partial<PlanInput> = {}): Plan {
  const outcome = generatePlan(input(overrides));
  if (!outcome.fits) throw new Error(outcome.noFit.message);
  return outcome.plan;
}

const raw = (bytes: Uint8Array) => {
  let out = "";
  for (const byte of bytes) out += String.fromCharCode(byte);
  return out;
};

/** Object number → object body, for a PDF made by `renderPdf`. */
function objectsOf(pdf: string): Map<number, string> {
  const objects = new Map<number, string>();
  const pattern = /(\d+) 0 obj\n([\s\S]*?)\nendobj\n/g;
  for (let match = pattern.exec(pdf); match; match = pattern.exec(pdf)) objects.set(Number(match[1]), match[2]);
  return objects;
}

const ref = (body: string, key: string) => {
  const match = new RegExp(`/${key} \\[?(\\d+) 0 R`).exec(body);
  if (!match) throw new Error(`no /${key} in ${body.slice(0, 80)}`);
  return Number(match[1]);
};

const MISSING = "<unresolved MCID>";

/** Content elements (those holding marked content) in tree order, with their text read from the pages. */
function readTree(pdf: string) {
  const objects = objectsOf(pdf);
  const catalog = objects.get(ref(pdf.slice(pdf.lastIndexOf("trailer")), "Root")) ?? "";
  const root = objects.get(ref(catalog, "StructTreeRoot")) ?? "";
  const marked = new Map<string, string>(); // "page:mcid" → text
  for (const [number, body] of objects) {
    if (!body.includes("/Type /Page ")) continue;
    const stream = objects.get(ref(body, "Contents")) ?? "";
    const sequence = /\/(\w+) <<\/MCID (\d+)>> BDC\n([\s\S]*?)\nEMC/g;
    for (let match = sequence.exec(stream); match; match = sequence.exec(stream)) marked.set(`${number}:${match[2]}`, extractPdfText(Uint8Array.from(match[3], (char) => char.charCodeAt(0))).join(" "));
  }
  const elements: { type: string; text: string; mcids: number }[] = [];
  const visit = (number: number) => {
    const body = objects.get(number) ?? "";
    const type = /\/S \/(\w+)/.exec(body)?.[1] ?? "";
    const page = /\/Pg (\d+) 0 R/.exec(body)?.[1];
    const kids = /\/K \[(.*)\] >>$/.exec(body)?.[1] ?? "";
    const parts: string[] = [];
    let mcids = 0;
    const kid = /<< \/Type \/MCR \/Pg (\d+) 0 R \/MCID (\d+) >>|(\d+) 0 R|(\d+)/g;
    for (let match = kid.exec(kids); match; match = kid.exec(kids)) {
      if (match[3]) visit(Number(match[3]));
      else {
        mcids += 1;
        parts.push(match[1] ? (marked.get(`${match[1]}:${match[2]}`) ?? MISSING) : (marked.get(`${page}:${match[4]}`) ?? MISSING));
      }
    }
    if (mcids) elements.push({ type, text: parts.join(" "), mcids });
  };
  visit(ref(root, "K"));
  return { objects, catalog, root, elements };
}

describe("tagged PDF roadmap", () => {
  const plan = planFor({ durationMonths: 3, sessionMinutes: 24 });
  const bytes = roadmapPdf(plan, lessons);
  const pdf = raw(bytes);

  it("declares a tagged document with a language, a structure tree and a displayed title", () => {
    const { catalog, objects } = readTree(pdf);
    expect(catalog).toContain("/MarkInfo << /Marked true >>");
    expect(catalog).toMatch(/\/Lang \(en(-GB)?\)/);
    expect(catalog).toMatch(/\/StructTreeRoot \d+ 0 R/);
    expect(catalog).toContain("/ViewerPreferences << /DisplayDocTitle true >>");
    const info = objects.get(ref(pdf.slice(pdf.lastIndexOf("trailer")), "Info")) ?? "";
    expect(info).toContain(`/Title (Slavo.io learning roadmap: ${plan.trackName})`);
    expect(info).toContain("/Producer (Slavo.io)");
    expect(info).toMatch(/\/Subject \(Unsaved preview/);
    expect(info).not.toMatch(/CreationDate|ModDate/);
  });

  it("gives every page tab order, a parent-tree key, and a footer marked as a pagination artifact", () => {
    const { objects, root } = readTree(pdf);
    const pages = [...objects.values()].filter((body) => body.includes("/Type /Page "));
    expect(pages.length).toBeGreaterThan(1);
    pages.forEach((page, index) => {
      expect(page).toContain("/Tabs /S");
      expect(page).toContain(`/StructParents ${index}`);
      const stream = objects.get(ref(page, "Contents")) ?? "";
      const artifacts = stream.match(/\/Artifact <<\/Type \/Pagination \/Subtype \/Footer>> BDC\nBT [^\n]* Tj ET\nEMC/g) ?? [];
      expect(artifacts).toHaveLength(1);
      expect(artifacts[0]).toContain(`Page ${index + 1} of ${pages.length}`);
      // Nothing is drawn outside a marked-content sequence.
      const outside = stream.replace(/^<< \/Length \d+ >>\nstream\n|\nendstream$/g, "").replace(/\/\w+ <<[^>]*>> BDC\n[\s\S]*?\nEMC/g, "").trim();
      expect(outside).toBe("");
    });
    expect(root).toContain(`/ParentTreeNextKey ${pages.length}`);
  });

  it("references every marked-content sequence exactly once from the structure tree and the parent tree", () => {
    const { objects, root, elements } = readTree(pdf);
    const sequences = (pdf.match(/<<\/MCID \d+>> BDC/g) ?? []).length;
    expect(sequences).toBeGreaterThan(0);
    expect(elements.reduce((sum, element) => sum + element.mcids, 0)).toBe(sequences);
    expect(elements.some((element) => element.text.includes(MISSING))).toBe(false);
    const parentTree = objects.get(ref(root, "ParentTree")) ?? "";
    expect((parentTree.match(/\d+ 0 R/g) ?? []).length).toBe(sequences);
  });

  it("reads in the order the lines are emitted, with headings at their levels", () => {
    const lines = roadmapLines(plan, lessons);
    const { elements } = readTree(pdf);
    const tag = { h1: "H1", h2: "H2", h3: "H3", h4: "H4", p: "P", li: "LBody" } as const;
    expect(elements.map((element) => element.type)).toEqual(lines.map((line) => tag[line.role ?? "p"]));
    expect(elements.map((element) => element.text)).toEqual(lines.map((line) => toWinAnsi(line.text).split(/\s+/).filter(Boolean).join(" ")));
    const headings = elements.filter((element) => /^H\d$/.test(element.type));
    expect(headings[0]).toEqual({ type: "H1", text: `Learning roadmap: ${plan.trackName}`, mcids: 1 });
    expect(headings.filter((element) => element.type === "H1")).toHaveLength(1);
    expect(headings.filter((element) => element.type === "H2").map((element) => element.text)).toEqual([
      "Learning path",
      "Objectives",
      "Monthly milestones",
      "Projects",
      "Lesson availability",
      "Schedule",
      "How you'll know you've finished",
      "Versions",
    ]);
    // Levels never skip on the way down.
    headings.reduce((previous, element) => {
      const level = Number(element.type.slice(1));
      expect(level).toBeLessThanOrEqual(previous + 1);
      return level;
    }, 0);
  });

  it("groups consecutive list items into L > LI > LBody", () => {
    const { objects } = readTree(pdf);
    const bodies = [...objects.values()];
    const lists = bodies.filter((body) => body.includes("/S /L "));
    expect(lists.length).toBeGreaterThan(0);
    for (const body of bodies.filter((entry) => entry.includes("/S /LI "))) expect(objects.get(ref(body, "P"))).toContain("/S /L ");
    for (const body of bodies.filter((entry) => entry.includes("/S /LBody "))) expect(objects.get(ref(body, "P"))).toContain("/S /LI ");
  });

  it("splits a line that crosses a page into one sequence per page, both owned by the same element", () => {
    const filler = Array.from({ length: 48 }, (_, index) => ({ text: `Line ${index}` }));
    const long = renderPdf([...filler, { text: Array.from({ length: 200 }, () => "word").join(" ") }], { title: "Split", footer: "Test" });
    const { elements } = readTree(raw(long));
    const last = elements[elements.length - 1];
    expect(last.mcids).toBe(2);
    expect(last.text).toBe(Array.from({ length: 200 }, () => "word").join(" "));
    // Reading the text back keeps the split line whole and puts the footers last.
    const text = extractPdfText(long);
    expect(text.slice(0, 48)).toEqual(filler.map((line) => line.text));
    expect(text.slice(48, -2).join(" ")).toBe(last.text);
    expect(text.slice(-2)).toEqual(["Test · Page 1 of 2", "Test · Page 2 of 2"].map(toWinAnsi));
  });

  it("has correct xref offsets", () => {
    const start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(pdf)?.[1]);
    expect(pdf.slice(start, start + 5)).toBe("xref\n");
    const [, first, count] = /^xref\n(\d+) (\d+)\n/.exec(pdf.slice(start)) ?? [];
    expect(Number(first)).toBe(0);
    const entries = pdf.slice(start).split("\n").slice(2, 2 + Number(count));
    expect(entries[0]).toBe("0000000000 65535 f ");
    for (let number = 1; number < Number(count); number += 1) {
      const offset = Number(entries[number].slice(0, 10));
      expect(entries[number]).toMatch(/^\d{10} 00000 n $/);
      expect(pdf.slice(offset, offset + `${number} 0 obj`.length + 1)).toBe(`${number} 0 obj\n`);
    }
    expect(pdf).toContain(`/Size ${count}`);
  });

  it("is deterministic for the same plan", () => {
    expect(raw(roadmapPdf(plan, lessons))).toBe(pdf);
    expect(raw(roadmapPdf(planFor({ durationMonths: 3, sessionMinutes: 24 }), lessons))).toBe(pdf);
  });

  it("keeps /Length equal to the stream's byte length", () => {
    const pattern = /<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/g;
    for (let match = pattern.exec(pdf); match; match = pattern.exec(pdf)) expect(match[2].length).toBe(Number(match[1]));
  });
});
