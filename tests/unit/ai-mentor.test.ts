import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextApiRequest, NextApiResponse } from "next";

/**
 * The AI Mentor route on the openai v7 client (upgraded from v3, 2026-12-22). OpenAI itself
 * is mocked: no network call, no key, no cost. The mock returns what v4+ returns, the
 * completion object itself (v3 wrapped it in an HTTP response under `.data`).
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

const { default: handler } = await import("../../pages/api/answerByAi");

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
  beforeEach(() => {
    create.mockReset();
    constructed.length = 0;
  });

  it("asks chat.completions.create and returns the answer from choices", async () => {
    create.mockResolvedValue({ choices: [{ message: { role: "assistant", content: "Start with one small project." } }] });
    const res = await call({ questionInput: "How do I learn AI?", persona: "ari" });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ answer: "Start with one small project." });
    expect(constructed).toEqual([{ apiKey: process.env.OPENAI_API_KEY }]);
    const request = create.mock.calls[0][0];
    expect(request).toMatchObject({ model: "gpt-3.5-turbo", temperature: 0.2 });
    expect(request.messages[0]).toMatchObject({ role: "system" });
    expect(request.messages[0].content).toContain("Slavo.io AI Mentor");
    expect(request.messages[1].content).toContain("How do I learn AI?");
  });

  it("says so when no answer comes back", async () => {
    create.mockResolvedValue({ choices: [] });
    expect((await call({ questionInput: "Hello?" })).body).toEqual({ answer: "No answer returned." });
  });

  it("answers with an apology, not an error page, when OpenAI fails", async () => {
    create.mockRejectedValue(new Error("401 Incorrect API key provided"));
    const res = await call({ questionInput: "Hello?" });
    expect(res.statusCode).toBe(200);
    expect(String((res.body as { answer: string }).answer)).toMatch(/^Sorry — the mentor service had an error/);
    expect(JSON.stringify(res.body)).not.toContain("Incorrect API key");
  });

  it("never calls OpenAI for an empty or oversized question, or a GET", async () => {
    await call({ questionInput: "   " });
    await call({ questionInput: "x".repeat(4001) });
    expect((await call({}, "GET")).statusCode).toBe(405);
    expect(create).not.toHaveBeenCalled();
  });
});
