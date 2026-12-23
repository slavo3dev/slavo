-- Slavo.io: webhook-table and pg_net review (Phase 02B.2 Part A, 2026-12-23). READ-ONLY.
-- For PRODUCTION, in the SQL editor, BEFORE migration 0600. Booleans, counts and role or schema
-- NAMES only: no URLs, headers, bodies or secrets.
-- Answers two questions from the API_ROUTE_SECRET audit:
--   1. Can this SQL-editor role actually revoke anon/authenticated on supabase_functions.hooks?
--      (A REVOKE by a role that neither owns the table nor belongs to its owner only warns and
--      changes nothing; 0600's post-check would then still show webhook_table_closed: false.)
--   2. Can API clients reach pg_net or the webhook tables at all (exposed schemas, grants)?
select jsonb_build_object(
  'editor_role', current_user,
  'hooks', case when to_regclass('supabase_functions.hooks') is null then null else jsonb_build_object(
    'owner', (select relowner::regrole::text from pg_class where oid = to_regclass('supabase_functions.hooks')),
    'editor_can_revoke', pg_has_role(current_user, (select relowner from pg_class where oid = to_regclass('supabase_functions.hooks')), 'MEMBER'),
    'anon_select', has_table_privilege('anon', to_regclass('supabase_functions.hooks'), 'SELECT'),
    'anon_write', has_table_privilege('anon', to_regclass('supabase_functions.hooks'), 'INSERT,UPDATE,DELETE'),
    'authenticated_select', has_table_privilege('authenticated', to_regclass('supabase_functions.hooks'), 'SELECT'),
    'authenticated_write', has_table_privilege('authenticated', to_regclass('supabase_functions.hooks'), 'INSERT,UPDATE,DELETE'),
    'anon_schema_usage', has_schema_privilege('anon', 'supabase_functions', 'USAGE'),
    'rows', (xpath('/row/c/text()', query_to_xml('select count(*) as c from supabase_functions.hooks', false, true, '')))[1]::text::int
  ) end,
  'pg_net', case when to_regnamespace('net') is null then null else jsonb_build_object(
    'anon_schema_usage', has_schema_privilege('anon', 'net', 'USAGE'),
    'authenticated_schema_usage', has_schema_privilege('authenticated', 'net', 'USAGE'),
    'anon_can_call_http_functions', exists (select 1 from pg_proc p where p.pronamespace = to_regnamespace('net')
      and p.proname in ('http_get', 'http_post', 'http_delete') and has_function_privilege('anon', p.oid, 'EXECUTE')),
    'authenticated_can_call_http_functions', exists (select 1 from pg_proc p where p.pronamespace = to_regnamespace('net')
      and p.proname in ('http_get', 'http_post', 'http_delete') and has_function_privilege('authenticated', p.oid, 'EXECUTE')),
    'queued_requests', case when to_regclass('net.http_request_queue') is null then null else
      (xpath('/row/c/text()', query_to_xml('select count(*) as c from net.http_request_queue', false, true, '')))[1]::text::int end,
    'stored_responses', case when to_regclass('net._http_response') is null then null else
      (xpath('/row/c/text()', query_to_xml('select count(*) as c from net._http_response', false, true, '')))[1]::text::int end
  ) end,
  -- The schemas the Data API (PostgREST) serves. If neither "net" nor "supabase_functions" is in
  -- this list, API clients can't reach them over REST, whatever the grants say.
  'api_exposed_schemas', (select coalesce(string_agg(c, ','), 'not set on authenticator (check Settings → API → Exposed schemas)')
     from pg_roles r, unnest(r.rolconfig) as c where r.rolname = 'authenticator' and c like 'pgrst.db_schemas=%'),
  -- Public functions that call pg_net (a security-definer one would let any caller send HTTP).
  'public_functions_calling_pg_net', (select coalesce(jsonb_agg(p.proname || case when p.prosecdef then ' (definer)' else '' end), '[]'::jsonb)
     from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ilike '%net.http_%')
) as hooks_pgnet_review;
