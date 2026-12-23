import type { NextApiRequest, NextApiResponse } from "next";
import { requireLearner } from "lib/auth/server";

/** The signed-in learner's weekly goal, longest streak and Porch post dates (their own rows only, under RLS). */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ message: "Method not allowed" });
  }

  const learner = await requireLearner(req, res);
  if (!learner) return;

  const [activity, posts] = await Promise.all([
    learner.db.from("user_activity").select("weekly_goal, longest_streak").order("id", { ascending: true }).limit(1),
    learner.db.rpc("my_porch_posts"),
  ]);
  if (activity.error || posts.error) {
    console.error("Failed to load activity:", activity.error?.code ?? posts.error?.code);
    return res.status(500).json({ message: "Internal server error" });
  }
  const learningData = ((posts.data ?? []) as { created_at: string }[]).map(({ created_at }) => ({ created_at }));
  return res.status(200).json({ userActivityData: activity.data?.[0] ?? null, learningData });
}
