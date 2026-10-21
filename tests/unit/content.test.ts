import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { tracks } from "lib/learning/catalog/tracks";
import { getSkill } from "lib/learning/curriculum/skills";
import { getTemplate } from "lib/learning/curriculum/templates";
import { checkAnswer, findCheck, statesStatistic, toPublicLesson, validateLesson, type LessonContent } from "lib/learning/content/model";
import { lessonContentForSkill, lessonLibrary } from "lib/learning/content/lessons";

const context = { skill: getSkill, trackIds: tracks.map((track) => track.id) };

describe("lesson content", () => {
  it("validates every lesson in the library", () => {
    expect(lessonLibrary.flatMap((lesson) => validateLesson(lesson, context))).toEqual([]);
  });

  it("teaches each skill at most once, and every new lesson stays in preview until reviewed", () => {
    const skills = lessonLibrary.map((lesson) => lesson.skillId);
    expect(new Set(skills).size).toBe(skills.length);
    expect(lessonLibrary.every((lesson) => lesson.status === "preview")).toBe(true);
  });

  it("covers every AI From Zero skill and every AI for Marketing month-one skill", () => {
    const afz = getTemplate("ai-from-zero", 3)?.months.flatMap((month) => month.skills.map((entry) => entry.id)) ?? [];
    const marketingMonthOne = [3, 6, 9, 12].flatMap((months) => getTemplate("ai-for-marketing", months)?.months[0].skills.map((entry) => entry.id) ?? []);
    const missing = [...new Set([...afz, ...marketingMonthOne])].filter((id) => !lessonContentForSkill(id));
    expect(missing).toEqual([]);
  });

  it("never sends knowledge-check answers, option feedback or explanations to clients", () => {
    for (const lesson of lessonLibrary) {
      const json = JSON.stringify(toPublicLesson(lesson));
      for (const section of lesson.sections)
        for (const block of section.blocks)
          if (block.type === "knowledge_check") {
            expect(json).not.toContain(block.explanation);
            for (const option of block.options) expect(json).not.toContain(option.feedback);
            expect(json).not.toContain(`"answer":"${block.answer}"`);
          }
    }
  });
});

describe("lesson validation and answer checks", () => {
  const sample = lessonLibrary.find((lesson) => lesson.id === "afz-verify-ai-claims") as LessonContent;
  const clone = (): LessonContent => JSON.parse(JSON.stringify(sample));

  it("rejects lessons that break the model's rules", () => {
    const longer = clone();
    longer.sections[0].minutes += 1;
    expect(validateLesson(longer, context).join(" ")).toMatch(/learn sections add up/);
    const linked = clone();
    linked.summary[0] = "Read more at www.example.com";
    expect(validateLesson(linked, context).join(" ")).toMatch(/contains a link/);
    const coded = clone();
    coded.sections[0].blocks.push({ type: "code", id: "snippet", language: "js", code: "1 + 1", caption: "x" });
    expect(validateLesson(coded, context).join(" ")).toMatch(/code blocks belong only in technical lessons/);
    const noChecks = clone();
    for (const section of noChecks.sections) section.blocks = section.blocks.filter((block) => block.type !== "knowledge_check");
    noChecks.sections = noChecks.sections.filter((section) => section.blocks.length);
    expect(validateLesson(noChecks, context).join(" ")).toMatch(/two to five knowledge checks/);
    const badAnswer = clone();
    const check = badAnswer.sections.flatMap((section) => section.blocks).find((block) => block.type === "knowledge_check");
    if (check?.type === "knowledge_check") check.answer = "missing";
    expect(validateLesson(badAnswer, context).join(" ")).toMatch(/answer isn't an option/);
  });

  it("requires an illustration label on blocks that state an invented statistic", () => {
    const unlabelled = clone();
    unlabelled.sections[0].blocks.push({ type: "text", id: "invented-stat", paragraphs: ["Teams that use AI finish reports 35% faster."] });
    expect(validateLesson(unlabelled, context).join(" ")).toMatch(/block invented-stat states a figure; label it/);
    const labelled = clone();
    labelled.sections[0].blocks.push({ type: "text", id: "invented-stat", paragraphs: ["Suppose a vendor claims teams finish reports 35% faster."], illustration: "hypothetical" });
    expect(validateLesson(labelled, context)).toEqual([]);
    const bogus = clone();
    bogus.sections[0].blocks.push({ type: "text", id: "bogus-label", paragraphs: ["Plain text."], illustration: "real" as never });
    expect(validateLesson(bogus, context).join(" ")).toMatch(/unknown illustration label/);
    const exercise = clone();
    const practice = exercise.sections.find((section) => section.stage === "practice");
    practice?.blocks.push({ type: "exercise", id: "own-measure", title: "Your numbers", instructions: "Note what share of your drafts needed fixing, as a %.", steps: ["Count drafts.", "Work out the 10% you'd check first."], criteria: ["Done"] });
    expect(validateLesson(exercise, context)).toEqual([]);
  });

  it("flags statistics precisely, not ordinary counts and ranges", () => {
    for (const text of ["about 40% of office workers", "13 percent more productive", "saved 19 minutes", "3 hours saved a week", "2x faster", "twice as fast at 10 times cheaper"]) expect(statesStatistic(text), text).toBe(true);
    for (const text of ["2–5 items", "under 100 words", "averaging 25 minutes each", "a 60-minute limit", "three in four", "Round 1: one change", "about a minute per run"]) expect(statesStatistic(text), text).toBe(false);
  });

  it("passes illustration labels through to clients, on knowledge checks too", () => {
    const labelled = lessonLibrary.flatMap((lesson) => lesson.sections.flatMap((section) => section.blocks.filter((block) => "illustration" in block && block.illustration).map((block) => ({ lesson, block }))));
    expect(labelled.length).toBeGreaterThan(20);
    expect(labelled.some(({ block }) => block.type === "knowledge_check")).toBe(true);
    for (const { lesson, block } of labelled) {
      const publicBlock = toPublicLesson(lesson).sections.flatMap((section) => section.blocks).find((entry) => entry.id === block.id);
      expect(publicBlock && "illustration" in publicBlock ? publicBlock.illustration : undefined).toBe("illustration" in block ? block.illustration : undefined);
    }
    const research = lessonLibrary.find((lesson) => lesson.id === "afz-research-with-sources");
    const example = research?.sections.flatMap((section) => section.blocks).find((block) => block.id === "hybrid-work-example");
    expect(example && "illustration" in example ? example.illustration : undefined).toBe("hypothetical");
  });

  it("keeps every part of the measure-value lesson inside its session; the two-week decision is the scheduled project", () => {
    const lesson = lessonLibrary.find((entry) => entry.id === "afz-measure-value") as LessonContent;
    const text = JSON.stringify({ sections: lesson.sections, completion: lesson.completion });
    expect(text).not.toMatch(/after two weeks of logging\. If you're still collecting|Two weeks of time and quality notes/);
    expect(lesson.completion.join(" ")).not.toMatch(/two weeks of (time|notes)/i);
    expect(lesson.summary.join(" ")).toMatch(/Two-week AI value log/);
    const practise = lesson.sections.flatMap((section) => section.blocks).find((block) => block.id === "practise-decision");
    expect(practise).toMatchObject({ type: "exercise", illustration: "fictional" });
  });

  it("gives feedback for the chosen option, and the explanation only when right or after two tries", () => {
    const check = findCheck(sample, sample.sections.flatMap((section) => section.blocks).find((block) => block.type === "knowledge_check")?.id ?? "");
    if (!check) throw new Error("no check");
    const wrong = check.options.find((option) => option.id !== check.answer);
    if (!wrong) throw new Error("no wrong option");
    expect(checkAnswer(check, wrong.id, 1)).toEqual({ correct: false, feedback: wrong.feedback });
    expect(checkAnswer(check, wrong.id, 2)).toMatchObject({ correct: false, correctOptionId: check.answer });
    expect(checkAnswer(check, check.answer, 1)).toMatchObject({ correct: true, explanation: check.explanation });
    expect(checkAnswer(check, "nope", 1)).toBeNull();
  });

  it("keeps the lesson library out of client components (answers stay on the server)", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.tsx?$/.test(entry)) files.push(path);
      }
    };
    ["components", "app", "pages", "lib"].forEach(walk);
    const offenders = files.filter((file) => {
      const text = readFileSync(file, "utf8");
      return /^["']use client["']/.test(text.trimStart()) && /content\/(lessons|library)|curriculum\/(engine|service\.server)|microlearning\/assemble|roadmap\//.test(text);
    });
    expect(offenders).toEqual([]);
  });
});
