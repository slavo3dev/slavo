import { NextApiRequest, NextApiResponse } from "next";
import supabase from "@/lib/supabase";
import { requireUser } from "lib/auth/server";

/** The signed-in user's weekly goal, longest streak and Porch post dates. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ message: "Method not allowed" });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  try {
    const [activity, learning] = await Promise.all([
      supabase.from("user_activity").select("weekly_goal, longest_streak").eq("user_email", user.email).maybeSingle(),
      supabase.from("porch").select("created_at").eq("email", user.email).order("created_at", { ascending: true }),
    ]);
    if (activity.error) throw activity.error;
    if (learning.error) throw learning.error;
    return res.status(200).json({ userActivityData: activity.data, learningData: learning.data });
  } catch (error) {
    console.error("API Error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}
