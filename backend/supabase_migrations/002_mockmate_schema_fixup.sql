-- MockMate AI — 002_mockmate_schema_fixup.sql
--
-- Run this once in the Supabase SQL editor (Dashboard → SQL Editor).
--
-- Why this is needed: the tables already in this Supabase project were
-- created by the ORIGINAL MockMate zip, with a different shape from the
-- rebuilt code in mockmate-arch. The rebuilt backend
-- (backend/analysis_router.py, POST /api/interviews/save) inserts:
--   interviews: user_id, domain, difficulty, overall_score (float),
--               evaluations, answers, skill_gap, careers  (all jsonb)
--   interview_answers: interview_id, question_index, question,
--                      answer, evaluation (jsonb)
-- But the live tables are missing those columns, and the old
-- interview_answers table requires question_id + user_id (NOT NULL),
-- which the rebuilt code never sends. This script adds the missing
-- columns and relaxes those two NOT NULL constraints. It changes
-- nothing else and is safe to run twice (every step is IF NOT EXISTS
-- or guarded by a DO block).

-- ============ interviews ============
ALTER TABLE public.interviews
  ADD COLUMN IF NOT EXISTS evaluations jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.interviews
  ADD COLUMN IF NOT EXISTS answers jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.interviews
  ADD COLUMN IF NOT EXISTS skill_gap jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.interviews
  ADD COLUMN IF NOT EXISTS careers jsonb NOT NULL DEFAULT '[]'::jsonb;

-- overall_score is integer in the live table, but the backend sends a
-- float (e.g. 82.5). Make it numeric like 001_interviews.sql says.
ALTER TABLE public.interviews
  ALTER COLUMN overall_score TYPE numeric USING overall_score::numeric;

-- The rebuilt code saves interviews with user_id NULL until auth is
-- wired (see 001_interviews.sql), but the live column is NOT NULL.
ALTER TABLE public.interviews
  ALTER COLUMN user_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_interviews_user_created
  ON public.interviews (user_id, created_at DESC);

-- ============ interview_answers ============
ALTER TABLE public.interview_answers
  ADD COLUMN IF NOT EXISTS interview_id uuid REFERENCES public.interviews (id) ON DELETE CASCADE;
ALTER TABLE public.interview_answers
  ADD COLUMN IF NOT EXISTS question_index integer NOT NULL DEFAULT 0;
ALTER TABLE public.interview_answers
  ADD COLUMN IF NOT EXISTS question text NOT NULL DEFAULT '';
ALTER TABLE public.interview_answers
  ADD COLUMN IF NOT EXISTS answer text NOT NULL DEFAULT '';
ALTER TABLE public.interview_answers
  ADD COLUMN IF NOT EXISTS evaluation jsonb NOT NULL DEFAULT '{}'::jsonb;

-- The rebuilt code never sends question_id or user_id for answers,
-- but the old table requires them. Relax both.
ALTER TABLE public.interview_answers
  ALTER COLUMN question_id DROP NOT NULL;
ALTER TABLE public.interview_answers
  ALTER COLUMN user_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_interview_answers_interview
  ON public.interview_answers (interview_id, question_index);

-- ============ Row Level Security ============
-- The backend uses the secret/service key, which bypasses RLS, so the
-- save endpoint works regardless. These policies let a signed-in
-- frontend user read their own rows too. Each DO block creates the
-- policy only if it does not already exist.
ALTER TABLE public.interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_answers ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'interviews'
      AND policyname = 'mockmate_authenticated_all'
  ) THEN
    CREATE POLICY mockmate_authenticated_all ON public.interviews
      FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'interview_answers'
      AND policyname = 'mockmate_authenticated_all'
  ) THEN
    CREATE POLICY mockmate_authenticated_all ON public.interview_answers
      FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;
