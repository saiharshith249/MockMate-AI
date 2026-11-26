-- MockMate AI — 001_interviews.sql
--
-- Run this once in the Supabase SQL editor (or via psql) to create
-- the tables the interview-persistence endpoints need:
--   POST /api/interviews/save
--   GET  /api/interviews
--
-- interviews: one row per finished interview.
-- interview_answers: one row per answered question in an interview.
--
-- user_id is nullable: auth is not wired yet (Login/Register pages
-- exist but are not routed), so interviews are saved with
-- user_id NULL until auth lands. When it does, set user_id to the
-- Supabase auth user id and add Row Level Security policies so a
-- user can only read their own rows.

create table if not exists public.interviews (
    id uuid primary key default gen_random_uuid(),
    user_id uuid,
    domain text not null default 'general',
    difficulty text not null default 'Medium',
    overall_score numeric not null default 0,
    evaluations jsonb not null default '[]'::jsonb,
    answers jsonb not null default '[]'::jsonb,
    skill_gap jsonb not null default '{}'::jsonb,
    careers jsonb not null default '[]'::jsonb,
    created_at timestamptz not null default now()
);

create table if not exists public.interview_answers (
    id uuid primary key default gen_random_uuid(),
    interview_id uuid not null references public.interviews (id) on delete cascade,
    question_index integer not null default 0,
    question text not null default '',
    answer text not null default '',
    evaluation jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
);

create index if not exists idx_interviews_user_created
    on public.interviews (user_id, created_at desc);

create index if not exists idx_interview_answers_interview
    on public.interview_answers (interview_id, question_index);
