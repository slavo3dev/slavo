-- Synthetic data for LOCAL and STAGING only. No customer data. Every email uses the reserved
-- example.test domain; every name is invented.
-- Accounts are created by the database test harness (tests/db), through the Auth admin API,
-- so passwords never live in this file. These legacy rows let the backfill be rehearsed:
-- most map to test accounts, some deliberately don't.
-- Types follow production (Phase 02B.2 inventory): Porch and comment ids are uuids, Porch
-- comments store the author email as a JSON string, blog comments point at a resource id.
insert into public.porch (new_id, text, source, email, likes) values
  ('00000000-0000-4000-8000-000000000001', 'Finished the verification lesson today.', 'https://example.test/notes/1', 'ana.legacy@example.test', array['ben.legacy@example.test']),
  ('00000000-0000-4000-8000-000000000002', 'Week two of the prompting module.', null, 'ben.legacy@example.test', array['ana.legacy@example.test', 'nobody@example.test']),
  ('00000000-0000-4000-8000-000000000003', 'Post from an account that no longer exists.', null, 'gone@example.test', '{}');
insert into public."porch-comments" (message, "sourceId", "userInfo", created_at) values
  ('Nice progress!', '00000000-0000-4000-8000-000000000001', to_jsonb('ben.legacy@example.test'::text), now()),
  ('Comment from an unknown email.', '00000000-0000-4000-8000-000000000001', to_jsonb('stranger@example.test'::text), now());
insert into public.sources (id, text, source, category, email, likes) values
  (1, 'A synthetic resource', 'https://example.test/resource', 'ai', 'ana.legacy@example.test', array['ben.legacy@example.test']);
select setval(pg_get_serial_sequence('public.sources', 'id'), 1);
insert into public.comments (message, "sourceId", "userInfo") values ('Helpful post.', 1, 'ana.legacy@example.test');
insert into public.notifications (recipient_email, actor_email, type, source_id, message) values
  ('ana.legacy@example.test', 'ben.legacy@example.test', 'comment', '00000000-0000-4000-8000-000000000001', 'Someone commented on your post.');
insert into public.user_activity (user_email, weekly_goal, longest_streak) values ('ana.legacy@example.test', 5, 3);
insert into public.contact_messages (email, name, subject, message) values ('visitor@example.test', 'Visitor', 'Hello', 'Synthetic message.');
insert into public.votes (user_email, porch_id) values ('ana.legacy@example.test', '00000000-0000-4000-8000-000000000002');
insert into public.mailcollection (email, url) values ('reader@example.test', 'https://example.test');
