import "server-only";
import OpenAI from "openai";

/**
 * AI Mentor provider settings (OpenAI). Server-only: the key and model never reach a browser.
 *
 * The model comes from OPENAI_MODEL and must be one whose Chat Completions parameters we have
 * checked (SUPPORTED_MODELS). gpt-6-luna is a reasoning model, so the request:
 * - sends no `temperature` (reasoning models don't promise to accept non-default sampling);
 * - caps output with `max_completion_tokens`, which counts reasoning tokens too (`max_tokens`
 *   is the legacy parameter that reasoning models reject);
 * - sets `reasoning_effort` low, because mentor answers are advice, not long proofs.
 * Adding a model here means checking those three points against its model page first.
 */

export const DEFAULT_MENTOR_MODEL = "gpt-6-luna";

export const SUPPORTED_MODELS = ["gpt-6-luna", "gpt-6-sol"] as const;
export type MentorModel = (typeof SUPPORTED_MODELS)[number];

/** Visible answer plus reasoning. A long answer with code fits; a runaway one is cut off. */
export const MAX_COMPLETION_TOKENS = 4000;
export const REASONING_EFFORT = "low" as const;

/** Per attempt. */
export const REQUEST_TIMEOUT_MS = 25_000;
/**
 * One retry. The SDK retries only connection errors, timeouts (408), 409, 429 and 5xx; it never
 * retries 400/401/403/404. Between attempts it waits its backoff (0.5–8 s) or what the server's
 * Retry-After asks, up to 60 s. A chat completion has no side effect besides cost, so one repeat
 * is safe; more would hold the learner and spend more.
 */
export const MAX_RETRIES = 1;
/**
 * The whole call, every attempt and every wait between them, stops here. Without it a 429 with
 * Retry-After: 60 would make the worst case 25 + 60 + 25 s, past the route's limit.
 */
export const OVERALL_DEADLINE_MS = 50_000;
/** The route's function limit on Vercel: the overall deadline plus sign-in, rate limit and reply. */
export const MAX_DURATION_SECONDS = 60;

export type MentorConfig = { ok: true; model: MentorModel } | { ok: false; reason: "UNSUPPORTED_MODEL" };

/** Reads OPENAI_MODEL. Unset or blank means the default; anything unknown is a configuration error, not a guess. */
export function resolveMentorConfig(env: Record<string, string | undefined> = process.env): MentorConfig {
  const raw = env.OPENAI_MODEL?.trim();
  if (!raw) return { ok: true, model: DEFAULT_MENTOR_MODEL };
  return (SUPPORTED_MODELS as readonly string[]).includes(raw)
    ? { ok: true, model: raw as MentorModel }
    : { ok: false, reason: "UNSUPPORTED_MODEL" };
}

export function mentorClientOptions(apiKey: string | undefined) {
  return { apiKey, timeout: REQUEST_TIMEOUT_MS, maxRetries: MAX_RETRIES };
}

/** Per-request options: the overall deadline, which also cuts short a wait before a retry. */
export function mentorRequestOptions(deadlineMs: number = OVERALL_DEADLINE_MS) {
  return { signal: AbortSignal.timeout(deadlineMs) };
}

/**
 * What may be logged about a failure: the error's class name and HTTP status. Never the message
 * (OpenAI's 401 message quotes part of the key), the question, the answer or the request.
 */
export function mentorFailureLog(error: unknown): { errorClass: string; status: number | null } {
  const errorClass =
    error && typeof error === "object" && typeof (error as { constructor?: { name?: unknown } }).constructor?.name === "string"
      ? String((error as { constructor: { name: string } }).constructor.name).slice(0, 60)
      : "unknown";
  const status = error && typeof error === "object" && typeof (error as { status?: unknown }).status === "number"
    ? (error as { status: number }).status
    : null;
  return { errorClass, status };
}

export type MentorChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type MentorCompletion =
  | { ok: true; answer: string; cutShort: boolean }
  | { ok: false; reason: "UNSUPPORTED_MODEL" | "NO_ANSWER" | "PROVIDER_ERROR" };

/**
 * One chat completion with the configured model, output cap, reasoning effort, per-attempt
 * timeout, retry and overall deadline. Used by the workspace AI Learning Mentor (B7). Failures
 * are logged as class and status only.
 */
export async function mentorCompletion(messages: MentorChatMessage[], env: Record<string, string | undefined> = process.env): Promise<MentorCompletion> {
  const config = resolveMentorConfig(env);
  if (!config.ok) {
    console.error("AI Mentor: OPENAI_MODEL is not a supported model.");
    return { ok: false, reason: "UNSUPPORTED_MODEL" };
  }
  try {
    const client = new OpenAI(mentorClientOptions(env.OPENAI_API_KEY));
    const response = await client.chat.completions.create(
      { model: config.model, reasoning_effort: REASONING_EFFORT, max_completion_tokens: MAX_COMPLETION_TOKENS, messages },
      mentorRequestOptions(),
    );
    const choice = response.choices[0];
    const content = choice?.message?.content;
    if (typeof content !== "string" || !content.trim()) return { ok: false, reason: "NO_ANSWER" };
    return { ok: true, answer: content, cutShort: choice.finish_reason === "length" };
  } catch (error) {
    console.error("AI Mentor request failed:", mentorFailureLog(error));
    return { ok: false, reason: "PROVIDER_ERROR" };
  }
}
