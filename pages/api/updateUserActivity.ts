import type { NextApiRequest, NextApiResponse } from "next";
import { requireLearner } from "lib/auth/server";

const asGoal = (value: unknown) => (Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 7 ? (value as number) : undefined);
const asStreak = (value: unknown) => (Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 100_000 ? (value as number) : undefined);

/**
 * Sets the signed-in learner's own weekly goal or longest streak, creating their activity
 * row on first use (this replaces the dashboard's old direct browser insert). The database
 * stamps the owner from the verified token.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "PATCH") {
    res.setHeader("Allow", "PATCH");
    return res.status(405).json({ message: "Method not allowed" });
  }

  const learner = await requireLearner(req, res);
  if (!learner) return;

  const changes: Record<string, number> = {};
  const weeklyGoal = asGoal(req.body?.weekly_goal);
  const longestStreak = asStreak(req.body?.longest_streak);
  if (weeklyGoal !== undefined) changes.weekly_goal = weeklyGoal;
  if (longestStreak !== undefined) changes.longest_streak = longestStreak;
  if (!Object.keys(changes).length) return res.status(422).json({ message: "Nothing to update." });

  const existing = await learner.db.from("user_activity").select("id").order("id", { ascending: true }).limit(1);
  if (existing.error) {
    console.error("Failed to read activity:", existing.error.code);
    return res.status(500).json({ message: "Internal server error" });
  }
  const write = existing.data?.length
    ? learner.db.from("user_activity").update(changes).eq("id", existing.data[0].id).select("weekly_goal, longest_streak")
    : learner.db.from("user_activity").insert([changes]).select("weekly_goal, longest_streak");
  const { data, error } = await write;
  if (error) {
    console.error("Failed to save activity:", error.code);
    return res.status(500).json({ message: "Internal server error" });
  }
  return res.status(200).json(data);
}
