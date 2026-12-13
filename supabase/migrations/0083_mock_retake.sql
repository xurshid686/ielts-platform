-- 0083 — a second sitting of the same mock, and a numbered place to reset.
--
-- Two ways back into a mock, and they stay separate:
--   * Reset (done in the app) clears the SAME in_progress row back to a clean
--     approved place. Same papers, same timers, same attempt_no.
--   * A retake is a NEW row. The student asks, the teacher approves, and
--     attempt_no is one higher than the last sitting. The finished row stays:
--     bands, emails, review.
--
-- The old unique index on (user_id, mock_id) made that second row impossible.
-- It is replaced by:
--   * unique (user_id, mock_id, attempt_no) where the student is still known
--   * unique (user_id, mock_id) where the sitting is approved or in_progress,
--     so two live sittings cannot exist even if two approvals race
--
-- No new request table. One pending request per student and mock is already
-- enforced (mock_requests_one_pending). A decided request can be followed by
-- a new pending one.
--
-- Safe to run BEFORE the app that knows about retakes is deployed. Existing
-- rows become attempt_no 1, and a new insert that does not set the column
-- also gets 1, so the old "one row per student" rule still holds until the
-- new app starts numbering sittings itself.

alter table public.mock_attempts
  add column if not exists attempt_no int;

-- Bumped when a teacher resets an in-progress sitting. The paper's saved
-- state in the browser is keyed by the attempt id; a new number makes that
-- state invisible, so a refresh does not bring the cleared answers back.
-- 0 on every existing row, so a sitting that was never reset keeps the
-- storage key it already uses.
alter table public.mock_attempts
  add column if not exists reset_gen int not null default 0;

update public.mock_attempts
  set attempt_no = 1
  where attempt_no is null;

alter table public.mock_attempts
  alter column attempt_no set default 1;

alter table public.mock_attempts
  alter column attempt_no set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'mock_attempts_attempt_no_check'
  ) then
    alter table public.mock_attempts
      add constraint mock_attempts_attempt_no_check check (attempt_no >= 1);
  end if;
end $$;

drop index if exists public.mock_attempts_one_per_student;

create unique index if not exists mock_attempts_one_sitting
  on public.mock_attempts (user_id, mock_id, attempt_no)
  where user_id is not null;

create unique index if not exists mock_attempts_one_live
  on public.mock_attempts (user_id, mock_id)
  where user_id is not null and status in ('approved', 'in_progress');

comment on column public.mock_attempts.attempt_no is
  '1 for the first place, then 2, 3, … each time a retake is approved. A reset keeps the same number (0083).';

comment on column public.mock_attempts.reset_gen is
  'How many times this sitting was reset. The paper storage key includes it once it is above 0 (0083).';

-- 0050 revoked client access at table level. Restate it so the new column
-- cannot be the exception.
revoke all on public.mock_attempts from anon, authenticated;
