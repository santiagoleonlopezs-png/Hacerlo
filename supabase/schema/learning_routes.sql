-- Independent, tenant-scoped microlearning routes; only the authenticated Edge service can access tables.
begin;
create table public.hlr_routes (
 id uuid primary key default gen_random_uuid(),
 initiative_id uuid not null references public.initiatives(id) on delete cascade,
 token text not null unique check(token ~ '^[a-f0-9]{64}$'),
 definition jsonb not null check(jsonb_typeof(definition)='object' and octet_length(definition::text)<=65000),
 status text not null default 'draft' check(status in ('draft','published','closed')),
 created_at timestamptz not null default now(),
 published_at timestamptz,
 max_attempts integer not null default 50 check(max_attempts between 1 and 100),
 attempts integer not null default 0 check(attempts between 0 and max_attempts)
);
create index hlr_routes_initiative on public.hlr_routes(initiative_id,created_at desc);
create table public.hlr_enrollments (
 id uuid primary key default gen_random_uuid(),
 route_id uuid not null references public.hlr_routes(id) on delete cascade,
 participant text not null check(length(participant) between 1 and 120),
 participant_user_id uuid,
 session_hash text not null unique check(session_hash ~ '^[a-f0-9]{64}$'),
 started_at timestamptz not null default now(),
 finished_at timestamptz,
 next_step integer not null default 0 check(next_step between 0 and 25),
 points integer not null default 0 check(points between 0 and 500),
 answers jsonb not null default '[]' check(jsonb_typeof(answers)='array' and jsonb_array_length(answers)<=25 and octet_length(answers::text)<=50000),
 certificate uuid unique,
 last_request uuid,
 last_feedback jsonb
);
create index hlr_enrollments_route on public.hlr_enrollments(route_id,started_at desc);
create unique index hlr_enrollments_account on public.hlr_enrollments(route_id,participant_user_id) where participant_user_id is not null;
alter table public.hlr_routes enable row level security;
alter table public.hlr_enrollments enable row level security;
revoke all on public.hlr_routes,public.hlr_enrollments from public,anon,authenticated;
grant select,insert,update,delete on public.hlr_routes,public.hlr_enrollments to service_role;

create function public.hlr_state(p_hash text,p_user uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.hlr_enrollments%rowtype; r public.hlr_routes%rowtype; s jsonb; d jsonb; available timestamptz; total integer; max_points integer;
begin
 select * into e from public.hlr_enrollments where session_hash=p_hash;
 if not found or e.participant_user_id is distinct from p_user then raise exception 'Sesión no válida' using errcode='P0001'; end if;
 select * into r from public.hlr_routes where id=e.route_id;
 d:=r.definition; total:=jsonb_array_length(d->'steps');
 select count(*)::int*20 into max_points from jsonb_array_elements(d->'steps') where value->>'kind'='quiz';
 s:=(d->'steps')->e.next_step;
 if s is not null then available:=e.started_at+make_interval(days=>greatest(0,(s->>'day')::int-1)); end if;
 return jsonb_build_object('title',d->>'title','participant',e.participant,'next',e.next_step,'total',total,'points',e.points,'maxPoints',max_points,'completed',e.finished_at is not null,'closed',r.status<>'published','certificate',e.certificate,'finishedAt',e.finished_at,'availableAt',available,'feedback',e.last_feedback,'step',case when r.status='published' and available<=now() then s-'correctIndex'-'feedback' else null end);
end $$;

create function public.hlr_enroll(p_token text,p_hash text,p_participant text,p_user uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.hlr_routes%rowtype; e public.hlr_enrollments%rowtype; mode text;
begin
 select * into r from public.hlr_routes where token=p_token for update;
 if not found or r.status<>'published' then raise exception 'Ruta cerrada o no disponible' using errcode='P0001'; end if;
 mode:=r.definition->>'identityMode';
 if (mode='account') is distinct from (p_user is not null) or length(trim(coalesce(p_participant,'')))=0 then raise exception 'Identificación requerida' using errcode='P0001'; end if;
 if p_user is not null then
  select * into e from public.hlr_enrollments where route_id=r.id and participant_user_id=p_user;
  if found then update public.hlr_enrollments set session_hash=p_hash where id=e.id; return public.hlr_state(p_hash,p_user); end if;
 end if;
 if r.attempts>=r.max_attempts then raise exception 'La ruta alcanzó el límite de participantes' using errcode='P0001'; end if;
 update public.hlr_routes set attempts=attempts+1 where id=r.id;
 insert into public.hlr_enrollments(route_id,participant,participant_user_id,session_hash) values(r.id,left(trim(p_participant),120),p_user,p_hash);
 return public.hlr_state(p_hash,p_user);
end $$;

create function public.hlr_submit(p_hash text,p_user uuid,p_step integer,p_request uuid,p_answer text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.hlr_enrollments%rowtype; r public.hlr_routes%rowtype; s jsonb; d jsonb; answer text; earned integer:=0; is_correct boolean; msg text; total integer; max_points integer; new_points integer; cert uuid; finished timestamptz;
begin
 select * into e from public.hlr_enrollments where session_hash=p_hash;
 if not found or e.participant_user_id is distinct from p_user then raise exception 'Sesión no válida' using errcode='P0001'; end if;
 select * into r from public.hlr_routes where id=e.route_id for share;
 select * into e from public.hlr_enrollments where session_hash=p_hash for update;
 if not found or e.participant_user_id is distinct from p_user then raise exception 'Sesión no válida' using errcode='P0001'; end if;
 if e.last_request=p_request then return public.hlr_state(p_hash,p_user); end if;
 if r.status<>'published' or e.finished_at is not null or p_step<>e.next_step then raise exception 'El paso ya no está disponible' using errcode='P0001'; end if;
 d:=r.definition;s:=(d->'steps')->e.next_step;total:=jsonb_array_length(d->'steps');
 if s is null or e.started_at+make_interval(days=>greatest(0,(s->>'day')::int-1))>now() then raise exception 'La actividad aún no está habilitada' using errcode='P0001'; end if;
 answer:=left(trim(coalesce(p_answer,'')),1200);
 if s->>'kind'='quiz' then
  if answer !~ '^[0-4]$' or answer::int>=jsonb_array_length(s->'options') then raise exception 'Selecciona una respuesta válida' using errcode='P0001'; end if;
  is_correct:=answer::int=(s->>'correctIndex')::int;
  earned:=case when is_correct then 20 else 0 end;
  msg:=case when is_correct then '¡Correcto! +20 puntos. ' else 'Revisa este refuerzo: ' end||coalesce(s->>'feedback','');
  answer:=(s->'options')->>answer::int;
 elsif s->>'kind'='challenge' then
  if length(answer)<3 then raise exception 'Describe qué hiciste o qué harás' using errcode='P0001'; end if;
  msg:='Respuesta registrada. El reto es una declaración del participante.';
 else
  answer:='Actividad marcada como realizada';
  msg:='Actividad registrada.';
 end if;
 new_points:=e.points+earned;
 if e.next_step+1=total then
  finished:=now();
  select count(*)::int*20 into max_points from jsonb_array_elements(d->'steps') where value->>'kind'='quiz';
  if coalesce((d->>'certificate')::boolean,false) and (max_points=0 or new_points*100>=max_points*(d->>'passing')::int) then cert:=gen_random_uuid(); end if;
 end if;
 update public.hlr_enrollments set next_step=e.next_step+1,points=new_points,answers=e.answers||jsonb_build_array(jsonb_build_object('title',s->>'title','day',s->>'day','kind',s->>'kind','answer',answer,'correct',is_correct,'points',earned,'at',now())),finished_at=finished,certificate=cert,last_request=p_request,last_feedback=jsonb_build_object('message',msg,'correct',is_correct,'points',earned) where id=e.id;
 return public.hlr_state(p_hash,p_user);
end $$;

revoke all on function public.hlr_state(text,uuid),public.hlr_enroll(text,text,text,uuid),public.hlr_submit(text,uuid,integer,uuid,text) from public,anon,authenticated;
grant execute on function public.hlr_state(text,uuid),public.hlr_enroll(text,text,text,uuid),public.hlr_submit(text,uuid,integer,uuid,text) to service_role;
commit;
