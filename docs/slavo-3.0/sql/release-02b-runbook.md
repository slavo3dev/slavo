# Release 02B to production: runbook

For the owner, 2026-12-22. You approved migrating production so that there is one database for the site and for development. Run every SQL step yourself in the Supabase dashboard's SQL editor, which runs each pasted file as one transaction: all of it applies, or none of it does.

The whole sequence has been rehearsed on the local copy of production's schema: `scripts/db/rehearse-release-local.sh` passes. That is a local result, not a production one.

## Before the window

1. **Rotate `API_ROUTE_SECRET`** wherever it is still configured. The old trigger exposed it.
2. **Supabase Auth settings** (Authentication → URL configuration and Email templates):
   - redirect allow-list: `https://www.slavo.io/auth/callback` and `https://www.slavo.io/**`, plus `http://localhost:3001/**` for your dev server;
   - email templates link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=<type>`, where `<type>` is `signup`, `recovery`, `magiclink`, `email_change` or `invite`.
3. **Vercel production environment variables:** `SUPABASE_SERVICE_ROLE_KEY`, `ASSESSMENT_HANDOFF_SECRET` and `CRON_SECRET` must be set. `RATE_LIMIT_REDIS_REST_URL` and `RATE_LIMIT_REDIS_REST_TOKEN` are optional; without them each server instance limits on its own.
4. **Code ready to deploy:** `develop` merged into `main` but not yet pushed. Ask Claude to commit and push only when you reach step 9.

## In the window (about 15 minutes)

Between step 7 and step 9 the live site still runs the old code against the new database. Liking, editing posts and Stripe subscription updates fail during that gap. Stripe retries failed webhooks automatically, so a payment made in the gap is recorded once the new code is live. Keep the gap short.

5. **Backup:** Database → Backups. Confirm a backup from today exists, or take a full dump. Don't continue without one.
6. **Lockdown part A:** run `emergency-lockdown-1.sql`. It also closes the internal webhook table, which the migrations don't touch.
7. **Pre-flight:** run `release-02b-preflight.sql`. Continue only if `"ready"` is `true`. Note the `info` counts. `porch_posts_without_matching_account` is how many posts won't be linked to an account (for example, deleted accounts). They stay visible.
8. **Migrations:** run these four, in order, one at a time, and stop at the first error:
   1. `supabase/migrations/20261221000200_legacy_security_hardening.sql`
   2. `supabase/migrations/20261221000300_learning_foundation.sql`
   3. `supabase/migrations/20261221000400_auth_integration.sql`
   4. `select * from private.backfill_legacy_owners();` Keep this result.
9. **Deploy:** push `main`, which now holds `develop`, and wait for Vercel to finish the production build. The build reads the database, so it only succeeds after step 8.
10. **Author names (added 2026-12-22):** run `supabase/migrations/20261222000500_public_identity.sql`, then deploy the code that uses it (same rule: migration first, then deploy). Rollback: `supabase/rollback/20261222000500_public_identity.down.sql`.
11. **Post-check:** run `release-02b-postcheck.sql`. `"passed"` must be `true`.

## Straight after

12. **Check on www.slavo.io** (gate item 4):
    - email sign-up and the confirmation link;
    - GitHub sign-in;
    - password recovery;
    - sign-out;
    - posting, liking, commenting, and the notification it sends;
    - editing your activity;
    - the contact form;
    - a Stripe test purchase and its webhook;
    - a second account can't edit the first account's post.
13. **Local development:** `yarn dev` with your `.env` now works against production, Porch included.

## If something fails

- **A migration errors in step 8:** that file changed nothing. Stop, keep the old site running, and send Claude the error.
- **The site misbehaves after step 9:** run the rollbacks in `supabase/rollback/`, in this order: 0500, 0400, 0300, 0200. Then redeploy the previous `main` commit. Data is kept; the added columns stay, unused.
- **Lockdown:** undo it with `emergency-lockdown-1.down.sql`. You shouldn't need to.
