import { readFileSync } from "node:fs";
import Stripe from "stripe";
import { expect, test } from "@playwright/test";
import { admin, createAccount, deleteAccounts, type Account } from "./helpers";

/**
 * Stripe webhook against Stripe TEST MODE (Phase 02B.2 Part A, final stabilization). Opt-in:
 *   SLAVO_STRIPE_TEST=1 yarn test:integration tests/integration/stripe-test-mode.spec.ts
 *
 * Refuses unless STRIPE_SECRET_KEY is a test key (sk_test_). It creates a test clock, a
 * customer on it with Stripe's test card, and a 1.00 USD monthly subscription, then signs
 * webhook events with STRIPE_WEBHOOK_SECRET and posts them to the local app (which talks to
 * the local database only). The renewal is simulated by advancing the test clock. Deleting
 * the clock at the end removes the customer and subscription; the test product is archived.
 * No real card, customer or charge is involved, and no key is printed.
 */
function dotenv(name: string): string {
  if (process.env[name]) return process.env[name] as string;
  const line = readFileSync(".env", "utf8").split("\n").find((entry) => entry.startsWith(`${name}=`));
  return (line?.slice(name.length + 1) ?? "").trim().replace(/^"|"$/g, "");
}

const enabled = process.env.SLAVO_STRIPE_TEST === "1";
test.skip(!enabled, "Stripe test-mode check is opt-in (SLAVO_STRIPE_TEST=1).");

test("webhook: checkout, renewal, duplicate and out-of-order delivery, cancellation, bad signature", async ({ request }) => {
  test.setTimeout(240_000);
  const key = dotenv("STRIPE_SECRET_KEY");
  const secret = dotenv("STRIPE_WEBHOOK_SECRET");
  if (!key.startsWith("sk_test_")) throw new Error("Refusing: STRIPE_SECRET_KEY is not a test-mode key.");
  if (!secret.startsWith("whsec_")) throw new Error("STRIPE_WEBHOOK_SECRET is not set.");
  const stripe = new Stripe(key, { apiVersion: "2025-08-27.basil" });

  const send = async (type: string, object: Record<string, unknown>, sign = true) => {
    const payload = JSON.stringify({ id: `evt_synthetic_${type}_${Date.now()}`, object: "event", type, api_version: "2025-08-27.basil", data: { object } });
    const header = sign ? stripe.webhooks.generateTestHeaderString({ payload, secret }) : "t=1,v1=0000";
    return (await request.post("/api/webhook", { data: payload, headers: { "content-type": "application/json", "stripe-signature": header } })).status();
  };

  let account: Account | null = null;
  let clockId: string | null = null;
  let productId: string | null = null;
  try {
    account = await createAccount("stripe");
    const profile = async () => must((await admin.from("profile").select("is_subscribed, subscription_id, interval, stripe_customer").eq("id", account!.id).single()).data);

    const clock = await stripe.testHelpers.testClocks.create({ frozen_time: Math.floor(Date.now() / 1000), name: "slavo-integration" });
    clockId = clock.id;
    const customer = await stripe.customers.create({ test_clock: clock.id, email: account.email, payment_method: "pm_card_visa", invoice_settings: { default_payment_method: "pm_card_visa" }, metadata: { userId: account.id } });
    // What createOrRetrieveCustomer does at checkout.
    await admin.from("profile").update({ stripe_customer: customer.id }).eq("id", account.id);
    const product = await stripe.products.create({ name: "Slavo.io integration test (synthetic)" });
    productId = product.id;
    const subscription = await stripe.subscriptions.create({
      customer: customer.id,
      items: [{ price_data: { currency: "usd", product: product.id, unit_amount: 100, recurring: { interval: "month" } } }],
      metadata: { userId: account.id },
    });
    expect(subscription.status).toBe("active");

    // 1. Checkout completes: access on, paid until the first period end.
    const checkout = { object: "checkout.session", id: "cs_test_synthetic", mode: "subscription", payment_status: "paid", customer: customer.id, subscription: subscription.id, client_reference_id: account.id, metadata: { userId: account.id } };
    expect(await send("checkout.session.completed", checkout)).toBe(200);
    const first = await profile();
    expect(first).toMatchObject({ is_subscribed: true, subscription_id: subscription.id, stripe_customer: customer.id });
    const firstEnd = Date.parse(first.interval as string);
    expect(firstEnd).toBeGreaterThan(Date.now());

    // 2. Renewal: advance the test clock past the period end; Stripe charges the test card.
    await stripe.testHelpers.testClocks.advance(clock.id, { frozen_time: Math.floor(firstEnd / 1000) + 2 * 86_400 });
    for (let i = 0; i < 60 && (await stripe.testHelpers.testClocks.retrieve(clock.id)).status !== "ready"; i++) await new Promise((r) => setTimeout(r, 2_000));
    const invoices = await stripe.invoices.list({ subscription: subscription.id, status: "paid" });
    expect(invoices.data.length).toBeGreaterThanOrEqual(2);
    const renewal = { object: "invoice", id: invoices.data[0].id, customer: customer.id, parent: { subscription_details: { subscription: subscription.id } } };
    expect(await send("invoice.paid", renewal)).toBe(200);
    const renewed = await profile();
    expect(Date.parse(renewed.interval as string)).toBeGreaterThan(firstEnd);

    // 3. Duplicate deliveries change nothing.
    expect(await send("invoice.paid", renewal)).toBe(200);
    expect(await send("checkout.session.completed", checkout)).toBe(200);
    expect(await profile()).toEqual(renewed);

    // 4. A bad signature is refused and changes nothing.
    expect(await send("customer.subscription.deleted", { object: "subscription", id: subscription.id, customer: customer.id }, false)).toBe(400);
    expect(await profile()).toEqual(renewed);

    // 5. Cancellation, then a late invoice.paid (as when failed events are resent oldest first).
    await stripe.subscriptions.cancel(subscription.id);
    expect(await send("customer.subscription.deleted", { object: "subscription", id: subscription.id, customer: customer.id })).toBe(200);
    expect(await profile()).toMatchObject({ is_subscribed: false, subscription_id: null, interval: null });
    expect(await send("invoice.paid", renewal)).toBe(200);
    expect(await profile()).toMatchObject({ is_subscribed: false, subscription_id: null, interval: null });

    // 6. With the subscription over, the account can be deleted; billing references are archived.
    await deleteAccounts();
    expect(await send("invoice.paid", renewal)).toBe(404); // no profile any more; nothing written
  } finally {
    await deleteAccounts();
    if (clockId) await stripe.testHelpers.testClocks.del(clockId).catch(() => undefined);
    if (productId) await stripe.products.update(productId, { active: false }).catch(() => undefined);
  }
});

function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("missing value");
  return value;
}
