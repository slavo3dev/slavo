-- Synthetic data for LOCAL and STAGING only. No customer data. Every email uses the reserved
-- example.test domain; every name is invented.
-- Accounts are created by the database test harness (tests/db), through the Auth admin API,
-- so passwords never live in this file. These legacy rows let the backfill be rehearsed:
-- most map to test accounts, some deliberately don't.
insert into public.porch (text, source, email, likes) values
  ('Finished the verification lesson today.', 'https://example.test/notes/1', 'ana.legacy@example.test', array['ben.legacy@example.test']),
  ('Week two of the prompting module.', null, 'ben.legacy@example.test', array['ana.legacy@example.test', 'nobody@example.test']),
  ('Post from an account that no longer exists.', null, 'gone@example.test', '{}');
insert into public."porch-comments" (message, "sourceId", "userInfo") values
  ('Nice progress!', 1, 'ben.legacy@example.test'),
  ('Comment from an unknown email.', 1, 'stranger@example.test');
insert into public.comments (message, "sourceId", "userInfo") values ('Helpful post.', 'example-post', 'ana.legacy@example.test');
insert into public.sources (text, source, category, email, likes) values
  ('A synthetic resource', 'https://example.test/resource', 'ai', 'ana.legacy@example.test', array['ben.legacy@example.test']);
insert into public.notifications (recipient_email, actor_email, type, source_id, message) values
  ('ana.legacy@example.test', 'ben.legacy@example.test', 'comment', '1', 'Someone commented on your post.');
insert into public.user_activity (user_email, weekly_goal, longest_streak) values ('ana.legacy@example.test', 5, 3);
insert into public.contact_messages (email, name, subject, message) values ('visitor@example.test', 'Visitor', 'Hello', 'Synthetic message.');
