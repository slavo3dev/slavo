import { NextApiRequest, NextApiResponse } from "next";
import { stripe } from "@/lib/stripe";
import supabaseAdmin from "@/lib/supabase/supabaseAdmin";
import { requireUser } from "lib/auth/server";

/**
 * Schedules cancellation of the signed-in user's own subscription.
 * The user comes from the verified session; a `userId` in the body is ignored.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  const { data: profile, error } = await supabaseAdmin.from("profile").select("subscription_id").eq("id", user.id).maybeSingle();
  if (error || !profile?.subscription_id) {
    return res.status(404).json({ error: "Subscription not found" });
  }

  try {
    await stripe.subscriptions.update(profile.subscription_id, { cancel_at_period_end: true });
    return res.status(200).json({ message: "Subscription cancellation scheduled" });
  } catch (err) {
    console.error("Stripe cancel error:", (err as Error).message);
    return res.status(500).json({ error: "Cancellation failed" });
  }
}
