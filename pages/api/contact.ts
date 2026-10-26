import type { NextApiRequest, NextApiResponse } from "next";
import { supabasePublic } from "lib/supabase/public";
import { clientKey } from "lib/security/rateLimit";
import { createSharedRateLimiter } from "lib/security/rateLimitStore";
import { parseContact } from "lib/contact/parse";

/**
 * Contact form (Phase 02B.1 fix, report 17 F7). POST only, strictly validated and rate
 * limited. Stored with the anon key, which the database lets insert, length-bounded, and
 * never read. The response never echoes the message or the email back.
 */
const limiter = createSharedRateLimiter("contact", { limit: 5, windowMs: 10 * 60 * 1000 });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed." });
  }

  const limit = await limiter.check(clientKey(req.headers));
  if (!limit.ok) {
    res.setHeader("Retry-After", String(limit.retryAfterSeconds));
    return res.status(429).json({ message: "Too many messages. Please try again later." });
  }

  const contact = parseContact(req.body);
  if (!contact) return res.status(422).json({ message: "Invalid Input" });

  const { error } = await supabasePublic.from("contact_messages").insert([{ ...contact, website: "slavo.io" }]);
  if (error) {
    console.error("Failed to store contact message:", error.code);
    return res.status(500).json({ message: "Oops something went wrong, storing message failed" });
  }
  return res.status(201).json({ message: "Succesfuly Stored" });
}
