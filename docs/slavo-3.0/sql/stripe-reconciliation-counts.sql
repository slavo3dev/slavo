-- Slavo.io: Stripe reconciliation counts (Phase 02B.2 Part A, 2026-12-23). READ-ONLY. For
-- PRODUCTION, in the SQL editor, after the failed webhook events have been resent. Counts only:
-- no emails, ids or amounts. Compare with Stripe → Billing → Subscriptions (see runbook S6).
select jsonb_build_object(
  -- Should equal Stripe's count of active + trialing (+ past_due) subscriptions.
  'subscribed_with_subscription', count(*) filter (where coalesce(is_subscribed, false) and subscription_id is not null),
  -- One-time purchases: lifetime access, no subscription in Stripe.
  'lifetime_purchases', count(*) filter (where coalesce(is_subscribed, false) and "interval" = 'unlimited'),
  -- Should be 0: access on, but neither a subscription nor a lifetime purchase.
  'subscribed_without_subscription', count(*) filter (where coalesce(is_subscribed, false) and subscription_id is null and coalesce("interval", '') <> 'unlimited'),
  -- Should be 0: a subscription recorded but access off (a cancellation clears both).
  'subscription_without_access', count(*) filter (where not coalesce(is_subscribed, false) and subscription_id is not null),
  -- Should be 0 before the expiry job is ever enabled: access on, paid-until in the past. Each one
  -- is a renewal (invoice.paid) that wasn't recorded, or a subscription that ended unrecorded.
  'paid_until_in_the_past', count(*) filter (where coalesce(is_subscribed, false) and "interval" ~ '^\d{4}-\d{2}-\d{2}T' and "interval"::timestamptz < now()),
  'scheduled_to_cancel', count(*) filter (where coalesce(is_subscribed, false) and coalesce(cancel_at_period_end, false)),
  'stripe_customers', count(*) filter (where stripe_customer is not null),
  'stripe_customers_shared_by_two_profiles', (select count(*) from (select stripe_customer from public.profile where stripe_customer is not null group by 1 having count(*) > 1) d)
) as stripe_reconciliation
from public.profile;
