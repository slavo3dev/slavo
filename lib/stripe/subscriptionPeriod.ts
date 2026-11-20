import type Stripe from "stripe";

/**
 * Pure helpers for the Stripe API version in lib/stripe ("2025-08-27.basil"),
 * where the billing period lives on subscription items and an invoice's
 * subscription lives under `parent.subscription_details`.
 */

/** ISO date when the subscription's current paid period ends, or null. */
export function periodEndIso(subscription: Pick<Stripe.Subscription, "items">): string | null {
  const ends = (subscription.items?.data ?? [])
    .map((item) => item.current_period_end)
    .filter((value): value is number => typeof value === "number" && value > 0);
  if (!ends.length) return null;
  return new Date(Math.max(...ends) * 1000).toISOString();
}

/** The subscription ID an invoice belongs to, or null for one-off invoices. */
export function invoiceSubscriptionId(invoice: Pick<Stripe.Invoice, "parent">): string | null {
  const subscription = invoice.parent?.subscription_details?.subscription;
  if (!subscription) return null;
  return typeof subscription === "string" ? subscription : subscription.id;
}

/** Whether a subscription status should keep member access on. */
export function grantsAccess(status: Stripe.Subscription.Status): boolean {
  return status === "active" || status === "trialing";
}

/** Whether a cron request carries the configured secret (fails closed when unset). */
export function isAuthorizedCron(authorization: string | undefined, secret: string | undefined): boolean {
  return !!secret && secret.length >= 16 && authorization === `Bearer ${secret}`;
}

/**
 * The expiry job runs only when explicitly switched on (SUBSCRIPTION_EXPIRY_ENABLED=true).
 * It stays off until `invoice.paid` renewals are verified on production.
 */
export function isExpiryJobEnabled(flag: string | undefined): boolean {
  return flag === "true";
}
