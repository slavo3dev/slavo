import { NextApiRequest, NextApiResponse } from "next";
import supabaseAdmin from "@/lib/supabase/supabaseAdmin";
import { requireUser } from "lib/auth/server";

const NOTIFICATION_COLUMNS = "id, type, source_id, message, is_read, created_at";

/** Older rows embed the actor's email in `message`; show a neutral text instead. */
function publicMessage(type: string | null, message: string | null) {
  if (type === "porch_comment") return "A community member commented on your Porch update.";
  return message ?? "";
}

/**
 * The signed-in user's latest notifications. The recipient comes from the
 * verified session; the old `?email=` parameter is ignored. Actor emails are
 * never returned.
 */
const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  const { data, error } = await supabaseAdmin
    .from("notifications")
    .select(NOTIFICATION_COLUMNS)
    .eq("recipient_email", user.email)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    console.error("Failed to fetch notifications:", error.message);
    return res.status(500).json({ message: "Failed to fetch notifications." });
  }

  return res.status(200).json((data ?? []).map((row) => ({ ...row, message: publicMessage(row.type, row.message) })));
};

export default handler;
