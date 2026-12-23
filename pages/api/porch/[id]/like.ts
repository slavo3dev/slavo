import type { NextApiRequest, NextApiResponse } from "next";
import { requireLearner } from "lib/auth/server";
import { cleanUuids } from "lib/porch/public";
import { toggleLike } from "lib/likes/toggle";

/** Toggles the signed-in learner's own like on a Porch update; returns the count and their state. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const learner = await requireLearner(req, res);
  if (!learner) return;

  const [id] = cleanUuids([req.query.id], 1);
  if (!id) return res.status(422).json({ message: "Update id is required." });

  const result = await toggleLike(learner.db, "porch", id);
  if (result.status === "not_found") return res.status(404).json({ message: "Update not found." });
  if (result.status === "error") return res.status(500).json({ message: "Failed to update likes." });
  return res.status(200).json({ likesCount: result.likesCount, likedByMe: result.likedByMe });
}
