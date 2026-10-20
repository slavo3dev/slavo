import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as issue } from "../../app/api/assessments/issue/route";
import { POST as score } from "../../app/api/assessments/score/route";
import { POST as preview } from "../../app/api/plans/preview/route";
import { HANDOFF_TTL_SECONDS, resetEphemeralKeyForTests, signPlacement, verifyPlacement } from "lib/learning/assessment/handoff.server";
import { BANK_VERSION } from "lib/learning/assessment/bank.server";
import type { AssessmentProfile, PlacementResult } from "lib/learning/assessment/types";
import { tracks } from "lib/learning/catalog/tracks";
import { todayInTimeZone } from "lib/learning/curriculum/dates";
import { createMemoryStore, createRedisRestStore, createSharedRateLimiter, type RateLimitStore } from "lib/security/rateLimitStore";

const profile: AssessmentProfile = { profession: "marketing", aiExperience: "use_weekly", technicalExperience: "spreadsheets", codingPreference: "no_code" };
const marketing = tracks.find((track) => track.id === "ai-for-marketing");
if (!marketing) throw new Error("missing track");

const placement = (overrides: Partial<PlacementResult> = {}): PlacementResult => ({
  trackId: "ai-for-marketing",
  blueprintVersion: "ai-for-marketing.bp.1",
  bankVersion: BANK_VERSION,
  seed: 1,
  startingLevel: "building",
  startingLevelLabel: "",
  startingLevelExplanation: "",
  skills: [
    { skillId: "ai.verify-claims", title: "", placement: "review", safety: true, measured: 1, correct: 1, explanation: "" },
    { skillId: "ai.prompt-structure", title: "", placement: "skip", safety: false, measured: 1, correct: 1, explanation: "" },
    { skillId: "mkt.brand-safety", title: "", placement: "learn", safety: true, measured: 1, correct: 0, explanation: "" },
  ],
  safetyTopics: [],
  focus: [],
  items: [],
  proficiency: "not_assessed",
  ...overrides,
});

const sign = (result = placement(), at?: number) => {
  const signed = signPlacement(result, profile, at);
  if ("error" in signed) throw new Error(signed.error);
  return signed.token;
};

/** Re-encodes a token's payload with changes, keeping the old signature (a tampering attempt). */
function tamper(token: string, change: (claims: Record<string, unknown>) => void): string {
  const [payload, signature] = token.split(".");
  const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  change(claims);
  return `${Buffer.from(JSON.stringify(claims)).toString("base64url")}.${signature}`;
}

afterEach(() => {
  vi.unstubAllEnvs();
  resetEphemeralKeyForTests();
});

describe("signed placement handoff", () => {
  it("round-trips a server-computed placement", () => {
    const verified = verifyPlacement(sign(), { trackId: "ai-for-marketing", profile });
    expect(verified.ok).toBe(true);
    if (!verified.ok) return;
    expect(verified.claims.skills).toEqual({ "ai.verify-claims": "review", "ai.prompt-structure": "skip", "mkt.brand-safety": "learn" });
    expect(verified.claims.exp - verified.claims.iat).toBe(HANDOFF_TTL_SECONDS);
  });

  it("rejects tampered, forged and malformed tokens", () => {
    const token = sign();
    const expected = { trackId: "ai-for-marketing", profile };
    expect(verifyPlacement(tamper(token, (claims) => ((claims.skills as Record<string, string>)["mkt.brand-safety"] = "skip")), expected)).toEqual({ ok: false, error: "BAD_SIGNATURE" });
    expect(verifyPlacement(tamper(token, (claims) => (claims.startingLevel = "intermediate")), expected)).toEqual({ ok: false, error: "BAD_SIGNATURE" });
    expect(verifyPlacement(tamper(token, (claims) => (claims.exp = 9_999_999_999)), expected)).toEqual({ ok: false, error: "BAD_SIGNATURE" });
    expect(verifyPlacement(`${token.split(".")[0]}.${"A".repeat(43)}`, expected)).toEqual({ ok: false, error: "BAD_SIGNATURE" });
    for (const bad of ["", "abc", "a.b.c", `${token}!`, 42, null, "x".repeat(3000)]) expect(verifyPlacement(bad, expected).ok).toBe(false);
    // A token signed with a different key (another server, or a forger) fails.
    resetEphemeralKeyForTests();
    expect(verifyPlacement(token, expected)).toEqual({ ok: false, error: "BAD_SIGNATURE" });
  });

  it("rejects expired, incompatible and mismatched results", () => {
    const now = Math.floor(Date.now() / 1000);
    expect(verifyPlacement(sign(placement(), now - HANDOFF_TTL_SECONDS - 1), { trackId: "ai-for-marketing", profile })).toEqual({ ok: false, error: "EXPIRED" });
    expect(verifyPlacement(sign(placement(), now + 3600), { trackId: "ai-for-marketing", profile })).toEqual({ ok: false, error: "EXPIRED" });
    expect(verifyPlacement(sign(placement({ bankVersion: "bank.old" })), { trackId: "ai-for-marketing", profile })).toEqual({ ok: false, error: "INCOMPATIBLE" });
    expect(verifyPlacement(sign(placement({ blueprintVersion: "ai-for-marketing.bp.0" })), { trackId: "ai-for-marketing", profile })).toEqual({ ok: false, error: "INCOMPATIBLE" });
    expect(verifyPlacement(sign(), { trackId: "ai-from-zero", profile })).toEqual({ ok: false, error: "MISMATCH" });
    expect(verifyPlacement(sign(), { trackId: "ai-for-marketing", profile: { ...profile, codingPreference: "already_code" } })).toEqual({ ok: false, error: "MISMATCH" });
  });

  it("never accepts a skipped safety skill, even if it was signed", () => {
    const token = sign(placement({ skills: [{ skillId: "mkt.brand-safety", title: "", placement: "skip", safety: true, measured: 1, correct: 1, explanation: "" }] }));
    expect(verifyPlacement(token, { trackId: "ai-for-marketing", profile })).toEqual({ ok: false, error: "MALFORMED" });
  });

  it("uses the configured secret, and refuses to work in Vercel production without one", () => {
    vi.stubEnv("ASSESSMENT_HANDOFF_SECRET", "s".repeat(40));
    const token = sign();
    expect(verifyPlacement(token, { trackId: "ai-for-marketing", profile }).ok).toBe(true);
    vi.stubEnv("ASSESSMENT_HANDOFF_SECRET", "t".repeat(40));
    expect(verifyPlacement(token, { trackId: "ai-for-marketing", profile })).toEqual({ ok: false, error: "BAD_SIGNATURE" });
    vi.stubEnv("ASSESSMENT_HANDOFF_SECRET", "");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(signPlacement(placement(), profile)).toEqual({ error: "MISSING_SECRET" });
    expect(verifyPlacement(token, { trackId: "ai-for-marketing", profile })).toEqual({ ok: false, error: "MISSING_SECRET" });
  });
});

let ip = 0;
const request = (body: unknown, raw?: string) =>
  new Request("http://localhost/api", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `203.0.113.${(ip += 1)}` }, body: raw ?? JSON.stringify(body) });

const settings = (overrides: Record<string, unknown> = {}) => ({
  trackId: "ai-for-marketing",
  roleLevel: "manager",
  objective: "use_ai_in_current_role",
  outcomes: [marketing.outcomes[0]],
  durationMonths: 6,
  dailyMinutes: 30,
  studyDays: ["mon", "tue", "wed", "thu", "fri"],
  startDate: todayInTimeZone("Europe/Belgrade"),
  timeZone: "Europe/Belgrade",
  scope: "full",
  ...overrides,
});

describe("plan preview Route Handler", () => {
  it("generates a plan only from a placement the server scored and signed", async () => {
    const issued = (await (await issue(request({ trackId: "ai-for-marketing", profile }))).json()).data;
    const answers = issued.items.map((item: { id: string; options: { id: string }[] }) => ({ itemId: item.id, optionId: item.options[0].id }));
    const scored = (await (await score(request({ trackId: issued.trackId, blueprintVersion: issued.blueprintVersion, bankVersion: issued.bankVersion, seed: issued.seed, profile, answers }))).json()).data;

    const response = await preview(request({ handoff: scored.handoff.token, profile, plan: settings() }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const text = await response.text();
    expect(text).not.toMatch(/answerKey|"feedback"/);
    const { data } = JSON.parse(text);
    expect(data.fits).toBe(true);
    expect(data.plan.months).toHaveLength(6);
    expect(data.plan.versions.assessment).toEqual({ blueprint: issued.blueprintVersion, bank: issued.bankVersion });
    // Same token, new schedule: regenerated without retaking the check.
    const regenerated = (await (await preview(request({ handoff: scored.handoff.token, profile, plan: settings({ dailyMinutes: 60, studyDays: ["sat", "sun"] }) }))).json()).data;
    // Legacy requests send minutes per day; 60 maps to a 45-minute session (no microlearning day exceeds 45).
    expect(regenerated.plan.time.weeklyMinutes).toBe(90);
    expect(regenerated.plan.session.minutes).toBe(45);
  });

  it("rejects tampered, expired, mismatched and client-made placements", async () => {
    const token = sign();
    expect((await preview(request({ handoff: tamper(token, (claims) => (claims.startingLevel = "intermediate")), profile, plan: settings() }))).status).toBe(400);
    expect((await preview(request({ handoff: sign(placement(), Math.floor(Date.now() / 1000) - HANDOFF_TTL_SECONDS - 5), profile, plan: settings() }))).status).toBe(410);
    expect((await preview(request({ handoff: token, profile: { ...profile, profession: "sales" }, plan: settings() }))).status).toBe(409);
    expect((await preview(request({ handoff: sign(placement({ bankVersion: "bank.old" })), profile, plan: settings() }))).status).toBe(409);
    // A placement or score sent alongside the token is an unexpected field.
    expect((await preview(request({ handoff: token, profile, plan: settings(), placement: { skills: {} } }))).status).toBe(400);
    expect((await preview(request({ handoff: token, profile, plan: { ...settings(), startingLevel: "intermediate" } }))).status).toBe(400);
    expect((await preview(request({ profile, plan: settings() }))).status).toBe(400);
    expect((await preview(request(null, JSON.stringify({ handoff: token, profile, plan: settings(), pad: "x".repeat(7000) })))).status).toBe(413);
    // The token is valid; bad settings are still rejected.
    expect((await preview(request({ handoff: token, profile, plan: settings({ durationMonths: 4 }) }))).status).toBe(400);
    expect((await preview(request({ handoff: token, profile, plan: settings({ startDate: "2020-01-01" }) }))).status).toBe(400);
    const ok = await preview(request({ handoff: token, profile, plan: settings() }));
    expect(ok.status).toBe(200);
  });

  it("returns options instead of a plan when the schedule is too small", async () => {
    const { data } = await (await preview(request({ handoff: sign(), profile, plan: settings({ durationMonths: 3, dailyMinutes: 15, studyDays: ["sat"] }) }))).json();
    expect(data.fits).toBe(false);
    expect(data.noFit.options.length).toBeGreaterThan(0);
    expect(data.plan).toBeUndefined();
  });
});

describe("shared rate-limit store", () => {
  it("limits per key with the in-memory store", async () => {
    const limiter = createSharedRateLimiter("test-memory", { limit: 2, windowMs: 60_000 }, { primary: createMemoryStore() });
    expect((await limiter.check("a")).ok).toBe(true);
    expect((await limiter.check("a")).ok).toBe(true);
    expect(await limiter.check("a")).toMatchObject({ ok: false });
    expect((await limiter.check("b")).ok).toBe(true);
  });

  it("talks to a Redis REST store with hashed keys, and reads the window from its TTL", async () => {
    const calls: { url: string; body: string; auth: string }[] = [];
    let count = 0;
    const fetchImpl = async (url: string, init: RequestInit) => {
      calls.push({ url, body: String(init.body), auth: String((init.headers as Record<string, string>).Authorization) });
      count += 1;
      return new Response(JSON.stringify([{ result: count === 1 ? "OK" : null }, { result: count }, { result: 42_000 }]), { status: 200 });
    };
    const store = createRedisRestStore({ url: "https://kv.example.test/", token: "secret-token", fetchImpl });
    const limiter = createSharedRateLimiter("test-redis", { limit: 1, windowMs: 60_000 }, { primary: store });
    expect(await limiter.check("198.51.100.7")).toEqual({ ok: true, remaining: 0 });
    expect(await limiter.check("198.51.100.7")).toEqual({ ok: false, retryAfterSeconds: 42 });
    expect(calls[0].url).toBe("https://kv.example.test/pipeline");
    expect(calls[0].auth).toBe("Bearer secret-token");
    expect(calls[0].body).not.toContain("198.51.100.7");
    const commands = JSON.parse(calls[0].body);
    expect(commands.map((command: string[]) => command[0])).toEqual(["SET", "INCR", "PTTL"]);
    expect(commands[0]).toEqual([commands[0][0], commands[0][1], "0", "PX", "60000", "NX"]);
    expect(commands[0][1]).toMatch(/^rl:test-redis:[A-Za-z0-9_-]{32}$/);
  });

  it("falls back to memory when the shared store fails", async () => {
    const failing: RateLimitStore = { consume: async () => Promise.reject(new Error("down")) };
    const limiter = createSharedRateLimiter("test-fallback", { limit: 1, windowMs: 60_000 }, { primary: failing, fallback: createMemoryStore() });
    expect((await limiter.check("k")).ok).toBe(true);
    expect((await limiter.check("k")).ok).toBe(false);
  });
});
