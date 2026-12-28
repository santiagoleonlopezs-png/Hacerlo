-- Pilot: isolated practice links. Apply only when the public worker is deployed.
-- No permissions on the initiative, survey, or audience data are granted to participants.
begin;
create schema if not exists hla_private;
revoke all on schema hla_private from public;
create table public.hla_links (
 id uuid primary key default gen_random_uuid(),
 initiative_id uuid not null references public.initiatives(id) on delete cascade,
 token text not null unique check (token ~ '^[a-f0-9]{64}$'),
 scenario jsonb not null check (jsonb_typeof(scenario)='object' and octet_length(scenario::text)<=16000),
 topic text not null default '' check (length(topic)<=600),
 audience_ids jsonb not null default '[]' check(jsonb_typeof(audience_ids)='array' and jsonb_array_length(audience_ids)<=500),
 behavior_ids jsonb not null default '[]' check(jsonb_typeof(behavior_ids)='array' and jsonb_array_length(behavior_ids)<=500),
 mode text not null check(mode in ('voice','chat')),
 identity_mode text not null default 'code' check(identity_mode in ('account','code','name')),
 difficulty text not null check(difficulty in ('inicial','media','alta')),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '7 days',
 active boolean not null default true,
 max_attempts integer not null default 25 check(max_attempts between 1 and 50),
 attempts integer not null default 0 check(attempts>=0 and attempts<=max_attempts)
);
create index hla_links_initiative_idx on public.hla_links(initiative_id,created_at desc);
create table public.hla_attempts (
 id uuid primary key default gen_random_uuid(),
 link_id uuid not null references public.hla_links(id) on delete cascade,
 session_hash text not null unique check(session_hash ~ '^[a-f0-9]{64}$'),
 participant text not null default '' check(length(participant)<=120),
 participant_user_id uuid, -- only the verified Supabase Auth user ID, never supplied by the visitor
 answers jsonb not null default '[]'::jsonb check(jsonb_typeof(answers)='array' and jsonb_array_length(answers)<=10 and octet_length(answers::text)<=100000),
 started_at timestamptz not null default now(),
 finished_at timestamptz,
 status text not null default 'active' check(status in ('active','completed','closed')),
 history jsonb not null default '[]'::jsonb check(jsonb_typeof(history)='array' and octet_length(history::text)<=31000),
 responses integer not null default 0 check(responses between 0 and 10),
 requests integer not null default 0 check(requests between 0 and 15),
 ticket_hash text unique, ticket_used boolean not null default false,
 pending_op text, pending_request uuid, leased_until timestamptz,
 last_request uuid, last_result jsonb, evaluation jsonb
);
create index hla_attempts_active_idx on public.hla_attempts(started_at) where status='active';
create index hla_attempts_link_idx on public.hla_attempts(link_id,started_at desc);
alter table public.hla_links enable row level security;
alter table public.hla_attempts enable row level security;
revoke all on public.hla_links, public.hla_attempts from public,anon,authenticated;
grant select,insert,update,delete on public.hla_links,public.hla_attempts to service_role;

-- Admin edge and public link edge call these with service_role only. Row locks impose a real,
-- shared quota and ensure concurrent requests cannot allocate duplicate turns.
create function public.hla_start(p_token text,p_hash text,p_participant text,p_user_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare l public.hla_links%rowtype; a public.hla_attempts%rowtype; identity_value text;
begin
 select * into l from public.hla_links where token=p_token for update;
 if not found or not l.active or l.expires_at<=now() then raise exception 'Enlace vencido o cerrado' using errcode='P0001'; end if;
 if l.attempts>=l.max_attempts then raise exception 'Se alcanzó el límite de prácticas del enlace' using errcode='P0001'; end if;
 if l.identity_mode='account' and p_user_id is null then raise exception 'Debes iniciar sesión' using errcode='P0001'; end if;
 if l.identity_mode<>'account' and p_user_id is not null then raise exception 'Identificación no válida' using errcode='P0001'; end if;
 identity_value:=left(trim(coalesce(p_participant,'')),120);
 if identity_value='' then raise exception 'Identificación requerida' using errcode='P0001'; end if;
 update public.hla_links set attempts=attempts+1 where id=l.id;
 insert into public.hla_attempts(link_id,session_hash,participant,participant_user_id,history) values(l.id,p_hash,identity_value,p_user_id,case when l.scenario->>'starter'='participant' then '[]'::jsonb else jsonb_build_array(jsonb_build_object('role','character','text',l.scenario->>'opening')) end) returning * into a;
 return jsonb_build_object('mode',l.mode,'scenario',jsonb_build_object('title',l.scenario->>'title','role',l.scenario->>'role','participantRole',coalesce(l.scenario->>'participantRole','Participante'),'starter',coalesce(l.scenario->>'starter','character'),'situation',l.scenario->>'situation','opening',l.scenario->>'opening'));
end; $$;

create function public.hla_claim(p_hash text,p_operation text,p_text text,p_count integer,p_request uuid,p_ticket_hash text,p_user_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare a public.hla_attempts%rowtype; l public.hla_links%rowtype; last_role text;
begin
 select * into a from public.hla_attempts where session_hash=p_hash for update;
 if not found then raise exception 'Sesión inválida' using errcode='P0001'; end if;
 if a.participant_user_id is distinct from p_user_id then raise exception 'La sesión no pertenece a tu cuenta' using errcode='P0001'; end if;
 select * into l from public.hla_links where id=a.link_id;
 if not found or not l.active or l.expires_at<=now() or a.started_at<=now()-interval '2 hours' then raise exception 'La práctica ha expirado' using errcode='P0001'; end if;
 if a.last_request=p_request and a.last_result is not null then return jsonb_build_object('cached',a.last_result); end if;
 if a.status<>'active' then raise exception 'Práctica ya finalizada' using errcode='P0001'; end if;
 if a.leased_until>now() then raise exception 'Ya se está procesando una respuesta' using errcode='P0001'; end if;
 if a.requests>=15 then raise exception 'Límite de solicitudes de esta práctica' using errcode='P0001'; end if;
 if p_operation not in ('turn','evaluate') or p_count<1 or p_count>10 then raise exception 'Operación no válida' using errcode='P0001'; end if;
 last_role:=a.history -> (-1) ->> 'role';
 if p_count=a.responses+1 and (last_role='character' or (a.responses=0 and jsonb_array_length(a.history)=0 and l.scenario->>'starter'='participant')) then
   if trim(coalesce(p_text,''))='' or length(p_text)>1200 then raise exception 'Respuesta no válida' using errcode='P0001'; end if;
   a.answers:=a.answers||jsonb_build_array(jsonb_build_object('prompt',coalesce(a.history -> (-1) ->> 'text',l.scenario->>'situation'),'answer',trim(p_text),'at',now()));
   a.history:=a.history||jsonb_build_array(jsonb_build_object('role','participant','text',trim(p_text)));a.responses:=a.responses+1;
 elsif p_count<>a.responses then raise exception 'La conversación cambió; reintenta' using errcode='P0001';
 elsif p_operation='turn' and (last_role<>'participant' or a.history -> (-1) ->> 'text'<>trim(coalesce(p_text,''))) then raise exception 'Respuesta pendiente diferente' using errcode='P0001';
 end if;
 if p_operation='turn' and a.responses>=10 then raise exception 'Finaliza la práctica' using errcode='P0001'; end if;
 if a.responses<1 then raise exception 'Registra al menos una respuesta' using errcode='P0001'; end if;
 update public.hla_attempts set history=a.history,answers=a.answers,responses=a.responses,requests=requests+1,ticket_hash=p_ticket_hash,ticket_used=false,pending_op=p_operation,pending_request=p_request,leased_until=now()+interval '140 seconds' where id=a.id;
 return jsonb_build_object('claimed',true);
end; $$;

-- The only anonymous RPC consumes a random one-time, short-lived worker capability.
-- Participants never receive it. Privileged implementation lives outside exposed schemas.
create function hla_private.consume(p_ticket_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.hla_attempts%rowtype; l public.hla_links%rowtype;
begin
 if p_ticket_hash is null or p_ticket_hash !~ '^[a-f0-9]{64}$' then return null; end if;
 select * into a from public.hla_attempts where ticket_hash=p_ticket_hash and not ticket_used and status='active' and leased_until>now() for update;
 if not found then return null; end if;
 select * into l from public.hla_links where id=a.link_id;
 if not found or not l.active or l.expires_at<=now() then return null; end if;
 update public.hla_attempts set ticket_used=true where id=a.id;
 return jsonb_build_object('scenario',l.scenario,'history',a.history,'operation',a.pending_op,'difficulty',l.difficulty);
end; $$;
revoke all on function hla_private.consume(text) from public,anon,authenticated;
grant usage on schema hla_private to anon,authenticated;
grant execute on function hla_private.consume(text) to anon,authenticated;
create function public.hla_consume_ticket(p_ticket_hash text) returns jsonb
language sql security invoker set search_path='' as $$ select hla_private.consume(p_ticket_hash); $$;
revoke all on function public.hla_consume_ticket(text) from public,anon,authenticated;
grant execute on function public.hla_consume_ticket(text) to anon,authenticated;

-- Commit only to the active lease; repeated successful requests can return their cached result.
create function public.hla_finish(p_hash text,p_ticket_hash text,p_result jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare a public.hla_attempts%rowtype; l public.hla_links%rowtype; stored jsonb;
begin
 select * into a from public.hla_attempts where session_hash=p_hash and ticket_hash=p_ticket_hash and status='active' for update;
 if not found then raise exception 'La solicitud ya no está activa' using errcode='P0001'; end if;
 select * into l from public.hla_links where id=a.link_id;
 if p_result is null or not l.active or l.expires_at<=now() then
   update public.hla_attempts set ticket_hash=null,pending_op=null,pending_request=null,leased_until=null where id=a.id;
   return null;
 end if;
 if not a.ticket_used or a.leased_until<=now() then raise exception 'La solicitud expiró' using errcode='P0001'; end if;
 if a.pending_op='turn' and jsonb_typeof(p_result->'reply')='string' and length(p_result->>'reply') between 1 and 1200 then
   update public.hla_attempts set history=history||jsonb_build_array(jsonb_build_object('role','character','text',p_result->>'reply')),last_request=pending_request,last_result=p_result,ticket_hash=null,pending_op=null,pending_request=null,leased_until=null where id=a.id;
 elsif a.pending_op='evaluate' and jsonb_typeof(p_result->'evaluation')='object' then
   -- Keep formative results and separately captured participant answers/context. Clear transient working history.
   select jsonb_set(p_result->'evaluation','{assessments}',coalesce(jsonb_agg(item-'evidence'),'[]'::jsonb))
     into stored from jsonb_array_elements(p_result->'evaluation'->'assessments') item;
   update public.hla_attempts set status='completed',finished_at=now(),evaluation=stored,history='[]'::jsonb,last_request=pending_request,last_result=jsonb_build_object('evaluation',stored),ticket_hash=null,pending_op=null,pending_request=null,leased_until=null where id=a.id;
 else raise exception 'Resultado no válido' using errcode='P0001';
 end if;
 return p_result;
end; $$;

create function public.hla_close(p_link uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
 update public.hla_links set active=false where id=p_link;
 update public.hla_attempts set status='closed',history='[]',last_result=null,ticket_hash=null,leased_until=null where link_id=p_link and status='active';
end; $$;
create function public.hla_cleanup() returns void
language sql security invoker set search_path='' as $$
 update public.hla_attempts a set status='closed',history='[]',last_result=null,ticket_hash=null,leased_until=null
 where status='active' and (started_at<now()-interval '2 hours' or exists(select 1 from public.hla_links l where l.id=a.link_id and (not l.active or l.expires_at<=now())));
$$;
revoke all on function public.hla_start(text,text,text,uuid),public.hla_claim(text,text,text,integer,uuid,text,uuid),public.hla_finish(text,text,jsonb),public.hla_close(uuid),public.hla_cleanup() from public,anon,authenticated;
grant execute on function public.hla_start(text,text,text,uuid),public.hla_claim(text,text,text,integer,uuid,text,uuid),public.hla_finish(text,text,jsonb),public.hla_close(uuid),public.hla_cleanup() to service_role;
commit;

