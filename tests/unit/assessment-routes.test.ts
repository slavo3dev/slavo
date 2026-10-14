import { describe, expect, it } from "vitest";
import { POST as issue } from "../../app/api/assessments/issue/route";
import { POST as score } from "../../app/api/assessments/score/route";

const profile = { profession: "marketing", aiExperience: "use_weekly", technicalExperience: "spreadsheets", codingPreference: "no_code" };
let ip = 0;
/** Each test uses its own client address so the per-address limits don't interfere. */
const request = (body: unknown, init: { contentType?: string; address?: string; raw?: string } = {}) =>
  new Request("http://localhost/api", {
    method: "POST",
    headers: { "content-type": init.contentType ?? "application/json", "x-forwarded-for": init.address ?? `192.0.2.${(ip += 1)}` },
    body: init.raw ?? JSON.stringify(body),
  });

describe("assessment Route Handlers", () => {
  it("issues questions without answer keys and scores them on the server", async () => {
    const issued = await issue(request({ trackId: "ai-for-marketing", profile }));
    expect(issued.status).toBe(200);
    expect(issued.headers.get("cache-control")).toBe("no-store");
    const text = await issued.text();
    expect(text).not.toMatch(/answerKey|feedback|skillIds/);
    const { data } = JSON.parse(text);
    expect(data.items.length).toBeGreaterThanOrEqual(6);
    expect(data.items.length).toBeLessThanOrEqual(9);

    const answers = data.items.map((item: { id: string; options: { id: string }[] }) => ({ itemId: item.id, optionId: item.options[0].id }));
    const body = { trackId: data.trackId, blueprintVersion: data.blueprintVersion, bankVersion: data.bankVersion, seed: data.seed, profile, answers };
    const scored = await score(request(body));
    expect(scored.status).toBe(200);
    const { placement, handoff } = (await scored.json()).data;
    expect(placement.skills.length).toBeGreaterThan(0);
    expect(placement.proficiency).toBe("not_assessed");
    expect(handoff.token).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    expect(Date.parse(handoff.expiresAt)).toBeGreaterThan(Date.now());

    const tampered = await score(request({ ...body, answers: [...answers.slice(1), answers[1]] }));
    expect(tampered.status).toBe(400);
    const withScore = await score(request({ ...body, score: 7 }));
    expect(withScore.status).toBe(400);
  });

  it("rejects non-JSON, malformed and oversized bodies", async () => {
    expect((await issue(request(null, { contentType: "text/plain", raw: "hi" }))).status).toBe(415);
    expect((await issue(request(null, { raw: "{not json" }))).status).toBe(400);
    expect((await issue(request(null, { raw: JSON.stringify({ trackId: "ai-from-zero", profile, pad: "x".repeat(5000) }) }))).status).toBe(413);
    expect((await issue(request({ trackId: "ai-for-finance", profile }))).status).toBe(404);
    expect((await issue(request({ trackId: "ai-from-zero", profile: { ...profile, codingPreference: "lots" } }))).status).toBe(400);
  });

  it("rate limits each client address", async () => {
    const address = "198.51.100.99";
    const statuses: number[] = [];
    for (let index = 0; index < 32; index += 1) statuses.push((await issue(request({ trackId: "ai-from-zero", profile }, { address }))).status);
    expect(statuses.slice(0, 30).every((status) => status === 200)).toBe(true);
    expect(statuses.slice(30)).toEqual([429, 429]);
    const limited = await issue(request({ trackId: "ai-from-zero", profile }, { address }));
    expect(limited.headers.get("retry-after")).toMatch(/^\d+$/);
  });
});
