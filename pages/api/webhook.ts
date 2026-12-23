import { buffer } from "micro";
import type { NextApiRequest, NextApiResponse } from "next";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import supabaseAdmin from "@/lib/supabase/supabaseAdmin";
import { grantsAccess, invoiceSubscriptionId, periodEndIso } from "@/lib/stripe/subscriptionPeriod";

export const config = {
  api: {
    bodyParser: false,
  },
};

/**
 * Stripe webhook. Every event is signature-verified. Profile writes use the
 * server-only service role, so they don't depend on the public key being
 * allowed to update `profile`.
 *
 * Renewal fix (Phase 01A): `invoice.paid` now extends `interval` to the new
 * period end. Before, `interval` was only set at checkout, so the expiry cron
 * switched paying subscribers off after their first period.
 */
async function profileIdForCustomer(customerId: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin.from("profile").select("id").eq("stripe_customer", customerId).maybeSingle();
  if (error) console.error("Profile lookup failed:", error.message);
  return data?.id ?? null;
}

const customerIdOf = (customer: string | Stripe.Customer | Stripe.DeletedCustomer | null) =>
  !customer ? null : typeof customer === "string" ? customer : customer.id;

const webhookHandler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "POST") return res.status(405).end("Method Not Allowed");

  const buf = await buffer(req);
  const sig = req.headers["stripe-signature"] as string;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(buf.toString(), sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    console.error("Webhook signature verification failed:", (err as Error).message);
    return res.status(400).send("Webhook signature verification failed");
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId || session.client_reference_id;
      if (!userId) {
        console.error("Checkout session without a user id:", session.id);
        return res.status(400).send("Missing userId");
      }

      const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id ?? null;
      let interval: string | null = "unlimited"; // one-time payment
      if (subscriptionId) {
        try {
          interval = periodEndIso(await stripe.subscriptions.retrieve(subscriptionId));
        } catch (err) {
          console.error("Failed to read subscription period:", (err as Error).message);
          interval = null;
        }
      }

      const { error } = await supabaseAdmin
        .from("profile")
        .update({ is_subscribed: true, stripe_customer: customerIdOf(session.customer), subscription_id: subscriptionId, interval })
        .eq("id", userId);
      if (error) {
        console.error("Profile update failed:", error.message);
        return res.status(500).send("Profile update failed");
      }
      break;
    }

    case "invoice.paid": {
      const invoice = event.data.object as Stripe.Invoice;
      const subscriptionId = invoiceSubscriptionId(invoice);
      const customerId = customerIdOf(invoice.customer);
      if (!subscriptionId || !customerId) break; // not a subscription invoice

      const profileId = await profileIdForCustomer(customerId);
      if (!profileId) {
        console.error("No profile for Stripe customer on invoice.paid");
        return res.status(404).end();
      }

      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      const { error } = await supabaseAdmin
        .from("profile")
        .update({ is_subscribed: true, subscription_id: subscriptionId, interval: periodEndIso(subscription) })
        .eq("id", profileId);
      if (error) {
        console.error("Renewal update failed:", error.message);
        return res.status(500).send("Update failed");
      }
      break;
    }

    case "invoice.payment_failed": {
      // Stripe retries failed renewals. Access is kept until the paid period
      // ends (`interval`); the subscription ending or the expiry cron removes it.
      console.warn("Invoice payment failed; access stays until the paid period ends.");
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = customerIdOf(subscription.customer);
      const profileId = customerId ? await profileIdForCustomer(customerId) : null;
      if (!profileId) {
        console.error("No profile for Stripe customer on subscription.deleted");
        return res.status(404).end();
      }
      const { error } = await supabaseAdmin
        .from("profile")
        .update({ is_subscribed: false, subscription_id: null, interval: null })
        .eq("id", profileId);
      if (error) {
        console.error("Deactivation failed:", error.message);
        return res.status(500).send("Update failed");
      }
      break;
    }

    case "customer.subscription.updated": {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = customerIdOf(subscription.customer);
      const profileId = customerId ? await profileIdForCustomer(customerId) : null;
      if (!profileId) {
        console.error("No profile for Stripe customer on subscription.updated");
        return res.status(404).end();
      }
      const periodEnd = periodEndIso(subscription);
      const { error } = await supabaseAdmin
        .from("profile")
        .update({
          cancel_at: subscription.cancel_at ? new Date(subscription.cancel_at * 1000) : null,
          cancel_at_period_end: subscription.cancel_at_period_end,
          ...(grantsAccess(subscription.status) && periodEnd ? { interval: periodEnd } : {}),
        })
        .eq("id", profileId);
      if (error) {
        console.error("Subscription update failed:", error.message);
        return res.status(500).send("Update failed");
      }
      break;
    }

    default:
      break;
  }

  return res.status(200).end();
};

export default webhookHandler;
