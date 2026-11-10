import { NextApiRequest, NextApiResponse } from "next";
import supabase from "@/lib/supabase";
import { requireUser } from "lib/auth/server";

const asGoal = (value: unknown) => (Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 7 ? (value as number) : undefined);
const asStreak = (value: unknown) => (Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 100_000 ? (value as number) : undefined);

/** Updates the signed-in user's own weekly goal or longest streak. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "PATCH") {
    res.setHeader("Allow", "PATCH");
    return res.status(405).json({ message: "Method not allowed" });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  const changes: Record<string, number> = {};
  const weeklyGoal = asGoal(req.body?.weekly_goal);
  const longestStreak = asStreak(req.body?.longest_streak);
  if (weeklyGoal !== undefined) changes.weekly_goal = weeklyGoal;
  if (longestStreak !== undefined) changes.longest_streak = longestStreak;
  if (!Object.keys(changes).length) return res.status(422).json({ message: "Nothing to update." });

  try {
    const { data, error } = await supabase.from("user_activity").update(changes).eq("user_email", user.email).select("weekly_goal, longest_streak");
    if (error) throw error;
    return res.status(200).json(data);
  } catch (error) {
    console.error("API Error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}
