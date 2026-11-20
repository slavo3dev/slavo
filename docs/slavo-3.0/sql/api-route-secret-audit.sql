-- Slavo.io: API_ROUTE_SECRET audit (Phase 02B.2 Part A, final stabilization, 2026-12-23).
-- READ-ONLY. For PRODUCTION, in the SQL editor. Returns one JSON value of counts and object
-- NAMES only: it never prints a secret, a header, a URL or a function body.
--
-- Background: the get_stripe_customer trigger held API_ROUTE_SECRET in its arguments and
-- posted each new profile to an old ngrok URL (report 19b §2). The secret's only consumer was
-- pages/api/create-stripe-customer.ts, which existed only in September 2023 commits and is in
-- neither `main` nor `develop`. Current code never reads API_ROUTE_SECRET.
-- Every value below should be false, 0, [] or null (null: that Supabase feature isn't installed).
-- Optional tables are read through query_to_xml, so the file runs whether or not they exist.
select jsonb_build_object(
  'stripe_trigger_present',
    exists (select 1 from pg_trigger where tgname = 'get_stripe_customer' and not tgisinternal),
  'triggers_calling_http',
    (select coalesce(jsonb_agg(c.relname || '.' || t.tgname), '[]'::jsonb)
       from pg_trigger t join pg_class c on c.oid = t.tgrelid
      where not t.tgisinternal
        and (pg_get_triggerdef(t.oid) ilike '%http_request%' or pg_get_triggerdef(t.oid) ilike '%ngrok%')),
  'functions_mentioning_ngrok_or_the_secret',
    (select coalesce(jsonb_agg(n.nspname || '.' || p.proname), '[]'::jsonb)
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname not in ('pg_catalog', 'information_schema')
        and (p.prosrc ilike '%ngrok%' or p.prosrc ilike '%api_route_secret%')),
  'webhook_hook_rows_for_stripe_trigger',
    case when to_regclass('supabase_functions.hooks') is null then null else
      (xpath('/row/c/text()', query_to_xml($q$select count(*) as c from supabase_functions.hooks where hook_name = 'get_stripe_customer'$q$, false, true, '')))[1]::text::int end,
  'webhook_hooks_readable_by_api',
    case when to_regclass('supabase_functions.hooks') is null then null else
      has_table_privilege('anon', 'supabase_functions.hooks', 'SELECT') or has_table_privilege('authenticated', 'supabase_functions.hooks', 'SELECT') end,
  'pg_net_queued_requests_to_ngrok_or_with_auth_header',
    case when to_regclass('net.http_request_queue') is null then null else
      (xpath('/row/c/text()', query_to_xml($q$select count(*) as c from net.http_request_queue where url ilike '%ngrok%' or headers::text ilike '%authorization%'$q$, false, true, '')))[1]::text::int end,
  'pg_net_stored_responses',
    case when to_regclass('net._http_response') is null then null else
      (xpath('/row/c/text()', query_to_xml($q$select count(*) as c from net._http_response$q$, false, true, '')))[1]::text::int end,
  'pg_net_readable_by_api',
    case when to_regnamespace('net') is null then null else
      has_schema_privilege('anon', 'net', 'USAGE') or has_schema_privilege('authenticated', 'net', 'USAGE') end,
  'vault_secret_names_like_api_route',
    case when to_regclass('vault.secrets') is null then null else
      (xpath('/row/c/text()', query_to_xml($q$select count(*) as c from vault.secrets where name ilike '%api_route%'$q$, false, true, '')))[1]::text::int end
) as api_route_secret_audit;
