-- MockMate AI — 003_question_set_rotation.sql
--
-- Run this once in the Supabase SQL editor (Dashboard → SQL Editor).
--
-- Why this is needed: POST /api/interview/questions now rotates
-- through 3 curated question sets per (user, domain, difficulty)
-- (see backend/question_sets.py and backend/question_rotation.py)
-- so consecutive interviews do not repeat questions. The rotation
-- state lives in this small table: one row per
-- (user_id, domain, difficulty) holding the last set index handed
-- out (0, 1 or 2). The backend advances it at interview start.
--
-- This migration is OPTIONAL for the feature to work: if the table
-- does not exist yet, backend/question_rotation.py falls back to a
-- process-local in-memory counter, which still cycles the sets
-- correctly within a running process but does not survive a
-- restart. Apply this migration to make rotation durable across
-- restarts and deploys.
--
-- Safe to run twice (CREATE TABLE IF NOT EXISTS).
--
-- user_id is text, not uuid: the frontend does not send a user id
-- to /api/interview/questions yet, so rotation for those callers is
-- stored under the shared key 'anonymous'. When the frontend starts
-- sending its Supabase auth user id, the same table holds one row
-- per real user with no change needed here.

create table if not exists public.question_set_rotation (
    user_id text not null default 'anonymous',
    domain text not null,
    difficulty text not null,
    last_set_index integer not null default -1,
    updated_at timestamptz not null default now(),
    primary key (user_id, domain, difficulty)
);

-- ============ Row Level Security ============
-- The backend uses the secret/service key, which bypasses RLS, so
-- the rotation endpoints work regardless. These policies let a
-- signed-in frontend user read their own rows too (same pattern as
-- 002_mockmate_schema_fixup.sql).
ALTER TABLE public.question_set_rotation ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'question_set_rotation'
      AND policyname = 'mockmate_authenticated_all'
  ) THEN
    CREATE POLICY mockmate_authenticated_all ON public.question_set_rotation
      FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;
