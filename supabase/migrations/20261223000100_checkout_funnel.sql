-- One row per signed-in account and Tashkent day. No access grants or billing writes.
begin;
create table public.checkout_days (
  student uuid not null references public.profiles(id) on delete cascade,
  local_day date not null,
  opened boolean not null default false,
  telegram boolean not null default false,
  online boolean not null default false,
  primary key (local_day, student)
);
alter table public.checkout_days enable row level security;
revoke all on public.checkout_days from public, anon, authenticated;

create function public.note_checkout(p_step text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  who uuid := auth.uid();
  today date := (now() at time zone 'Asia/Tashkent')::date;
begin
  if who is null or p_step is null or p_step not in ('prices','open','telegram','online')
    or public.is_admin(who) then return; end if;
  insert into public.checkout_days as d (student, local_day, opened, telegram, online)
    values (who, today, p_step <> 'prices', p_step = 'telegram', p_step = 'online')
    on conflict (local_day, student) do update set
      opened = d.opened or excluded.opened,
      telegram = d.telegram or excluded.telegram,
      online = d.online or excluded.online;
end $$;

create function public.checkout_summary(p_days int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  first_day date := (now() at time zone 'Asia/Tashkent')::date - (p_days - 1);
begin
  if auth.uid() is null or public.is_admin(auth.uid()) is not true
    or p_days not in (7,30,90) then return null; end if;
  return (
    with people as (
      select student, bool_or(opened) as opened, bool_or(telegram) as telegram,
        bool_or(online) as online, min(local_day) filter (where online) as online_day
      from public.checkout_days where local_day >= first_day group by student
    )
    select jsonb_build_object(
      'visitors', count(*),
      'opened', count(*) filter (where opened),
      'telegram', count(*) filter (where telegram),
      'online', count(*) filter (where online),
      'paid', count(*) filter (where online and exists (
        select 1 from public.payment_orders o where o.user_id = people.student
        and o.status = 'paid' and o.paid_at >= (people.online_day::timestamp at time zone 'Asia/Tashkent')
      ))
    ) from people
  );
end $$;
revoke all on function public.note_checkout(text), public.checkout_summary(int) from public, anon;
grant execute on function public.note_checkout(text), public.checkout_summary(int) to authenticated;
commit;
