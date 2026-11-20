import { buffer } from "micro";
import type { NextApiRequest, NextApiResponse } from "next";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import supabaseAdmin from "@/lib/supabase/supabaseAdmin";
import { handleStripeEvent, type BillingProfile, type WebhookDeps } from "@/lib/stripe/webhookSync";

export const config = {
  api: {
    bodyParser: false,
  },
};

/**
 * Stripe webhook. Every event is signature-verified against STRIPE_WEBHOOK_SECRET; an unsigned
 * or tampered request gets 400 and changes nothing. Profile writes use the server-only service
 * role. The logic (lib/stripe/webhookSync.ts) re-reads each subscription from Stripe, so
 * duplicate, late and out-of-order deliveries are safe to process and to resend.
 * Logs carry the event type and outcome only: no ids, emails or amounts.
 */
const BILLING_COLUMNS = "id, subscription_id, is_subscribed, interval";

const deps: WebhookDeps = {
  retrieveSubscription: (id) => stripe.subscriptions.retrieve(id),
  async profileById(id) {
    const { data, error } = await supabaseAdmin.from("profile").select(BILLING_COLUMNS).eq("id", id).maybeSingle();
    if (error) throw new Error(`profile lookup failed (${error.code})`);
    return (data as BillingProfile | null) ?? null;
  },
  async profileByCustomer(customerId) {
    const { data, error } = await supabaseAdmin.from("profile").select(BILLING_COLUMNS).eq("stripe_customer", customerId).limit(2);
    if (error) throw new Error(`profile lookup failed (${error.code})`);
    if ((data?.length ?? 0) > 1) throw new Error("more than one profile for a Stripe customer");
    return (data?.[0] as BillingProfile | undefined) ?? null;
  },
  async updateProfile(id, patch) {
    const { error } = await supabaseAdmin.from("profile").update(patch).eq("id", id);
    if (error) throw new Error(`profile update failed (${error.code})`);
  },
};

const webhookHandler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end("Method Not Allowed");
  }
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    // Not 400: Stripe should keep retrying until the deployment is configured.
    console.error("Stripe webhook: STRIPE_WEBHOOK_SECRET is not configured");
    return res.status(500).end("Webhook not configured");
  }

  const signature = req.headers["stripe-signature"];
  let event: Stripe.Event;
  try {
    const body = await buffer(req);
    event = stripe.webhooks.constructEvent(body, typeof signature === "string" ? signature : "", secret);
  } catch {
    console.error("Stripe webhook: signature verification failed");
    return res.status(400).end("Webhook signature verification failed");
  }

  try {
    const outcome = await handleStripeEvent(event, deps);
    if (outcome.status !== 200) console.error(`Stripe webhook ${event.type}: ${outcome.result}`);
    return res.status(outcome.status).end(outcome.status === 200 ? "ok" : outcome.result);
  } catch (err) {
    // Stripe retries non-2xx answers, with backoff, for up to three days.
    // Our own errors carry only a fixed text and a database code; Stripe's may quote ids.
    const message = err instanceof Error && /^(profile|more than one)/.test(err.message) ? err.message : (err as Error)?.name;
    console.error(`Stripe webhook ${event.type} failed: ${message}`);
    return res.status(500).end("Webhook processing failed");
  }
};

export default webhookHandler;
