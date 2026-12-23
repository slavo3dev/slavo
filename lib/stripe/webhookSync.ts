import type Stripe from "stripe";
import { grantsAccess, invoiceSubscriptionId, periodEndIso } from "./subscriptionPeriod";

/**
 * Stripe webhook logic (Phase 02B.2 Part A, final stabilization). Pure apart from the injected
 * dependencies, so it is unit-tested without the network.
 *
 * Idempotency and ordering: a subscription event never trusts the state in its own payload.
 * It reads the subscription's CURRENT state from Stripe and writes that to the profile. So
 * delivering an event twice, late or out of order (as when failed events are resent after the
 * 22 Dec outage) converges on Stripe's present state:
 *   - a resent `invoice.paid` for a subscription that has since been cancelled grants nothing;
 *   - a cancellation only clears the profile if that subscription is the profile's current one,
 *     so an old subscription ending can't switch off a newer one or a one-time purchase.
 * Checkout completions are final in Stripe (a completed session doesn't change), so their
 * payload is used, but access is granted only once the payment is actually paid.
 */

export interface BillingProfile {
  id: string;
  subscription_id: string | null;
  is_subscribed: boolean | null;
  interval: string | null;
}

export type ProfilePatch = Partial<{
  is_subscribed: boolean;
  stripe_customer: string | null;
  subscription_id: string | null;
  interval: string | null;
  cancel_at: string | null;
  cancel_at_period_end: boolean | null;
}>;

export interface WebhookDeps {
  retrieveSubscription(id: string): Promise<Stripe.Subscription>;
  profileById(id: string): Promise<BillingProfile | null>;
  profileByCustomer(customerId: string): Promise<BillingProfile | null>;
  /** Throws on failure, so the webhook answers 500 and Stripe retries. */
  updateProfile(id: string, patch: ProfilePatch): Promise<void>;
}

export interface WebhookOutcome {
  status: 200 | 400 | 404;
  /** Short, data-free description for logs and tests. */
  result: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Subscription events that are handled by re-reading the subscription. */
export const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed",
]);

export const customerIdOf = (customer: string | Stripe.Customer | Stripe.DeletedCustomer | null | undefined) =>
  !customer ? null : typeof customer === "string" ? customer : customer.id;

const isoOrNull = (seconds: number | null | undefined) => (seconds ? new Date(seconds * 1000).toISOString() : null);

/**
 * What a profile should look like given a subscription's current state, or null for no change.
 *   - active / trialing: access on, paid until the current period end;
 *   - past_due / paused / incomplete: no change to access (it lasts until the paid period ends;
 *     the expiry job, once enabled, ends it), cancellation fields kept current;
 *   - canceled / unpaid / incomplete_expired: access off, but only when this subscription is
 *     the profile's current one.
 */
export function subscriptionPatch(subscription: Stripe.Subscription, profile: BillingProfile): ProfilePatch | null {
  const cancelFields = {
    cancel_at: isoOrNull(subscription.cancel_at),
    cancel_at_period_end: subscription.cancel_at_period_end ?? null,
  };
  if (grantsAccess(subscription.status)) {
    return { is_subscribed: true, subscription_id: subscription.id, interval: periodEndIso(subscription), ...cancelFields };
  }
  const isCurrent = profile.subscription_id === subscription.id;
  if (subscription.status === "canceled" || subscription.status === "unpaid" || subscription.status === "incomplete_expired") {
    return isCurrent ? { is_subscribed: false, subscription_id: null, interval: null, cancel_at: null, cancel_at_period_end: null } : null;
  }
  return isCurrent ? cancelFields : null;
}

function subscriptionIdOf(event: Stripe.Event): string | null {
  if (event.type.startsWith("invoice.")) return invoiceSubscriptionId(event.data.object as Stripe.Invoice);
  const object = event.data.object as { id?: string; object?: string };
  return object.object === "subscription" && object.id ? object.id : null;
}

function customerOfEvent(event: Stripe.Event): string | null {
  return customerIdOf((event.data.object as { customer?: string | Stripe.Customer | null }).customer);
}

export async function handleStripeEvent(event: Stripe.Event, deps: WebhookDeps): Promise<WebhookOutcome> {
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId = session.metadata?.userId || session.client_reference_id;
    if (!userId || !UUID.test(userId)) return { status: 400, result: "checkout without a valid user id" };
    if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
      return { status: 200, result: "checkout not paid yet; nothing granted" };
    }
    const profile = await deps.profileById(userId);
    if (!profile) return { status: 404, result: "no profile for checkout user" };

    const stripeCustomer = customerIdOf(session.customer);
    const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id ?? null;
    if (!subscriptionId) {
      // One-time purchase: lifetime access.
      await deps.updateProfile(profile.id, { is_subscribed: true, stripe_customer: stripeCustomer, subscription_id: null, interval: "unlimited", cancel_at: null, cancel_at_period_end: null });
      return { status: 200, result: "one-time purchase recorded" };
    }
    const subscription = await deps.retrieveSubscription(subscriptionId);
    const patch = subscriptionPatch(subscription, profile);
    await deps.updateProfile(profile.id, { stripe_customer: stripeCustomer, ...(patch ?? {}) });
    return { status: 200, result: patch?.is_subscribed ? "subscription started" : "checkout recorded; subscription not active" };
  }

  if (SUBSCRIPTION_EVENTS.has(event.type)) {
    const subscriptionId = subscriptionIdOf(event);
    if (!subscriptionId) return { status: 200, result: "not a subscription event; ignored" };
    const customerId = customerOfEvent(event);
    const profile = customerId ? await deps.profileByCustomer(customerId) : null;
    if (!profile) return { status: 404, result: "no profile for Stripe customer" };
    const subscription = await deps.retrieveSubscription(subscriptionId);
    const patch = subscriptionPatch(subscription, profile);
    if (!patch) return { status: 200, result: `subscription ${subscription.status}; not the current one, no change` };
    await deps.updateProfile(profile.id, patch);
    return { status: 200, result: `synced: ${subscription.status}` };
  }

  return { status: 200, result: "event type ignored" };
}
