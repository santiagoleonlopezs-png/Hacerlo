-- HACERLO: individual, explicitly published resource snapshots.
-- Only the trusted Edge service can access data; links carry random capability tokens.
begin;
create table public.hcr_publications (
 id uuid primary key default gen_random_uuid(),
 initiative_id uuid not null references public.initiatives(id) on delete cascade,
 source_area text not null check(source_area in ('planned','open')),
 action_id text not null check(length(action_id) between 1 and 100),
 resource_id text not null check(length(resource_id) between 1 and 100),
 source_revision text not null check(length(source_revision) between 1 and 80),
 token text not null unique check(token ~ '^[a-f0-9]{64}$'),
 active boolean not null default true,
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=65000),
 published_at timestamptz not null default now(),
 unique(initiative_id,source_area,action_id,resource_id)
);
create table public.hcr_interactions (
 publication_id uuid not null references public.hcr_publications(id) on delete cascade,
 source_revision text not null check(length(source_revision) between 1 and 80),
 visitor_id uuid not null,
 event_key text not null check(event_key in ('open','complete') or event_key ~ '^q:[0-7]$'),
 detail jsonb not null default '{}' check(jsonb_typeof(detail)='object' and octet_length(detail::text)<=500),
 created_at timestamptz not null default now(),
 primary key(publication_id,source_revision,visitor_id,event_key)
);
alter table public.hcr_publications enable row level security;
alter table public.hcr_interactions enable row level security;
revoke all on public.hcr_publications,public.hcr_interactions from public,anon,authenticated;
grant select,insert,update,delete on public.hcr_publications,public.hcr_interactions to service_role;
create function public.hcr_publish(p_initiative uuid,p_area text,p_action text,p_resource text,p_revision text,p_token text,p_snapshot jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 insert into public.hcr_publications(initiative_id,source_area,action_id,resource_id,source_revision,token,snapshot)
 values(p_initiative,p_area,p_action,p_resource,p_revision,p_token,p_snapshot)
 on conflict(initiative_id,source_area,action_id,resource_id) do update
 set token=case when hcr_publications.active then hcr_publications.token else excluded.token end,
 active=true,source_revision=excluded.source_revision,snapshot=excluded.snapshot,published_at=now()
 returning to_jsonb(hcr_publications);
$$;
create function public.hcr_stats(p_id uuid,p_revision text)
returns jsonb language sql security invoker set search_path='' as $$
 select jsonb_build_object('opens',count(*) filter(where event_key='open'),
 'completed',count(*) filter(where event_key='complete'),
 'answers',count(*) filter(where event_key like 'q:%'))
 from public.hcr_interactions where publication_id=p_id and source_revision=p_revision;
$$;
revoke all on function public.hcr_publish(uuid,text,text,text,text,text,jsonb),public.hcr_stats(uuid,text) from public,anon,authenticated;
grant execute on function public.hcr_publish(uuid,text,text,text,text,text,jsonb),public.hcr_stats(uuid,text) to service_role;
commit;
