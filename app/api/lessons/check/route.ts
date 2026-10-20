import { errorResponse, okResponse, readGuardedJson } from "lib/learning/assessment/http.server";
import { getLesson } from "lib/learning/content/lessons";
import { checkAnswer, findCheck } from "lib/learning/content/model";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";

/**
 * POST /api/lessons/check: formative feedback for one lesson knowledge check.
 * Answers and explanations stay on the server; the client sends the chosen
 * option and gets feedback for it. Nothing is stored. Body:
 * { lessonId, version, checkId, optionId, attempt }.
 */
export const dynamic = "force-dynamic";

const limiter = createSharedRateLimiter("lesson-check", { limit: 300, windowMs: 10 * 60 * 1000 });
const KEYS = ["lessonId", "version", "checkId", "optionId", "attempt"];
const MAX_BYTES = 512;

export async function POST(request: Request) {
  const read = await readGuardedJson(request, limiter, MAX_BYTES);
  if (!read.ok) return read.response;
  const body = read.body as Record<string, unknown>;
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== KEYS.length || !KEYS.every((key) => key in body)) {
    return errorResponse("INVALID_INPUT", "Invalid request.", 400);
  }
  const { lessonId, version, checkId, optionId, attempt } = body;
  if (![lessonId, version, checkId, optionId].every((value) => typeof value === "string" && value.length > 0 && value.length <= 80) || !Number.isInteger(attempt) || (attempt as number) < 1 || (attempt as number) > 50) {
    return errorResponse("INVALID_INPUT", "Invalid request.", 400);
  }
  const lesson = getLesson(lessonId as string);
  if (!lesson) return errorResponse("NOT_FOUND", "That lesson doesn't exist.", 404);
  if (lesson.version !== version) return errorResponse("LESSON_CHANGED", "This lesson was updated. Reload it to continue.", 409);
  const check = findCheck(lesson, checkId as string);
  const result = check ? checkAnswer(check, optionId as string, attempt as number) : null;
  if (!result) return errorResponse("INVALID_INPUT", "Unknown question or option.", 400);
  return okResponse(result);
}
