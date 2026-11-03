import type { NextApiRequest, NextApiResponse } from "next";
import { requireLearner } from "lib/auth/server";
import { cleanUuids, cleanText, PORCH_PUBLIC_COLUMNS, PORCH_PUBLIC_VIEW, PORCH_TEXT_MAX, PORCH_WRITE_COLUMNS, toPublicPorch } from "lib/porch/public";
import { likedIds } from "lib/likes/toggle";

/**
 * Edits the text of a Porch update. The learner's own database client does the update, so
 * RLS allows it only on their own posts; anyone else's post answers 404.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "PATCH") {
    res.setHeader("Allow", "PATCH");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const learner = await requireLearner(req, res);
  if (!learner) return;

  const [id] = cleanUuids([req.query.id], 1);
  const text = cleanText(req.body?.text, PORCH_TEXT_MAX);
  if (!id || !text) {
    return res.status(422).json({ message: `Write an update of up to ${PORCH_TEXT_MAX} characters.` });
  }

  const updated = await learner.db.from("porch").update({ text }).eq("new_id", id).select(PORCH_WRITE_COLUMNS);
  if (updated.error) {
    console.error("Failed to update Porch update:", updated.error.code);
    return res.status(500).json({ message: "Failed to update." });
  }
  if (!updated.data?.length) return res.status(404).json({ message: "Update not found." });
  const { data, error } = await learner.db.from(PORCH_PUBLIC_VIEW).select(PORCH_PUBLIC_COLUMNS).eq("new_id", id);
  if (error || !data?.[0]) {
    console.error("Failed to read the updated Porch update:", error?.code);
    return res.status(500).json({ message: "Saved; refresh to see it." });
  }

  const liked = await likedIds(learner.db, "porch", [id]);
  return res.status(200).json(toPublicPorch(data[0], { mine: true, liked: Boolean(liked?.has(String(id))) }));
}
