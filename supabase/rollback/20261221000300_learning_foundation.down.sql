-- Rollback of 20261221000300_learning_foundation.sql (staging and local rehearsal).
-- DESTRUCTIVE for learning data: run only after an export of these tables, or on a disposable
-- database. Nothing outside the learning tables is touched.
begin;
drop function if exists public.start_session(uuid);
drop function if exists public.complete_session(uuid, uuid);
drop function if exists public.submit_knowledge_check(uuid, text, text, text, text);
drop table if exists public.sync_events, public.review_schedules, public.completion_events, public.study_time,
  public.reflections, public.exercise_evidence, public.knowledge_check_results, public.lesson_attempts,
  public.task_occurrences, public.scheduled_sessions cascade;
alter table if exists public.learning_plans drop column if exists current_revision_id;
drop table if exists public.plan_revisions, public.learning_plans, public.placements, public.learner_profiles cascade;
drop table if exists private.lesson_check_keys;
drop function if exists private.forbid_update();
-- Production has no CLI migration history (inventory B9): only delete where it exists.
do $$ begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    delete from supabase_migrations.schema_migrations where version = '20261221000300';
  end if;
end $$;
commit;
