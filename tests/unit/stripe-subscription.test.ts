import { describe, expect, it } from "vitest";
import type Stripe from "stripe";
import { grantsAccess, invoiceSubscriptionId, isAuthorizedCron, periodEndIso } from "../../lib/stripe/subscriptionPeriod";

const sub = (ends: number[]) => ({ items: { data: ends.map((end) => ({ current_period_end: end })) } }) as unknown as Stripe.Subscription;

describe("Stripe renewal helpers", () => {
  it("reads the paid period end from subscription items", () => {
    expect(periodEndIso(sub([1_767_225_600]))).toBe("2026-01-01T00:00:00.000Z");
    expect(periodEndIso(sub([1_767_225_600, 1_769_904_000]))).toBe("2026-02-01T00:00:00.000Z");
    expect(periodEndIso(sub([]))).toBeNull();
  });

  it("finds the subscription of a renewal invoice", () => {
    const invoice = (subscription: unknown) => ({ parent: subscription === undefined ? null : { subscription_details: { subscription } } }) as unknown as Stripe.Invoice;
    expect(invoiceSubscriptionId(invoice("sub_123"))).toBe("sub_123");
    expect(invoiceSubscriptionId(invoice({ id: "sub_456" }))).toBe("sub_456");
    expect(invoiceSubscriptionId(invoice(undefined))).toBeNull();
  });

  it("keeps access only for active or trialing subscriptions", () => {
    expect(grantsAccess("active")).toBe(true);
    expect(grantsAccess("trialing")).toBe(true);
    for (const status of ["past_due", "canceled", "unpaid", "incomplete", "incomplete_expired", "paused"] as const) {
      expect(grantsAccess(status), status).toBe(false);
    }
  });

  it("fails closed for the expiry cron", () => {
    const secret = "s".repeat(32);
    expect(isAuthorizedCron(`Bearer ${secret}`, secret)).toBe(true);
    expect(isAuthorizedCron(undefined, secret)).toBe(false);
    expect(isAuthorizedCron("Bearer wrong", secret)).toBe(false);
    expect(isAuthorizedCron("Bearer ", "")).toBe(false);
    expect(isAuthorizedCron("Bearer short", "short")).toBe(false);
  });
});
