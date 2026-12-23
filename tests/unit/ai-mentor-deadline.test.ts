import { describe, expect, it } from "vitest";
import OpenAI from "openai";
import { MAX_RETRIES, mentorRequestOptions } from "lib/ai/mentor.server";

/**
 * The AI Mentor's retry policy on the REAL openai SDK, with a fake fetch: no network, no key,
 * no cost. Checks what the SDK actually does with our settings, not what we expect it to.
 */
const body = { model: "gpt-6-luna", messages: [{ role: "user" as const, content: "Hi" }] };
const ok = () =>
  new Response(JSON.stringify({ id: "c", object: "chat.completion", created: 0, model: "gpt-6-luna", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "Hello" } }] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
const fail = (status: number, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ error: { message: "Incorrect API key provided: sk-abc***xyz", type: "x" } }), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

function client(responses: Array<() => Response>) {
  let calls = 0;
  const fetch = async () => (responses[Math.min(calls++, responses.length - 1)])();
  const openai = new OpenAI({ apiKey: "test-key", fetch, timeout: 25_000, maxRetries: MAX_RETRIES });
  return { openai, calls: () => calls };
}

describe("AI Mentor retry policy on the real SDK", () => {
  it("retries a server error once, then answers", async () => {
    const c = client([() => fail(500), ok]);
    const res = await c.openai.chat.completions.create(body, mentorRequestOptions(5_000));
    expect(res.choices[0].message.content).toBe("Hello");
    expect(c.calls()).toBe(2);
  });

  it("gives up after one retry", async () => {
    const c = client([() => fail(503), () => fail(503), ok]);
    await expect(c.openai.chat.completions.create(body, mentorRequestOptions(5_000))).rejects.toMatchObject({ status: 503 });
    expect(c.calls()).toBe(2);
  });

  it("never retries a request OpenAI refused (400, 401, 403, 404)", async () => {
    for (const status of [400, 401, 403, 404]) {
      const c = client([() => fail(status), ok]);
      await expect(c.openai.chat.completions.create(body, mentorRequestOptions(5_000))).rejects.toMatchObject({ status });
      expect(c.calls()).toBe(1);
    }
  });

  it("stops at the overall deadline even when Retry-After asks for 60 seconds", async () => {
    const c = client([() => fail(429, { "retry-after": "60" }), ok]);
    const started = Date.now();
    await expect(c.openai.chat.completions.create(body, mentorRequestOptions(300))).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(c.calls()).toBe(1);
  });
});
