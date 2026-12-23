import type { NextApiRequest, NextApiResponse } from "next";
import { requireLearner } from "lib/auth/server";
import { cleanUuids } from "lib/porch/public";
import { likedIds } from "lib/likes/toggle";

const MAX_IDS = 500;

/**
 * Viewer-specific Porch state for the signed-in learner: which of the given updates are
 * theirs, which they liked, and their learning-day count. Read with the learner's own
 * database client; nothing about other people is returned.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const learner = await requireLearner(req, res);
  if (!learner) return;

  const ids = cleanUuids(req.body?.ids, MAX_IDS);
  const [mine, liked] = await Promise.all([learner.db.rpc("my_porch_posts"), likedIds(learner.db, "porch", ids)]);
  if (mine.error || !liked) {
    console.error("Failed to load Porch viewer state:", mine.error?.code ?? "likes");
    return res.status(500).json({ message: "Failed to load your Porch state." });
  }

  const own = new Set(((mine.data ?? []) as { new_id: string }[]).map((row) => String(row.new_id)));
  const items: Record<string, { isMine: boolean; likedByMe: boolean }> = {};
  for (const id of ids.map(String)) items[id] = { isMine: own.has(id), likedByMe: liked.has(id) };
  return res.status(200).json({ learningDays: own.size, items });
}
