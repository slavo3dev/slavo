import { describe, expect, it } from "vitest";
import {
  academies,
  availabilityLabel,
  CATALOG_VERSION,
  crossListedTracks,
  getAcademy,
  getTrack,
  plannedAdditions,
  skills,
  SUPPORTED_DURATIONS,
  tracks,
  tracksForAcademy,
  validateCatalog,
} from "../../lib/learning/catalog";
import { aiFromZero } from "../../lib/learning/day-one";

describe("academy and track catalog", () => {
  it("passes every integrity check", () => {
    expect(validateCatalog()).toEqual([]);
  });

  it("has the four approved academies in order", () => {
    expect(academies.map((academy) => academy.id)).toEqual([
      "ai-for-everyone",
      "software-engineering",
      "ai-engineering-automation",
      "digital-careers-remote-life",
    ]);
  });

  it("uses unique IDs and slugs", () => {
    for (const list of [academies.map((a) => a.id), academies.map((a) => a.slug), tracks.map((t) => t.id), tracks.map((t) => t.slug), skills.map((s) => s.id)]) {
      expect(new Set(list).size).toBe(list.length);
    }
  });

  it("references only existing academies and skills", () => {
    const academyIds = new Set(academies.map((academy) => academy.id));
    const skillIds = new Set(skills.map((skill) => skill.id));
    for (const track of tracks) {
      expect(academyIds.has(track.academyId), track.id).toBe(true);
      for (const skill of track.prerequisiteSkills) expect(skillIds.has(skill), `${track.id} → ${skill}`).toBe(true);
    }
  });

  it("represents the required distinct tracks", () => {
    for (const slug of ["ai-for-software-engineers", "automate-your-workflow", "martech", "ai-for-finance", "python", "javascript"]) {
      expect(getTrack(slug), slug).toBeDefined();
    }
    expect(getTrack("python")?.id).not.toBe(getTrack("javascript")?.id);
  });

  it("includes every previously approved track", () => {
    const approved = [
      "ai-from-zero", "ai-for-productivity", "ai-for-business-owners", "ai-for-marketing", "martech", "ai-for-finance", "ai-for-sales",
      "ai-for-hr", "ai-for-project-management", "ai-for-data-analysis", "ai-for-content-creators", "automate-your-workflow",
      "no-code-low-code-automation", "ai-automation-agents", "build-and-launch", "remote-career-launch", "freelancing-in-tech",
      "digital-entrepreneurship", "personal-branding",
    ];
    for (const slug of approved) expect(getTrack(slug), slug).toBeDefined();
  });

  it("keeps Digital Careers on careers, freelancing, entrepreneurship and branding (no LearningWar challenges)", () => {
    const slugs = tracksForAcademy("digital-careers-remote-life").map((track) => track.slug);
    expect(slugs).toEqual(["remote-career-launch", "freelancing-in-tech", "digital-entrepreneurship", "personal-branding"]);
    const text = JSON.stringify([...academies, ...tracks]).toLowerCase();
    expect(text.match(/\b(learningwar|habits?|discipline|body|fitness|willpower|challenges?)\b/g)).toBeNull();
  });

  it("labels availability accurately: only the two plan-ready tracks are previews and nothing is complete", () => {
    expect(tracks.filter((track) => track.availability.status === "available")).toEqual([]);
    expect(tracks.filter((track) => track.availability.status === "preview").map((track) => track.slug)).toEqual(["ai-from-zero", "ai-for-marketing"]);
    expect(getTrack("ai-for-marketing")?.availability.preview?.href).toBe("/lessons/mkt-marketing-fundamentals-for-ai");
    const aiZero = getTrack("ai-from-zero");
    if (!aiZero) throw new Error("AI From Zero missing");
    expect(aiZero.availability.status).toBe(aiFromZero.availability);
    expect(aiZero.availability.preview?.href).toBe("/learn/ai-from-zero/day-1");
    expect(aiZero.availability.note).toMatch(/not saved/i);
    for (const track of tracks.filter((t) => t.availability.status === "planned")) {
      expect(track.availability.preview, track.id).toBeUndefined();
    }
    expect(availabilityLabel.planned).toBe("Coming soon");
    expect(availabilityLabel.preview).toMatch(/not saved/);
  });

  it("keeps coding requirements consistent", () => {
    const codingSkills = new Set(skills.filter((skill) => skill.requiresCoding).map((skill) => skill.id));
    for (const track of tracks) {
      if (track.coding.level !== "required") {
        expect(track.prerequisiteSkills.filter((id) => codingSkills.has(id)), track.id).toEqual([]);
      }
      if (track.coding.level === "required") expect(track.audience.type, track.id).not.toBe("non_technical");
      if (track.coding.level === "none") expect(track.audience.type, track.id).not.toBe("technical");
    }
    expect(tracksForAcademy("software-engineering").every((track) => track.coding.level === "required")).toBe(true);
    expect(tracksForAcademy("ai-for-everyone").some((track) => track.coding.level === "required")).toBe(false);
    expect(tracksForAcademy("digital-careers-remote-life").every((track) => track.coding.level === "none")).toBe(true);
  });

  it("supports only 3, 6, 9 and 12 month plans, and beginner or intermediate levels", () => {
    for (const track of tracks) {
      expect(track.durationsMonths.length, track.id).toBeGreaterThan(0);
      expect(track.durationsMonths.every((months) => SUPPORTED_DURATIONS.includes(months)), track.id).toBe(true);
      expect(track.levels.beginner || track.levels.intermediate, track.id).toBe(true);
    }
  });

  it("stamps every entry with the current catalog version", () => {
    expect([...academies, ...tracks].every((entry) => entry.catalogVersion === CATALOG_VERSION)).toBe(true);
  });

  it("looks up academies and tracks by slug", () => {
    expect(getAcademy("software-engineering")?.name).toBe("Software Engineering");
    expect(getAcademy("nope")).toBeUndefined();
    expect(getTrack("nope")).toBeUndefined();
  });

  it("keeps AI for Software Engineers' ID and URL after moving it to AI Engineering & Automation, cross-listed in Software Engineering", () => {
    const track = getTrack("ai-for-software-engineers");
    expect(track?.id).toBe("ai-for-software-engineers");
    expect(track?.academyId).toBe("ai-engineering-automation");
    expect(tracksForAcademy("ai-engineering-automation").map((entry) => entry.slug)).toContain("ai-for-software-engineers");
    expect(tracksForAcademy("software-engineering").map((entry) => entry.slug)).toEqual(["javascript", "python", "build-and-launch"]);
    expect(crossListedTracks("software-engineering").map((entry) => entry.slug)).toEqual(["ai-for-software-engineers"]);
    expect(crossListedTracks("ai-engineering-automation")).toEqual([]);
  });

  it("documents Frontend, Backend, Full-Stack and AI Engineering as future additions without creating tracks", () => {
    expect(plannedAdditions.map((addition) => addition.proposedSlug).sort()).toEqual(["ai-engineering", "backend-development", "frontend-development", "full-stack-development"]);
    for (const addition of plannedAdditions) {
      expect(getTrack(addition.proposedSlug), addition.proposedSlug).toBeUndefined();
      expect(addition.coveredTodayBy.every((id) => tracks.some((track) => track.id === id))).toBe(true);
    }
  });

  it("keeps every published track URL from Phase 01A", () => {
    const published = [
      "ai-from-zero", "ai-for-productivity", "ai-for-business-owners", "ai-for-marketing", "martech", "ai-for-finance", "ai-for-sales", "ai-for-hr",
      "ai-for-project-management", "ai-for-data-analysis", "ai-for-content-creators", "javascript", "python", "ai-for-software-engineers", "build-and-launch",
      "automate-your-workflow", "no-code-low-code-automation", "ai-automation-agents", "remote-career-launch", "freelancing-in-tech", "digital-entrepreneurship",
      "personal-branding",
    ];
    expect(tracks.map((track) => track.slug).sort()).toEqual([...published].sort());
    for (const track of tracks) expect(track.id).toBe(track.slug);
  });
});
