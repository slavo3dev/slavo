import "server-only";
import { createSharedRateLimiter, type RateLimitResult } from "lib/security/rateLimitStore";

/**
 * Per signed-in learner: a short burst limit and an hourly cap on AI Mentor answers. Shared by
 * /api/answerByAi (/mentor) and the workspace overlay (/api/v1/me/ai-mentor/messages), so the
 * overlay adds no budget of its own. Shared across instances when a Redis-compatible store is
 * configured, otherwise per instance (lib/security/rateLimitStore.ts).
 */
export const MENTOR_BURST = { limit: 5, windowMs: 60 * 1000 };
export const MENTOR_HOURLY = { limit: 30, windowMs: 60 * 60 * 1000 };

const burstLimiter = createSharedRateLimiter("mentor-burst", MENTOR_BURST);
const hourlyLimiter = createSharedRateLimiter("mentor-hourly", MENTOR_HOURLY);

export async function checkMentorBudget(userId: string): Promise<RateLimitResult> {
  const burst = await burstLimiter.check(userId);
  return burst.ok ? hourlyLimiter.check(userId) : burst;
}
