-- Slavo.io 3.0: OPTIONAL aggregate counts (v2 part D as one query, Phase 02B.2).
--
-- Returns COUNTS ONLY: no emails, IDs or text. They size the ownership backfill and check the
-- subscription data shape. Run it only if you're comfortable with that. Save the result as
-- .inventory/production-counts.json (git-ignored).

select jsonb_build_object(
  -- D1. Legacy rows per table, and how many have an email that maps to exactly one account.
  'd1_backfill', (with owners as (
      select lower(email) as email from auth.users where email is not null group by lower(email) having count(*) = 1)
    select jsonb_build_object(
      'porch', (select jsonb_build_object('rows', count(*), 'mappable', count(*) filter (where lower(p.email) in (select email from owners))) from public.porch p),
      'porch-comments', (select jsonb_build_object('rows', count(*), 'mappable', count(*) filter (where lower(c."userInfo") in (select email from owners))) from public."porch-comments" c),
      'comments', (select jsonb_build_object('rows', count(*), 'mappable', count(*) filter (where lower(c."userInfo") in (select email from owners))) from public.comments c),
      'sources', (select jsonb_build_object('rows', count(*), 'mappable', count(*) filter (where lower(s.email) in (select email from owners))) from public.sources s),
      'notifications', (select jsonb_build_object('rows', count(*), 'mappable', count(*) filter (where lower(n.recipient_email) in (select email from owners))) from public.notifications n),
      'user_activity', (select jsonb_build_object('rows', count(*), 'mappable', count(*) filter (where lower(u.user_email) in (select email from owners))) from public.user_activity u))),

  -- D2. Accounts whose email differs only by letter case (these make the backfill ambiguous).
  'd2_case_duplicate_emails', (select count(*) from (select lower(email) from auth.users where email is not null group by lower(email) having count(*) > 1) d),

  -- D3. Like-list entries in total, and how many map to an account.
  'd3_likes', (with owners as (
      select lower(email) as email from auth.users where email is not null group by lower(email) having count(*) = 1)
    select jsonb_build_object(
      'porch', (select jsonb_build_object('entries', count(*), 'mappable', count(*) filter (where lower(e) in (select email from owners))) from public.porch, unnest(likes) e),
      'sources', (select jsonb_build_object('entries', count(*), 'mappable', count(*) filter (where lower(e) in (select email from owners))) from public.sources, unnest(likes) e))),

  -- D4. Subscription data shape: counts by state, no IDs.
  'd4_subscriptions', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
    select is_subscribed,
           case when "interval" is null then 'null' when "interval" = 'unlimited' then 'unlimited'
                when "interval" ~ '^\d{4}-\d{2}-\d{2}' then case when "interval"::timestamptz < now() then 'past date' else 'future date' end
                else 'other' end as interval_kind,
           count(*) filter (where subscription_id is not null) as with_subscription_id,
           count(*) filter (where stripe_customer is not null) as with_customer,
           count(*) as accounts
    from public.profile group by 1, 2) t),

  -- D5. Profiles without an account, and accounts without a profile.
  'd5_orphans', jsonb_build_object(
    'orphan_profiles', (select count(*) from public.profile p where not exists (select 1 from auth.users u where u.id = p.id)),
    'accounts_without_profile', (select count(*) from auth.users u where not exists (select 1 from public.profile p where p.id = u.id)))
) as counts;
