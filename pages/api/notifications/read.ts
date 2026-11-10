import { NextApiRequest, NextApiResponse } from "next";
import supabaseAdmin from "@/lib/supabase/supabaseAdmin";
import { requireUser } from "lib/auth/server";

/** Marks one of the signed-in user's own notifications as read. */
const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "PATCH") {
    res.setHeader("Allow", "PATCH");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  const id = req.body?.id;
  if (!id || (typeof id !== "string" && typeof id !== "number")) {
    return res.status(400).json({ message: "Notification id is required." });
  }

  const { data, error } = await supabaseAdmin
    .from("notifications")
    .update({ is_read: true })
    .eq("id", id)
    .eq("recipient_email", user.email)
    .select("id, is_read");

  if (error) {
    console.error("Failed to mark notification as read:", error.message);
    return res.status(500).json({ message: "Failed to mark notification as read." });
  }
  if (!data?.length) return res.status(404).json({ message: "Notification not found." });

  return res.status(200).json({ message: "Notification marked as read.", payload: data[0] });
};

export default handler;
