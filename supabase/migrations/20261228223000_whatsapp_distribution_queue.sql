-- WhatsApp production distribution: isolated from the legacy test transport.
-- Browser roles never receive raw phone numbers, consent evidence or provider IDs directly.
create table public.wa_distribution_consents (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 phone text not null check (phone ~ '^[1-9][0-9]{7,14}$'),
 active boolean not null default true,
 evidence text not null check (length(evidence) between 5 and 300),
 recorded_by uuid references auth.users(id) on delete set null,
 recorded_at timestamptz not null default now(),
 primary key (organization_id,phone)
);
create table public.wa_distribution_batches (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 initiative_id uuid not null references public.initiatives(id) on delete cascade,
 sender_user_id uuid not null references auth.users(id),
 request_key uuid not null,
 title text not null check (length(title) between 1 and 120),
 resource_url text not null check (length(resource_url) <= 1000),
 template_name text not null,
 template_language text not null,
 due_at timestamptz not null,
 recipient_count integer not null check (recipient_count > 0),
 created_at timestamptz not null default now(),
 unique(initiative_id,request_key)
);
create table public.wa_distribution_items (
 id uuid primary key default gen_random_uuid(),
 batch_id uuid not null references public.wa_distribution_batches(id) on delete cascade,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 phone text not null check (phone ~ '^[1-9][0-9]{7,14}$'),
 state text not null default 'queued' check (state in ('queued','processing','accepted','sent','delivered','read','failed','unknown','cancelled')),
 claimed_at timestamptz,
 updated_at timestamptz not null default now(),
 provider_id text unique,
 error_code text,
 unique(batch_id,phone)
);
create table public.wa_distribution_workers (
 organization_id uuid primary key references public.organizations(id) on delete cascade,
 last_tick timestamptz not null default now()
);
alter table public.wa_distribution_consents enable row level security;
alter table public.wa_distribution_batches enable row level security;
alter table public.wa_distribution_items enable row level security;
alter table public.wa_distribution_workers enable row level security;
revoke all on public.wa_distribution_consents,public.wa_distribution_batches,public.wa_distribution_items,public.wa_distribution_workers from public,anon,authenticated;
grant select,insert,update on public.wa_distribution_consents,public.wa_distribution_batches,public.wa_distribution_items,public.wa_distribution_workers to service_role;
create index wa_distribution_due_idx on public.wa_distribution_batches(organization_id,due_at);
create index wa_distribution_queue_idx on public.wa_distribution_items(organization_id,state,batch_id);
create index wa_distribution_history_idx on public.wa_distribution_batches(organization_id,initiative_id,created_at desc);
-- Serialize reservations per organization and sending day; never accept a batch without active opt-in.
create function public.wa_distribution_enqueue(p_org uuid,p_initiative uuid,p_user uuid,p_request uuid,p_title text,p_url text,p_phones text[],p_due timestamptz,p_template text,p_language text,p_limit integer)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
 n integer := cardinality(p_phones);
 used bigint;
 d timestamptz := date_trunc('day',p_due,'UTC');
 batch uuid;
begin
 if n is null or n<1 or n>1000 or p_limit<1 or p_limit>1000
    or n<>(select count(distinct v) from unnest(p_phones) v)
    or exists(select 1 from unnest(p_phones) v where v !~ '^[1-9][0-9]{7,14}$' or v is null)
    or p_due<now()-interval '1 minute' or p_due>now()+interval '30 days'
    or not exists(select 1 from public.initiatives where id=p_initiative and organization_id=p_org)
    or not exists(select 1 from public.memberships m left join public.organization_lifecycle l on l.organization_id=m.organization_id
      where m.organization_id=p_org and m.user_id=p_user and m.role in ('owner','admin','editor')
      and coalesce(l.status,'active')='active' and (l.expires_at is null or l.expires_at>now()))
 then raise exception 'WA_INVALID'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('wa_dispatch:'||p_org::text||d::text,0));
 if (select count(*) from public.wa_distribution_consents where organization_id=p_org and active and phone=any(p_phones))<>n then
  raise exception 'WA_OPT_IN_REQUIRED';
 end if;
 select coalesce(sum(recipient_count),0) into used from public.wa_distribution_batches
 where organization_id=p_org and due_at>=d and due_at<d+interval '24 hours';
 if used+n>p_limit then raise exception 'WA_DAILY_LIMIT'; end if;
 insert into public.wa_distribution_batches(organization_id,initiative_id,sender_user_id,request_key,title,resource_url,template_name,template_language,due_at,recipient_count)
 values(p_org,p_initiative,p_user,p_request,p_title,p_url,p_template,p_language,p_due,n)
 returning id into batch;
 insert into public.wa_distribution_items(batch_id,organization_id,phone)
 select batch,p_org,v from unnest(p_phones) v;
 return batch;
end;
$$;
-- Claim without duplicate dispatch. A crashed worker leaves an uncertain claim, never an automatic resend.
create function public.wa_distribution_claim(p_org uuid,p_limit integer)
returns table(item_id uuid,phone text,title text,resource_url text,template_name text,template_language text,sender_user_id uuid)
language plpgsql security invoker set search_path='' as $$
begin
 update public.wa_distribution_items i set state='unknown',updated_at=now(),error_code='WORKER_INTERRUPTED'
 where i.organization_id=p_org and i.state='processing' and i.claimed_at<now()-interval '5 minutes';
 update public.wa_distribution_items i set state='cancelled',updated_at=now(),error_code='OPT_OUT'
 where i.organization_id=p_org and i.state='queued'
 and not exists(select 1 from public.wa_distribution_consents c where c.organization_id=p_org and c.phone=i.phone and c.active);
 update public.wa_distribution_items i set state='cancelled',updated_at=now(),error_code='SENDER_OR_SCHEDULE_INVALID'
 from public.wa_distribution_batches b where i.batch_id=b.id and i.organization_id=p_org and i.state='queued'
 and (b.due_at<now()-interval '24 hours' or not exists(
  select 1 from public.memberships m left join public.organization_lifecycle l on l.organization_id=m.organization_id
  where m.organization_id=p_org and m.user_id=b.sender_user_id and m.role in ('owner','admin','editor')
    and coalesce(l.status,'active')='active' and (l.expires_at is null or l.expires_at>now())
 ));
 return query with chosen as (
  select i.id from public.wa_distribution_items i join public.wa_distribution_batches b on b.id=i.batch_id
  where i.organization_id=p_org and b.organization_id=p_org and i.state='queued' and b.due_at<=now()
  order by b.due_at,i.id limit least(greatest(p_limit,1),10) for update of i skip locked
 ), claimed as (
  update public.wa_distribution_items i set state='processing',claimed_at=now(),updated_at=now()
  from chosen where i.id=chosen.id returning i.id,i.phone,i.batch_id
 )
 select c.id,c.phone,b.title,b.resource_url,b.template_name,b.template_language,b.sender_user_id from claimed c join public.wa_distribution_batches b on b.id=c.batch_id;
end;
$$;
create function public.wa_distribution_history(p_org uuid,p_initiative uuid)
returns table(batch_id uuid,title text,due_at timestamptz,created_at timestamptz,recipient_count integer,states jsonb)
language sql stable security invoker set search_path='' as $$
 select b.id,b.title,b.due_at,b.created_at,b.recipient_count,coalesce((
  select jsonb_object_agg(z.state,z.n) from (
   select i.state,count(*) n from public.wa_distribution_items i where i.batch_id=b.id and i.organization_id=p_org group by i.state
  ) z
 ),'{}'::jsonb)
 from public.wa_distribution_batches b where b.organization_id=p_org and b.initiative_id=p_initiative
 order by b.created_at desc limit 20
$$;
revoke all on function public.wa_distribution_enqueue(uuid,uuid,uuid,uuid,text,text,text[],timestamptz,text,text,integer),public.wa_distribution_claim(uuid,integer),public.wa_distribution_history(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wa_distribution_enqueue(uuid,uuid,uuid,uuid,text,text,text[],timestamptz,text,text,integer),public.wa_distribution_claim(uuid,integer),public.wa_distribution_history(uuid,uuid) to service_role;
-- Scheduler is intentionally not installed by this migration: configure credentials and explicit budget first.
