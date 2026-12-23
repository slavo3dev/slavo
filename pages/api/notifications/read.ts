import type { NextApiRequest, NextApiResponse } from "next";
import { requireLearner } from "lib/auth/server";
import { cleanUuids } from "lib/porch/public";

/** Marks one of the signed-in learner's own notifications as read (RLS: recipients only; others answer 404). */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "PATCH") {
    res.setHeader("Allow", "PATCH");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const learner = await requireLearner(req, res);
  if (!learner) return;

  const [id] = cleanUuids([req.body?.id], 1);
  if (!id) return res.status(400).json({ message: "Notification id is required." });

  const { data, error } = await learner.db.from("notifications").update({ is_read: true }).eq("id", id).select("id, is_read");
  if (error) {
    console.error("Failed to mark notification as read:", error.code);
    return res.status(500).json({ message: "Failed to mark notification as read." });
  }
  if (!data?.length) return res.status(404).json({ message: "Notification not found." });

  return res.status(200).json({ message: "Notification marked as read.", payload: data[0] });
}
