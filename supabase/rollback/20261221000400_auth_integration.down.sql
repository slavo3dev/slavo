-- Rollback of 20261221000400_auth_integration.sql (staging and local rehearsal).
-- Restores the service role's direct write grants on learning tables and removes the viewer functions, the comment-notification trigger and the issuer functions.
-- Data is kept: notifications already created and issued learning records stay.
-- Run before rolling back 20261221000300 or 20261221000200.
begin;
grant insert, update, delete, truncate on public.learner_profiles, public.placements, public.learning_plans, public.plan_revisions,
  public.scheduled_sessions, public.task_occurrences, public.lesson_attempts, public.knowledge_check_results,
  public.exercise_evidence, public.reflections, public.study_time, public.completion_events,
  public.review_schedules, public.sync_events to service_role;
drop function if exists public.issue_session(uuid, uuid, date, smallint, smallint, text, jsonb, jsonb, jsonb, jsonb);
drop function if exists public.issue_plan(uuid, text, date, date, text, jsonb, text, jsonb, jsonb, jsonb, date);
drop trigger if exists porch_comments_notify on public."porch-comments";
drop function if exists private.notify_porch_author();
drop function if exists public.my_comment_ids(text, text);
drop function if exists public.my_porch_posts();
-- Production has no CLI migration history (inventory B9): only delete where it exists.
do $$ begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    delete from supabase_migrations.schema_migrations where version = '20261221000400';
  end if;
end $$;
commit;
