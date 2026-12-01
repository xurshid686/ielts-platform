-- 0082: a Band 8-9 model answer on a writing practice question (owner, 2026-12-01).
--
-- Shown to a student ONLY after they hand in that question (the attempt page,
-- /writing/history/<id>), never on the catalogue or while writing. Plain text,
-- paragraphs separated by a blank line. Null = no model answer for this question.
--
-- Additive and nullable: the code that is live before this deploy never selects
-- the column, so the migration can land first.
--
-- Check (service role):  select count(*) from public.writing_practice where model_answer is not null;
-- Check (anon key):      GET /rest/v1/writing_practice?select=model_answer  ->  42501 permission denied

alter table public.writing_practice
  add column if not exists model_answer text
  check (model_answer is null or length(btrim(model_answer)) > 0);

-- 0057 revoked everything from anon/authenticated at table level; restate it so
-- the new column can never be the exception.
revoke all on public.writing_practice from anon, authenticated;

comment on column public.writing_practice.model_answer is
  'Band 8-9 model answer, shown only after the student submits this question (0082). Paragraphs separated by a blank line.';
