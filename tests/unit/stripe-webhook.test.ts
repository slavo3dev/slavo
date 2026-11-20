import { existsSync, readFileSync } from "node:fs";
import Stripe from "stripe";
import { describe, expect, it } from "vitest";
import { handleStripeEvent, subscriptionPatch, type BillingProfile, type ProfilePatch, type WebhookDeps } from "../../lib/stripe/webhookSync";
import { isExpiryJobEnabled } from "../../lib/stripe/subscriptionPeriod";

/**
 * Stripe webhook (Phase 02B.2 Part A, final stabilization): signature checks, idempotency,
 * out-of-order delivery, renewals and cancellations. Synthetic ids only; no network.
 */
const USER = "11111111-1111-4111-8111-111111111111";
const PERIOD_END = 1_798_761_600; // 2027-01-01T00:00:00Z
const NEXT_PERIOD_END = 1_801_440_000; // 2027-02-01T00:00:00Z

const subscription = (id: string, status: Stripe.Subscription.Status, end = PERIOD_END, extra: Partial<Stripe.Subscription> = {}) =>
  ({ id, object: "subscription", status, customer: "cus_synthetic", cancel_at: null, cancel_at_period_end: false, items: { data: [{ current_period_end: end }] }, ...extra }) as unknown as Stripe.Subscription;

const event = (type: string, object: Record<string, unknown>) => ({ id: `evt_${type}`, type, data: { object } }) as unknown as Stripe.Event;
const invoicePaid = (subscriptionId: string) => event("invoice.paid", { object: "invoice", customer: "cus_synthetic", parent: { subscription_details: { subscription: subscriptionId } } });
const subEvent = (type: string, id: string) => event(type, { object: "subscription", id, customer: "cus_synthetic" });

/** An in-memory profile and a fake Stripe whose subscriptions can change between deliveries. */
function world(initial: Partial<BillingProfile> = {}) {
  const profile = { id: USER, subscription_id: null, is_subscribed: false, interval: null, ...initial } as BillingProfile & Record<string, unknown>;
  const stripeSubs = new Map<string, Stripe.Subscription>();
  const updates: ProfilePatch[] = [];
  const deps: WebhookDeps = {
    retrieveSubscription: async (id) => {
      const found = stripeSubs.get(id);
      if (!found) throw new Error("No such subscription");
      return found;
    },
    profileById: async (id) => (id === USER ? profile : null),
    profileByCustomer: async (customer) => (customer === "cus_synthetic" ? profile : null),
    updateProfile: async (_id, patch) => {
      updates.push(patch);
      Object.assign(profile, patch);
    },
  };
  return { profile, stripeSubs, updates, deps };
}

describe("Stripe webhook signature", () => {
  const stripe = new Stripe("sk_test_synthetic");
  const secret = "whsec_synthetic_test_secret";
  const payload = JSON.stringify({ id: "evt_1", type: "invoice.paid", data: { object: {} } });

  it("accepts a correctly signed payload", () => {
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
    expect(stripe.webhooks.constructEvent(payload, header, secret).id).toBe("evt_1");
  });

  it("rejects a wrong secret, a tampered body, a missing header and an old timestamp", () => {
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
    expect(() => stripe.webhooks.constructEvent(payload, header, "whsec_other")).toThrow();
    expect(() => stripe.webhooks.constructEvent(payload.replace("evt_1", "evt_2"), header, secret)).toThrow();
    expect(() => stripe.webhooks.constructEvent(payload, "", secret)).toThrow();
    const old = stripe.webhooks.generateTestHeaderString({ payload, secret, timestamp: Math.floor(Date.now() / 1000) - 3600 });
    expect(() => stripe.webhooks.constructEvent(payload, old, secret)).toThrow();
  });

  it("the route refuses before processing: 405 for GET, 500 without a secret, 400 on a bad signature", () => {
    const source = readFileSync("pages/api/webhook.ts", "utf8");
    expect(source).toMatch(/req\.method !== "POST"[\s\S]*405/);
    expect(source).toMatch(/if \(!secret\)[\s\S]*status\(500\)/);
    expect(source).toMatch(/constructEvent\([\s\S]*catch[\s\S]*status\(400\)/);
    // Signature check happens before any handling.
    expect(source.indexOf("constructEvent")).toBeLessThan(source.indexOf("handleStripeEvent(event"));
  });
});

describe("subscriptionPatch", () => {
  const profile = (subscription_id: string | null): BillingProfile => ({ id: USER, subscription_id, is_subscribed: true, interval: null });

  it("grants access while active or trialing, paid until the period end", () => {
    for (const status of ["active", "trialing"] as const) {
      expect(subscriptionPatch(subscription("sub_a", status), profile(null))).toMatchObject({ is_subscribed: true, subscription_id: "sub_a", interval: "2027-01-01T00:00:00.000Z" });
    }
  });

  it("revokes only the profile's current subscription", () => {
    expect(subscriptionPatch(subscription("sub_a", "canceled"), profile("sub_a"))).toMatchObject({ is_subscribed: false, subscription_id: null, interval: null });
    expect(subscriptionPatch(subscription("sub_old", "canceled"), profile("sub_new"))).toBeNull();
    expect(subscriptionPatch(subscription("sub_a", "canceled"), profile(null))).toBeNull(); // e.g. a lifetime purchase
  });

  it("keeps access through past_due (until the paid period ends), updating only cancellation fields", () => {
    const patch = subscriptionPatch(subscription("sub_a", "past_due", PERIOD_END, { cancel_at: PERIOD_END, cancel_at_period_end: true } as never), profile("sub_a"));
    expect(patch).toEqual({ cancel_at: "2027-01-01T00:00:00.000Z", cancel_at_period_end: true });
  });
});

describe("handleStripeEvent", () => {
  const checkout = (extra: Record<string, unknown>) => event("checkout.session.completed", { object: "checkout.session", metadata: { userId: USER }, customer: "cus_synthetic", payment_status: "paid", ...extra });

  it("starts a subscription on a paid checkout and records the customer", async () => {
    const w = world();
    w.stripeSubs.set("sub_a", subscription("sub_a", "active"));
    expect((await handleStripeEvent(checkout({ subscription: "sub_a" }), w.deps)).status).toBe(200);
    expect(w.profile).toMatchObject({ is_subscribed: true, stripe_customer: "cus_synthetic", subscription_id: "sub_a", interval: "2027-01-01T00:00:00.000Z" });
  });

  it("records a one-time purchase as lifetime access", async () => {
    const w = world();
    await handleStripeEvent(checkout({ subscription: null }), w.deps);
    expect(w.profile).toMatchObject({ is_subscribed: true, interval: "unlimited", subscription_id: null });
  });

  it("grants nothing for an unpaid checkout, and refuses a missing or malformed user id", async () => {
    const w = world();
    expect((await handleStripeEvent(checkout({ payment_status: "unpaid", subscription: "sub_a" }), w.deps)).status).toBe(200);
    expect(w.updates).toHaveLength(0);
    expect((await handleStripeEvent(checkout({ metadata: {}, client_reference_id: null }), w.deps)).status).toBe(400);
    expect((await handleStripeEvent(checkout({ metadata: { userId: "not-a-uuid" } }), w.deps)).status).toBe(400);
    expect((await handleStripeEvent(checkout({ metadata: { userId: "22222222-2222-4222-8222-222222222222" } }), w.deps)).status).toBe(404);
  });

  it("extends access on a renewal (invoice.paid)", async () => {
    const w = world({ subscription_id: "sub_a", is_subscribed: true, interval: "2027-01-01T00:00:00.000Z" });
    w.stripeSubs.set("sub_a", subscription("sub_a", "active", NEXT_PERIOD_END));
    expect(await handleStripeEvent(invoicePaid("sub_a"), w.deps)).toEqual({ status: 200, result: "synced: active" });
    expect(w.profile.interval).toBe("2027-02-01T00:00:00.000Z");
  });

  it("is idempotent: the same event twice gives the same profile", async () => {
    const w = world({ subscription_id: "sub_a", is_subscribed: true });
    w.stripeSubs.set("sub_a", subscription("sub_a", "active", NEXT_PERIOD_END));
    await handleStripeEvent(invoicePaid("sub_a"), w.deps);
    const once = { ...w.profile };
    await handleStripeEvent(invoicePaid("sub_a"), w.deps);
    expect(w.profile).toEqual(once);
  });

  it("is order-safe: a resent invoice.paid after cancellation grants nothing", async () => {
    const w = world({ subscription_id: "sub_a", is_subscribed: true });
    w.stripeSubs.set("sub_a", subscription("sub_a", "canceled"));
    await handleStripeEvent(subEvent("customer.subscription.deleted", "sub_a"), w.deps);
    expect(w.profile).toMatchObject({ is_subscribed: false, subscription_id: null });
    // The 22 Dec failures are resent oldest first: the old invoice.paid arrives last.
    await handleStripeEvent(invoicePaid("sub_a"), w.deps);
    expect(w.profile).toMatchObject({ is_subscribed: false, subscription_id: null, interval: null });
  });

  it("an old subscription ending doesn't switch off a newer one", async () => {
    const w = world({ subscription_id: "sub_new", is_subscribed: true, interval: "2027-01-01T00:00:00.000Z" });
    w.stripeSubs.set("sub_old", subscription("sub_old", "canceled"));
    expect((await handleStripeEvent(subEvent("customer.subscription.deleted", "sub_old"), w.deps)).status).toBe(200);
    expect(w.profile).toMatchObject({ is_subscribed: true, subscription_id: "sub_new" });
  });

  it("records a scheduled cancellation, keeping access until the period end", async () => {
    const w = world({ subscription_id: "sub_a", is_subscribed: true });
    w.stripeSubs.set("sub_a", subscription("sub_a", "active", PERIOD_END, { cancel_at: PERIOD_END, cancel_at_period_end: true } as never));
    await handleStripeEvent(subEvent("customer.subscription.updated", "sub_a"), w.deps);
    expect(w.profile).toMatchObject({ is_subscribed: true, cancel_at_period_end: true, cancel_at: "2027-01-01T00:00:00.000Z" });
  });

  it("answers 404 for an unknown customer, ignores one-off invoices and other events", async () => {
    const w = world();
    const unknown = event("invoice.paid", { object: "invoice", customer: "cus_unknown", parent: { subscription_details: { subscription: "sub_a" } } });
    expect((await handleStripeEvent(unknown, w.deps)).status).toBe(404);
    expect((await handleStripeEvent(event("invoice.paid", { object: "invoice", customer: "cus_synthetic", parent: null }), w.deps)).status).toBe(200);
    expect((await handleStripeEvent(event("charge.refunded", { object: "charge" }), w.deps)).status).toBe(200);
    expect(w.updates).toHaveLength(0);
  });

  it("propagates Stripe and database failures, so the route answers 500 and Stripe retries", async () => {
    const w = world({ subscription_id: "sub_missing", is_subscribed: true });
    await expect(handleStripeEvent(invoicePaid("sub_missing"), w.deps)).rejects.toThrow();
  });
});

describe("subscription expiry job", () => {
  it("is off unless explicitly enabled", () => {
    expect(isExpiryJobEnabled(undefined)).toBe(false);
    expect(isExpiryJobEnabled("")).toBe(false);
    expect(isExpiryJobEnabled("1")).toBe(false);
    expect(isExpiryJobEnabled("TRUE")).toBe(false);
    expect(isExpiryJobEnabled("true")).toBe(true);
  });

  it("is not scheduled by any Vercel cron", () => {
    if (!existsSync("vercel.json")) return;
    const crons = (JSON.parse(readFileSync("vercel.json", "utf8")).crons ?? []) as { path: string }[];
    expect(crons.some((cron) => cron.path.includes("expire-subscriptions"))).toBe(false);
  });

  it("checks the flag in the route, after authorization", () => {
    const source = readFileSync("pages/api/cron/expire-subscriptions.ts", "utf8");
    expect(source.indexOf("isAuthorizedCron(")).toBeLessThan(source.indexOf("isExpiryJobEnabled(process.env"));
    expect(source.indexOf("isExpiryJobEnabled(process.env")).toBeLessThan(source.indexOf('.from("profile")'));
  });
});
