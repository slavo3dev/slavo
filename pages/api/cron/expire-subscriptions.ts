import type { NextApiRequest, NextApiResponse } from "next";
import { Resend } from "resend";
import supabaseAdmin from "@/lib/supabase/supabaseAdmin";
import { isAuthorizedCron, isExpiryJobEnabled } from "@/lib/stripe/subscriptionPeriod";

const FROM_EMAIL = "Slavo.io <no-reply@slavo.io>";

/**
 * Turns off access whose paid period has ended, and emails the member.
 * Requires `Authorization: Bearer $CRON_SECRET` (the header Vercel Cron sends
 * when CRON_SECRET is set). Without a configured secret it refuses to run.
 *
 * DISABLED until renewal handling is verified on production (AGENTS.md §4): it does nothing
 * unless SUBSCRIPTION_EXPIRY_ENABLED is exactly "true", and no Vercel cron schedules it
 * (there is no vercel.json). A paid subscriber must never be switched off by a missed renewal.
 */
const expireSubscriptions = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") return res.status(405).end("Method not allowed");
  if (!isAuthorizedCron(req.headers.authorization, process.env.CRON_SECRET)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (!isExpiryJobEnabled(process.env.SUBSCRIPTION_EXPIRY_ENABLED)) {
    return res.status(503).json({ error: "The subscription expiry job is disabled." });
  }

  const now = new Date().toISOString();
  const { data: expiredUsers, error: fetchError } = await supabaseAdmin
    .from("profile")
    .select("id, email, interval")
    .eq("is_subscribed", true)
    .not("interval", "is", null)
    .neq("interval", "unlimited")
    .lt("interval", now);

  if (fetchError) {
    console.error("Failed to fetch expired users:", fetchError.message);
    return res.status(500).json({ error: "Failed to fetch expired users" });
  }
  if (!expiredUsers?.length) return res.status(200).json({ message: "No expired subscriptions" });

  const ids = expiredUsers.map((user) => user.id);
  const { error: updateError } = await supabaseAdmin.from("profile").update({ is_subscribed: false, interval: null }).in("id", ids);
  if (updateError) {
    console.error("Failed to update expired subscriptions:", updateError.message);
    return res.status(500).json({ error: "Failed to update users" });
  }

  const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
  let sent = 0;
  for (const user of expiredUsers) {
    if (!resend || !user.email) continue;
    try {
      await resend.emails.send({
        from: FROM_EMAIL,
        to: user.email,
        subject: "Your Slavo.io subscription has ended",
        html: `<p>Hi,</p><p>Your Slavo.io subscription has ended.</p><p>You can renew any time: <a href="https://slavo.io/programs">slavo.io/programs</a></p><p>Thank you,<br/>The Slavo.io team</p>`,
      });
      sent += 1;
    } catch (emailError) {
      console.error("Failed to send expiration email:", (emailError as Error).message);
    }
  }

  return res.status(200).json({ message: `Expired ${ids.length} subscriptions; sent ${sent} emails.` });
};

export default expireSubscriptions;
