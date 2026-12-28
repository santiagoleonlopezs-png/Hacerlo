-- Tutor turns are private to each enrollment. Apply after learning_routes.sql and learning_video.sql.
begin;
create table public.hlr_tutor_turns (
 enrollment_id uuid not null references public.hlr_enrollments(id) on delete cascade,
 step integer not null check(step between 0 and 24),
 request_id uuid not null,
 question text not null check(length(question) between 3 and 1200),
 reply text check(length(reply) between 1 and 1800),
 status text not null default 'pending' check(status in ('pending','answered','failed')),
 created_at timestamptz not null default now(),
 primary key(enrollment_id,request_id),
 check((status='answered')=(reply is not null))
);
create index hlr_tutor_turns_step on public.hlr_tutor_turns(enrollment_id,step,created_at);
alter table public.hlr_tutor_turns enable row level security;
revoke all on public.hlr_tutor_turns from public,anon,authenticated;
grant select,insert,update,delete on public.hlr_tutor_turns to service_role;

-- The same enrollment row serializes reservations, including across devices. No network call in a transaction.
create function public.hlr_tutor_action(p_hash text,p_user uuid,p_step integer,p_action text,p_request uuid,p_text text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare e public.hlr_enrollments%rowtype; r public.hlr_routes%rowtype; s jsonb; t public.hlr_tutor_turns%rowtype; n integer; history jsonb; prior jsonb; previous_turns jsonb;
begin
 select * into e from public.hlr_enrollments where session_hash=p_hash;
 if not found or e.participant_user_id is distinct from p_user then raise exception 'Sesión no válida' using errcode='P0001'; end if;
 select * into r from public.hlr_routes where id=e.route_id for share;
 select * into e from public.hlr_enrollments where session_hash=p_hash for update;
 if not found or e.participant_user_id is distinct from p_user then raise exception 'Sesión no válida' using errcode='P0001'; end if;
 s:=(r.definition->'steps')->p_step;
 if r.status<>'published' or e.finished_at is not null or p_step<>e.next_step or s is null or s->>'format' is distinct from 'tutor' or e.started_at+make_interval(days=>greatest(0,(s->>'day')::int-1))>now() then raise exception 'Tutor no disponible en esta actividad' using errcode='P0001'; end if;
 -- A stale reservation consumes quota but does not permanently block the participant.
 update public.hlr_tutor_turns set status='failed' where enrollment_id=e.id and status='pending' and created_at<now()-interval '60 seconds';
 if p_action='claim' then
  if p_request is null or length(trim(coalesce(p_text,''))) not between 3 and 1200 then raise exception 'Escribe entre 3 y 1200 caracteres' using errcode='P0001'; end if;
  select * into t from public.hlr_tutor_turns where enrollment_id=e.id and request_id=p_request;
  if found then
   if t.step<>p_step or t.question<>p_text then raise exception 'Solicitud no válida' using errcode='P0001'; end if;
   if t.status='answered' then return jsonb_build_object('cached',true,'reply',t.reply); end if;
   if t.status='pending' then raise exception 'El tutor está preparando la respuesta' using errcode='P0001'; end if;
   raise exception 'Reintenta con una solicitud nueva' using errcode='P0001';
  end if;
  if exists(select 1 from public.hlr_tutor_turns where enrollment_id=e.id and status='pending') then raise exception 'El tutor está preparando la respuesta' using errcode='P0001'; end if;
  if (select count(*) from public.hlr_tutor_turns where enrollment_id=e.id and step=p_step)>=8 or (select count(*) from public.hlr_tutor_turns where enrollment_id=e.id)>=24 then raise exception 'Alcanzaste el límite de conversaciones de esta ruta' using errcode='P0001'; end if;
  insert into public.hlr_tutor_turns(enrollment_id,step,request_id,question) values(e.id,p_step,p_request,p_text);
 elsif p_action in ('finish','fail') then
  update public.hlr_tutor_turns set status=case when p_action='finish' then 'answered' else 'failed' end,reply=case when p_action='finish' then left(trim(p_text),1800) else null end where enrollment_id=e.id and step=p_step and request_id=p_request and status='pending';
  if not found then raise exception 'Solicitud de tutor vencida' using errcode='P0001'; end if;
 elsif p_action<>'history' then raise exception 'Acción no válida' using errcode='P0001'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('question',question,'reply',reply) order by created_at,request_id),'[]'::jsonb) into history from public.hlr_tutor_turns where enrollment_id=e.id and step=p_step and status='answered';
 select least(8-(select count(*) from public.hlr_tutor_turns where enrollment_id=e.id and step=p_step),24-(select count(*) from public.hlr_tutor_turns where enrollment_id=e.id)) into n;
 if p_action='claim' then
  select coalesce(jsonb_agg(v order by ord),'[]'::jsonb) into prior from (select jsonb_build_object('title',value->>'title','answer',left(value->>'answer',400),'correct',value->'correct') v,ord from jsonb_array_elements(e.answers) with ordinality as items(value,ord) where value->>'kind' in ('quiz','challenge') order by ord desc limit 5) a;
  select coalesce(jsonb_agg(v order by created_at),'[]'::jsonb) into previous_turns from (select jsonb_build_object('question',left(question,400),'reply',left(reply,600)) v,created_at from public.hlr_tutor_turns where enrollment_id=e.id and step<p_step and status='answered' order by created_at desc limit 3) a;
  return jsonb_build_object('previousTurns',previous_turns,'topic',r.definition->>'topic','goal',s->>'tutorGoal','materials',s->>'body','history',history,'prior',prior,'remaining',greatest(0,n));
 end if;
 return jsonb_build_object('history',history,'remaining',greatest(0,n));
end $$;
revoke all on function public.hlr_tutor_action(text,uuid,integer,text,uuid,text) from public,anon,authenticated;
grant execute on function public.hlr_tutor_action(text,uuid,integer,text,uuid,text) to service_role;
create function public.hlr_tutor_summary(p_route uuid) returns jsonb language sql security invoker set search_path='' as $$
 select coalesce(jsonb_object_agg(enrollment_id,turns),'{}'::jsonb) from (
  select e.id enrollment_id,count(t.request_id) filter(where t.status='answered') turns
  from public.hlr_enrollments e join public.hlr_tutor_turns t on t.enrollment_id=e.id
  where e.route_id=p_route group by e.id
 ) a;
$$;
revoke all on function public.hlr_tutor_summary(uuid) from public,anon,authenticated;
grant execute on function public.hlr_tutor_summary(uuid) to service_role;
commit;
