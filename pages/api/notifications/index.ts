import type { NextApiRequest, NextApiResponse } from "next";
import { requireLearner } from "lib/auth/server";

const NOTIFICATION_COLUMNS = "id, type, source_id, message, is_read, created_at";

/** Older rows embed the actor's email in `message`; show a neutral text instead. */
function publicMessage(type: string | null, message: string | null) {
  if (type === "porch_comment") return "A community member commented on your Porch update.";
  return message ?? "";
}

/**
 * The signed-in learner's latest notifications, read with their own database client: RLS
 * returns only rows addressed to them. Actor details are never returned.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const learner = await requireLearner(req, res);
  if (!learner) return;

  const { data, error } = await learner.db.from("notifications").select(NOTIFICATION_COLUMNS).order("created_at", { ascending: false }).limit(20);
  if (error) {
    console.error("Failed to fetch notifications:", error.code);
    return res.status(500).json({ message: "Failed to fetch notifications." });
  }

  return res.status(200).json((data ?? []).map((row) => ({ ...row, message: publicMessage(row.type, row.message) })));
}
