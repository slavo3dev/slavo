import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import type { NextApiRequest, NextApiResponse } from "next";

/**
 * The AI Mentor route on the openai v7 client and gpt-6-luna (2026-12-22). OpenAI itself is
 * mocked: no network call, no key, no cost. The mock returns what v4+ returns, the completion
 * object itself (v3 wrapped it in an HTTP response under `.data`).
 */
const create = vi.fn();
const constructed: unknown[] = [];

vi.mock("openai", () => ({
  default: class {
    chat = { completions: { create } };
    constructor(options: unknown) {
      constructed.push(options);
    }
  },
}));
vi.mock("lib/auth/server", () => ({ requireUser: async () => ({ id: `user-${Math.random()}`, email: "learner@example.test" }) }));

const route = await import("../../pages/api/answerByAi");
const handler = route.default;
const mentor = await import("lib/ai/mentor.server");

function call(body: unknown, method = "POST") {
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    setHeader() {
      return this;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(value: unknown) {
      this.body = value;
      return this;
    },
  };
  return Promise.resolve(handler({ method, body } as unknown as NextApiRequest, res as unknown as NextApiResponse)).then(() => res);
}

describe("AI Mentor on openai v7", () => {
  let logged: unknown[][];
  beforeEach(() => {
    create.mockReset();
    constructed.length = 0;
    vi.unstubAllEnvs();
    logged = [];
    vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      logged.push(args);
    });
    vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => {
      logged.push(args);
    });
  });

  it("asks chat.completions.create and returns the answer from choices", async () => {
    create.mockResolvedValue({ choices: [{ message: { role: "assistant", content: "Start with one small project." } }] });
    const res = await call({ questionInput: "How do I learn AI?", persona: "ari" });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ answer: "Start with one small project." });
    expect(constructed).toEqual([{ apiKey: process.env.OPENAI_API_KEY, timeout: 25_000, maxRetries: 1 }]);
    const request = create.mock.calls[0][0];
    expect(request).toEqual(
      expect.objectContaining({ model: "gpt-6-luna", reasoning_effort: "low", max_completion_tokens: 4000 }),
    );
    // The overall deadline travels with the request.
    expect(create.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    // Reasoning model: no sampling parameter and no legacy output cap.
    expect(request).not.toHaveProperty("temperature");
    expect(request).not.toHaveProperty("max_tokens");
    expect(request.messages[0]).toMatchObject({ role: "system" });
    expect(request.messages[0].content).toContain("Slavo.io AI Mentor");
    expect(request.messages[1].content).toContain("How do I learn AI?");
  });

  it("says so when no answer comes back", async () => {
    create.mockResolvedValue({ choices: [] });
    expect((await call({ questionInput: "Hello?" })).body).toEqual({ answer: "No answer returned." });
  });

  it("says so when only reasoning came back and the visible answer is empty", async () => {
    create.mockResolvedValue({ choices: [{ finish_reason: "length", message: { role: "assistant", content: "" } }] });
    expect((await call({ questionInput: "Hello?" })).body).toEqual({ answer: "No answer returned." });
  });

  it("marks an answer that hit the output cap", async () => {
    create.mockResolvedValue({ choices: [{ finish_reason: "length", message: { role: "assistant", content: "Step 1" } }] });
    expect(((await call({ questionInput: "Hello?" })).body as { answer: string }).answer).toBe(
      "Step 1\n\n_This answer was cut short. Ask a narrower question for the rest._",
    );
  });

  it("answers with an apology, and logs neither the key, the question nor the provider message", async () => {
    class AuthenticationError extends Error {
      status = 401;
    }
    create.mockRejectedValue(new AuthenticationError("401 Incorrect API key provided: sk-abc***xyz"));
    const res = await call({ questionInput: "My secret project question" });
    expect(res.statusCode).toBe(200);
    expect(String((res.body as { answer: string }).answer)).toMatch(/^Sorry — the mentor service had an error/);
    expect(JSON.stringify(res.body)).not.toContain("Incorrect API key");
    expect(logged).toEqual([["AI Mentor request failed:", { errorClass: "AuthenticationError", status: 401 }]]);
    const text = JSON.stringify(logged);
    for (const secret of ["sk-abc", "Incorrect API key", "My secret project question"]) expect(text).not.toContain(secret);
  });

  it("uses OPENAI_MODEL when it names a supported model", async () => {
    vi.stubEnv("OPENAI_MODEL", "gpt-6-sol");
    create.mockResolvedValue({ choices: [{ message: { role: "assistant", content: "ok" } }] });
    await call({ questionInput: "Hello?" });
    expect(create.mock.calls[0][0].model).toBe("gpt-6-sol");
  });

  it("refuses an unsupported OPENAI_MODEL without calling OpenAI", async () => {
    vi.stubEnv("OPENAI_MODEL", "gpt-3.5-turbo");
    const res = await call({ questionInput: "Hello?" });
    expect(String((res.body as { answer: string }).answer)).toMatch(/^Sorry — the mentor service had an error/);
    expect(create).not.toHaveBeenCalled();
    expect(constructed).toEqual([]);
    expect(logged).toEqual([["AI Mentor: OPENAI_MODEL is not a supported model."]]);
  });

  it("never calls OpenAI for an empty or oversized question, or a GET", async () => {
    await call({ questionInput: "   " });
    await call({ questionInput: "x".repeat(4001) });
    expect((await call({}, "GET")).statusCode).toBe(405);
    expect(create).not.toHaveBeenCalled();
  });
});

describe("AI Mentor model configuration", () => {
  const { resolveMentorConfig, mentorFailureLog, mentorClientOptions } = mentor;

  it("defaults to gpt-6-luna when OPENAI_MODEL is unset or blank", () => {
    expect(resolveMentorConfig({})).toEqual({ ok: true, model: "gpt-6-luna" });
    expect(resolveMentorConfig({ OPENAI_MODEL: "  " })).toEqual({ ok: true, model: "gpt-6-luna" });
  });

  it("accepts only models whose parameters were checked, trimming whitespace", () => {
    expect(resolveMentorConfig({ OPENAI_MODEL: " gpt-6-luna " })).toEqual({ ok: true, model: "gpt-6-luna" });
    expect(resolveMentorConfig({ OPENAI_MODEL: "gpt-6-sol" })).toEqual({ ok: true, model: "gpt-6-sol" });
    for (const model of ["gpt-3.5-turbo", "GPT-6-LUNA", "gpt-6-luna-2026", "gpt-4o", "o3"]) {
      expect(resolveMentorConfig({ OPENAI_MODEL: model })).toEqual({ ok: false, reason: "UNSUPPORTED_MODEL" });
    }
  });

  it("bounds each request: timeout, one retry, and an overall deadline inside the route's limit", () => {
    expect(mentorClientOptions("k")).toEqual({ apiKey: "k", timeout: 25_000, maxRetries: 1 });
    expect(route.config.maxDuration).toBe(mentor.MAX_DURATION_SECONDS);
    // Retry-After can ask for up to 60 s between attempts; only the overall deadline bounds the call.
    expect(mentor.OVERALL_DEADLINE_MS).toBeGreaterThan(mentor.REQUEST_TIMEOUT_MS);
    expect(mentor.OVERALL_DEADLINE_MS + 5_000).toBeLessThanOrEqual(mentor.MAX_DURATION_SECONDS * 1000);
  });

  it("logs only an error's class and status", () => {
    expect(mentorFailureLog(Object.assign(new TypeError("boom sk-123"), { status: 500 }))).toEqual({ errorClass: "TypeError", status: 500 });
    expect(mentorFailureLog("text sk-123")).toEqual({ errorClass: "unknown", status: null });
    expect(mentorFailureLog(null)).toEqual({ errorClass: "unknown", status: null });
  });

  it("keeps the model setting server-only", () => {
    expect(readFileSync("lib/ai/mentor.server.ts", "utf8")).toMatch(/^import "server-only";/);
    expect(readFileSync("pages/api/answerByAi.ts", "utf8")).not.toMatch(/NEXT_PUBLIC_OPENAI/);
  });
});
