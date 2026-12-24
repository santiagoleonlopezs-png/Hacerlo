-- Seguimiento privado por iniciativa, separado del estado general y de exportaciones.
create table public.gi_records (
 id uuid primary key default gen_random_uuid(),
 initiative_id uuid not null references public.initiatives(id) on delete cascade,
 kind text not null check(kind in ('note','session')),
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<1500000),
 revision uuid not null default gen_random_uuid(),
 qr uuid unique, expires timestamptz,
 created_at timestamptz not null default now(),
 check(qr is null or (kind='session' and expires is not null))
);
create index gi_initiative on public.gi_records(initiative_id,created_at);
alter table public.gi_records enable row level security;
revoke all on public.gi_records from public,anon,authenticated;
grant select,insert,update on public.gi_records to authenticated;
create policy gi_editors on public.gi_records for all to authenticated
 using (exists(select 1 from public.initiatives i where i.id=initiative_id and public.can_edit_org(i.organization_id)))
 with check(exists(select 1 from public.initiatives i where i.id=initiative_id and public.can_edit_org(i.organization_id)));

-- Nunca devuelve la lista ni confirma la existencia de una identidad.
create function public.gi_checkin(ticket uuid, identifier text) returns boolean
language plpgsql security definer set search_path='' as $$
declare rec public.gi_records; who text; people jsonb;
begin
 if length(trim(identifier)) not between 1 and 200 then return false; end if;
 select * into rec from public.gi_records where qr=ticket and expires>now() and kind='session' for update;
 if not found then return false; end if;
 select app_state->'audiencePeople' into people from public.initiatives where id=rec.initiative_id;
 select case when count(*)=1 then min(p->>'id') end into who from jsonb_array_elements(people) p
 where lower(trim(identifier)) in (lower(trim(p->>'code')),lower(trim(p->>'email')));
 if who is not null and rec.data->'marks'->>who='pending' then
  update public.gi_records set data=jsonb_set(data,array['marks',who],'"qr"'),revision=gen_random_uuid() where id=rec.id;
 end if;
 return true;
end $$;
revoke all on function public.gi_checkin(uuid,text) from public;
grant execute on function public.gi_checkin(uuid,text) to anon,authenticated;

create function public.gi_overview(iid uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare org uuid; people jsonb; evidence jsonb;
begin
 select organization_id,app_state->'audiencePeople' into org,people from public.initiatives where id=iid;
 if org is null or public.can_edit_org(org) is not true then raise exception 'Sin permiso de gestión' using errcode='42501'; end if;
 with ids as (
 select p->>'id' pid,lower(trim(p->>'code')) code,lower(trim(p->>'email')) email from jsonb_array_elements(people) p
 ), matched as (
 select e.id,min(p.pid) pid
 from public.hlr_routes r join public.hlr_enrollments e on e.route_id=r.id
 join ids p on case r.definition->>'identityMode'
 when 'account' then e.participant_user_id is not null and p.email=lower(trim(e.participant))
 when 'code' then p.code=lower(trim(e.participant)) else false end
 where r.initiative_id=iid and r.status in ('published','closed') and trim(e.participant)<>''
 group by e.id having count(*)=1
 ), latest as (
 select distinct on (m.pid,r.id) m.pid,r.id,r.definition,e.started_at,e.finished_at,e.next_step,e.video_progress
 from matched m join public.hlr_enrollments e on e.id=m.id join public.hlr_routes r on r.id=e.route_id
 order by m.pid,r.id,(e.finished_at is not null) desc,e.next_step desc,e.started_at desc
 )
 select jsonb_agg(jsonb_build_object('pid',pid,'id',id,'title',definition->>'title','date',to_char(started_at at time zone 'America/Bogota','YYYY-MM-DD'),
 'mode',definition->>'identityMode','done',finished_at is not null,'next',next_step,'total',jsonb_array_length(definition->'steps'),
 'actions',definition->'resourceLinks','sources',definition->'sourceActionIds',
 'videos',(select jsonb_agg(jsonb_build_object('title',st->>'title','seconds',video_progress->(n-1)::text->'watchedSeconds','duration',st->'video'->'duration','answered',video_progress->(n-1)::text->>'answer' is not null,'question',jsonb_typeof(st->'video'->'question')='object')) from jsonb_array_elements(definition->'steps') with ordinality t(st,n) where st->>'kind'='video'))) into evidence from latest;
 return jsonb_build_object('records',coalesce((select jsonb_agg(to_jsonb(g) order by g.created_at desc) from public.gi_records g where initiative_id=iid),'[]'::jsonb),'routes',coalesce(evidence,'[]'::jsonb));
end $$;
revoke all on function public.gi_overview(uuid) from public,anon;
grant execute on function public.gi_overview(uuid) to authenticated;
