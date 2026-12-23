import type { NextApiRequest, NextApiResponse } from "next";
import { requireLearner } from "lib/auth/server";
import { cleanIds } from "lib/porch/public";
import { likedIds } from "lib/likes/toggle";

const MAX_IDS = 500;

/** Which of the given Free Resources entries the signed-in learner liked. Nothing about other people is returned. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const learner = await requireLearner(req, res);
  if (!learner) return;

  const ids = cleanIds(req.body?.ids, MAX_IDS);
  const liked = await likedIds(learner.db, "source", ids);
  if (!liked) return res.status(500).json({ message: "Failed to load your likes." });

  const items: Record<string, { likedByMe: boolean }> = {};
  for (const id of ids.map(String)) items[id] = { likedByMe: liked.has(id) };
  return res.status(200).json({ items });
}
