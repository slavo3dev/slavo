import { describe, expect, it } from "vitest";
import { getTrack, type Track } from "../../lib/learning/catalog";
import { recommendationRules, recommendTrack } from "../../lib/learning/catalog/recommend";
import { codingConflict, emptyAnswers, previewOwnerChange, firstIncompleteStep, STEPS, stepErrors, toAssessmentProfile, withTrack, type OnboardingAnswers } from "../../lib/learning/onboarding/answers";
import { CAREER_OBJECTIVES, CODING_PREFERENCES } from "../../lib/learning/onboarding/options";
import { addMonthsIso, estimateSchedule, parseIsoDate, startDateBounds } from "../../lib/learning/onboarding/schedule";
import { createRateLimiter, clientKey } from "../../lib/security/rateLimit";
import { professions } from "../../lib/learning/catalog";

const trackOf = (slug: string): Track => {
  const track = getTrack(slug);
  if (!track) throw new Error(`missing ${slug}`);
  return track;
};
const marketing = trackOf("ai-for-marketing");
const zero = trackOf("ai-from-zero");
const bounds = { min: "2026-12-18", max: "2027-03-18" };

function complete(track: Track): OnboardingAnswers {
  return {
    ...withTrack(emptyAnswers(null, bounds.min), track),
    profession: "marketing",
    roleLevel: "mid",
    objective: "use_ai_in_current_role",
    outcomes: [track.outcomes[0]],
    aiExperience: "tried_chat_tools",
    technicalExperience: "spreadsheets",
    codingPreference: "no_code",
    durationMonths: track.durationsMonths[0],
    studyDays: ["mon", "wed", "fri"],
    sessionMinutes: 24,
  };
}

describe("schedule estimates", () => {
  it("calculates weekly and total hours for all four durations", () => {
    const expected = { 3: 20, 6: 39, 9: 59, 12: 78 } as const;
    for (const months of [3, 6, 9, 12] as const) {
      const estimate = estimateSchedule({ durationMonths: months, dailyMinutes: 30, studyDays: ["mon", "wed", "fri"], startDate: "2027-01-04" });
      expect(estimate.weeklyMinutes).toBe(90);
      expect(estimate.weeklyHours).toBe(1.5);
      expect(estimate.totalHours, String(months)).toBe(expected[months]);
      expect(estimate.weeks).toBe(Math.round((months * 52) / 12));
    }
  });

  it("ignores duplicate or unknown days and handles a single day", () => {
    const estimate = estimateSchedule({ durationMonths: 6, dailyMinutes: 120, studyDays: ["sat", "sat", "funday" as never], startDate: "2027-01-01" });
    expect(estimate.studyDaysPerWeek).toBe(1);
    expect(estimate.weeklyHours).toBe(2);
  });

  it("computes end dates, clamping to month ends", () => {
    expect(addMonthsIso("2027-01-31", 3)).toBe("2027-04-30");
    expect(addMonthsIso("2027-11-30", 3)).toBe("2028-02-29");
    expect(addMonthsIso("2027-06-15", 12)).toBe("2028-06-15");
    expect(addMonthsIso("2027-02-30", 3)).toBeNull();
    expect(parseIsoDate("27-1-1")).toBeNull();
    expect(estimateSchedule({ durationMonths: 3, dailyMinutes: 30, studyDays: ["mon"], startDate: "nope" }).endDate).toBeNull();
  });

  it("offers start dates from today to 90 days ahead", () => {
    expect(startDateBounds(new Date(2026, 11, 18))).toEqual({ min: "2026-12-18", max: "2027-03-18" });
  });
});

describe("onboarding steps", () => {
  it("has the nine requested stages (eight answer steps, then the assessment)", () => {
    expect(STEPS).toEqual(["track", "background", "objectives", "experience", "coding", "duration", "schedule", "review"]);
  });

  it("requires every step's answers before continuing", () => {
    const empty = emptyAnswers(null, bounds.min);
    expect(stepErrors("track", empty, undefined)).toHaveProperty("trackId");
    expect(Object.keys(stepErrors("background", empty, marketing))).toEqual(["profession", "roleLevel"]);
    expect(Object.keys(stepErrors("objectives", empty, marketing))).toEqual(["objective", "outcomes"]);
    expect(Object.keys(stepErrors("experience", empty, marketing))).toEqual(["aiExperience", "technicalExperience"]);
    expect(Object.keys(stepErrors("coding", empty, marketing))).toEqual(["codingPreference"]);
    expect(Object.keys(stepErrors("duration", empty, marketing))).toEqual(["durationMonths"]);
    expect(stepErrors("schedule", { ...empty, studyDays: [], startDate: "2026-02-30" }, marketing, bounds)).toMatchObject({ studyDays: expect.any(String), startDate: expect.any(String) });
    expect(stepErrors("schedule", { ...empty, startDate: "2030-01-01" }, marketing, bounds).startDate).toMatch(/90 days/);
    expect(stepErrors("objectives", { ...complete(marketing), outcomes: marketing.outcomes.slice(0, 4) }, marketing).outcomes).toMatch(/up to 3/);
  });

  it("accepts a complete beginner and intermediate learner, for every duration a track offers", () => {
    for (const durationMonths of marketing.durationsMonths) {
      expect(firstIncompleteStep({ ...complete(marketing), durationMonths }, marketing, bounds)).toBeNull();
      expect(firstIncompleteStep({ ...complete(marketing), durationMonths, aiExperience: "use_daily_at_work", technicalExperience: "no_code_tools" }, marketing, bounds)).toBeNull();
    }
    expect(firstIncompleteStep(complete(zero), zero, bounds)).toBeNull();
    expect(stepErrors("duration", { ...complete(zero), durationMonths: 6 }, zero).durationMonths).toMatch(/isn't offered/);
  });

  it("keeps the profile but drops track-specific answers when switching tracks", () => {
    const answers = { ...complete(marketing), durationMonths: 12 as const };
    const switched = withTrack(answers, zero);
    expect(switched.trackId).toBe("ai-from-zero");
    expect(switched.profession).toBe("marketing");
    expect(switched.outcomes).toEqual([]);
    expect(switched.durationMonths).toBe(3); // AI From Zero only offers 3 months.
    expect(withTrack(switched, marketing).durationMonths).toBe(3); // Still offered, so kept.
    expect(withTrack(answers, trackOf("ai-for-productivity")).durationMonths).toBeNull(); // 12 isn't offered; no single default.
  });

  it("explains conflicts between coding preference and the track", () => {
    expect(codingConflict("none", "AI for Marketing", "no_code")).toBeNull();
    expect(codingConflict("none", "AI for Marketing", "want_to_learn_code")?.severity).toBe("info");
    expect(codingConflict("optional", "MarTech", "no_code")?.message).toMatch(/stay hidden/);
    expect(codingConflict("required", "Python", "no_code")?.severity).toBe("blocking");
    expect(codingConflict("required", "Python", "already_code")).toBeNull();
    const python = trackOf("python");
    expect(stepErrors("coding", { ...complete(marketing), codingPreference: "no_code" }, python).codingPreference).toBeDefined();
  });

  it("clears the preview on sign-out or account switch, and keeps it when a guest signs in", () => {
    expect(previewOwnerChange(undefined, "user-a")).toBe("init");
    expect(previewOwnerChange(undefined, null)).toBe("init");
    expect(previewOwnerChange("user-a", "user-a")).toBe("keep");
    expect(previewOwnerChange("user-a", null)).toBe("clear");
    expect(previewOwnerChange("user-a", "user-b")).toBe("clear");
    expect(previewOwnerChange(null, "user-a")).toBe("adopt");
    expect(previewOwnerChange(null, null)).toBe("keep");
  });

  it("sends only four profile fields to the assessment", () => {
    expect(toAssessmentProfile(complete(marketing))).toEqual({ profession: "marketing", aiExperience: "tried_chat_tools", technicalExperience: "spreadsheets", codingPreference: "no_code" });
    expect(toAssessmentProfile(emptyAnswers())).toBeNull();
  });
});

describe("help me choose", () => {
  it("recommends AI for Marketing to a marketer using AI in their role, and it's ready", () => {
    const result = recommendTrack({ objective: "use_ai_in_current_role", codingPreference: "no_code", profession: "marketing" });
    expect(result.track.id).toBe("ai-for-marketing");
    expect(result.assessmentReady).toBe(true);
  });

  it("explains an unready recommendation and offers only related ready checks", () => {
    const finance = recommendTrack({ objective: "use_ai_in_current_role", codingPreference: "open_to_low_code", profession: "finance_accounting" });
    expect(finance.track.id).toBe("ai-for-finance");
    expect(finance.assessmentReady).toBe(false);
    expect(finance.alternatives.map((entry) => entry.track.id)).toEqual(["ai-from-zero"]);

    const developer = recommendTrack({ objective: "move_into_tech", codingPreference: "want_to_learn_code", profession: "career_changer" });
    expect(developer.track.id).toBe("javascript");
    expect(developer.alternatives).toEqual([]);

    const remote = recommendTrack({ objective: "work_remotely", codingPreference: "no_code", profession: "design" });
    expect(remote.track.id).toBe("remote-career-launch");
    expect(remote.alternatives).toEqual([]);
  });

  it("covers every combination deterministically, with real tracks and a reason", () => {
    for (const objective of CAREER_OBJECTIVES)
      for (const codingPreference of CODING_PREFERENCES)
        for (const { id: profession } of professions) {
          const input = { objective, codingPreference, profession };
          const result = recommendTrack(input);
          expect(result).toEqual(recommendTrack(input));
          expect(result.reason.length).toBeGreaterThan(10);
          expect(result.alternatives.every((entry) => entry.track.id !== result.track.id)).toBe(true);
          // Never recommend a coding-required track to someone who doesn't want to code.
          if (codingPreference === "no_code" || codingPreference === "open_to_low_code") expect(result.track.coding.level, JSON.stringify(input)).not.toBe("required");
        }
    expect(recommendationRules.every((rule) => getTrack(rule.trackId))).toBe(true);
    expect(recommendTrack({ objective: "personal_interest", codingPreference: "already_code", profession: "other" }).track.id).toBe("ai-from-zero");
  });
});

describe("rate limiter", () => {
  it("allows up to the limit per window and then reports when to retry", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    expect(limiter.check("a", 0).ok).toBe(true);
    expect(limiter.check("a", 10).ok).toBe(true);
    const blocked = limiter.check("a", 20);
    expect(blocked).toEqual({ ok: false, retryAfterSeconds: 1 });
    expect(limiter.check("b", 20).ok).toBe(true);
    expect(limiter.check("a", 1001).ok).toBe(true);
  });

  it("stays bounded in memory", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, maxKeys: 3 });
    for (const key of ["a", "b", "c", "d", "e"]) expect(limiter.check(key, 0).ok).toBe(true);
  });

  it("keys on the first forwarded address", () => {
    expect(clientKey(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientKey({ "x-real-ip": "198.51.100.2" })).toBe("198.51.100.2");
    expect(clientKey(new Headers())).toBe("unknown");
  });
});
