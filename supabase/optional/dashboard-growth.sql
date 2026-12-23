-- Apply in an isolated dev database before enabling DASHBOARD_GROWTH.
-- No automatic production migration or pre-existing student data backfill.
begin;
create table public.dashboard_messages(
  id uuid primary key default gen_random_uuid(),
  author uuid not null, audience text not null check (audience in ('all','expiring','inactive','new')),
  body text not null check(length(btrim(body)) between 1 and 350),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '7 days'
);
create table public.dashboard_invites(
  user_id uuid primary key references public.profiles(id) on delete cascade,
  code uuid unique not null default gen_random_uuid()
);
alter table public.dashboard_invites enable row level security;
revoke all on public.dashboard_invites from public,anon,authenticated;
grant select,insert on public.dashboard_invites to service_role;
create table public.dashboard_sources(
  user_id uuid primary key references public.profiles(id) on delete cascade,
  source text not null check (source ~ '^[a-z0-9_-]{1,40}$'),
  campaign text not null check (campaign ~ '^[a-z0-9_-]{1,64}$'),
  created_at timestamptz not null default now()
);
create index on public.dashboard_sources(source,campaign);
create table public.dashboard_history(
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor uuid, resource text not null, operation text not null, record_id uuid
);
create index on public.dashboard_history(occurred_at desc);
alter table public.dashboard_messages enable row level security;
alter table public.dashboard_sources enable row level security;
alter table public.dashboard_history enable row level security;
revoke all on public.dashboard_messages,public.dashboard_sources,public.dashboard_history from public,anon,authenticated;
grant select,insert,update on public.dashboard_messages to service_role;
grant select,insert on public.dashboard_sources to service_role;
grant select on public.dashboard_history to service_role;
-- Capture identifiers only. Never duplicate student answers, profile fields or message text.
create function public.dashboard_log_change() returns trigger language plpgsql security definer set search_path='' as $$
declare who uuid := auth.uid(); key_id uuid;
begin
  if tg_op='DELETE' then key_id:=old.id; else key_id:=new.id; end if;
  if tg_table_name='dashboard_messages' and tg_op='INSERT' then who:=new.author; end if;
  insert into public.dashboard_history(actor,resource,operation,record_id)
    values(who,tg_table_name,tg_op,key_id);
  return null;
end; $$;
revoke all on function public.dashboard_log_change() from public,anon,authenticated;
create trigger dashboard_membership after update of premium_until,role,level on public.profiles for each row
when (old.premium_until is distinct from new.premium_until or old.role is distinct from new.role or old.level is distinct from new.level)
execute function public.dashboard_log_change();
create trigger dashboard_tests after insert or delete or update of title,tier,track on public.tests
for each row execute function public.dashboard_log_change();
create trigger dashboard_broadcast after insert or update on public.dashboard_messages for each row execute function public.dashboard_log_change();
create view public.dashboard_attribution as
select s.source,s.campaign,count(distinct s.user_id) as accounts,
 count(distinct o.user_id) as buyers,coalesce(sum(o.amount_tiyin),0)/100.0 as uzs
from public.dashboard_sources s left join public.payment_orders o on o.user_id=s.user_id
 and o.paid_at>=s.created_at and o.status='paid' and o.refunded_at is null
group by s.source,s.campaign;
revoke all on public.dashboard_attribution from public,anon,authenticated;
grant select on public.dashboard_attribution to service_role;
commit;
