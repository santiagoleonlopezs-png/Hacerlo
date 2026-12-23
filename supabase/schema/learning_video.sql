-- Additive, private video learning; no changes to existing routes or answers.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('hacerlo-learning-video','hacerlo-learning-video',false,41943040,array['video/mp4','video/webm'])
on conflict(id) do nothing;
create policy "Learning video editor upload" on storage.objects for insert to authenticated
with check(bucket_id='hacerlo-learning-video' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm)$' and
exists(select 1 from public.initiatives i where i.id::text=split_part(storage.objects.name,'/',1) and public.can_edit_org(i.organization_id)));
create policy "Learning video editor read" on storage.objects for select to authenticated
using(bucket_id='hacerlo-learning-video' and exists(select 1 from public.initiatives i where i.id::text=split_part(storage.objects.name,'/',1) and public.can_edit_org(i.organization_id)));
-- No public access, overwrite or delete policy: published copies remain playable.
alter table public.hlr_enrollments add column if not exists video_progress jsonb not null default '{}'::jsonb
check(jsonb_typeof(video_progress)='object' and octet_length(video_progress::text)<=250000);

create function public.hlr_video_event(p_hash text,p_user uuid,p_step integer,p_event text,p_from numeric,p_to numeric,p_answer text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.hlr_enrollments%rowtype; r public.hlr_routes%rowtype; s jsonb; v jsonb; q jsonb; p jsonb; seg jsonb;
duration numeric; watched numeric:=0; threshold numeric; ranges nummultirange:='{}'::nummultirange; a numrange; packed jsonb:='[]'::jsonb;
position numeric; eligible boolean; ended boolean; correct boolean; answer_idx integer; t timestamptz:=clock_timestamp(); elapsed numeric; credit numeric; fragment numrange;
begin
 select * into e from public.hlr_enrollments where session_hash=p_hash;
 if not found or e.participant_user_id is distinct from p_user then raise exception 'Sesión no válida' using errcode='P0001';end if;
 select * into r from public.hlr_routes where id=e.route_id for share;
 select * into e from public.hlr_enrollments where session_hash=p_hash for update;
 if not found or e.participant_user_id is distinct from p_user then raise exception 'Sesión no válida' using errcode='P0001';end if;
 s:=r.definition->'steps'->e.next_step;
 if r.status<>'published' or e.finished_at is not null or p_step<>e.next_step or s->>'kind' is distinct from 'video' or e.started_at+make_interval(days=>greatest(0,(s->>'day')::int-1))>now() then raise exception 'El video no está disponible' using errcode='P0001';end if;
 v:=s->'video';q:=v->'question';duration:=(v->>'duration')::numeric;threshold:=(v->>'threshold')::numeric;
 p:=coalesce(e.video_progress->p_step::text,'{}'::jsonb);position:=coalesce((p->>'position')::numeric,0);ended:=coalesce((p->>'ended')::boolean,false);
 for seg in select value from jsonb_array_elements(coalesce(p->'ranges','[]'::jsonb)) loop
  ranges:=ranges+nummultirange(numrange((seg->>0)::numeric,(seg->>1)::numeric,'[)'));
 end loop;
 if p_event='open' then
  p:=p||jsonb_build_object('startedAt',coalesce(p->>'startedAt',t::text),'lastAt',t,'credit',0.75);
 elsif p_event='watch' then
  if not (p ? 'lastAt') then raise exception 'Inicia la reproducción primero' using errcode='P0001';end if;
  elapsed:=greatest(0,extract(epoch from t-(p->>'lastAt')::timestamptz));
  credit:=least(30,coalesce((p->>'credit')::numeric,0)+elapsed*2.1);
  if p_from is null or p_to is null or p_from<0 or p_to<p_from or p_to>duration+0.25 or p_to-p_from>15 then raise exception 'Fragmento de reproducción no válido. Reproduce de nuevo ese tramo.' using errcode='P0001';end if;
  fragment:=numrange(least(duration,p_from),least(duration,p_to),'[)');
  if p_to>p_from and not (ranges @> fragment) then
   if p_to-p_from>credit+0.75 then raise exception 'Fragmento de reproducción no válido. Reproduce de nuevo ese tramo.' using errcode='P0001';end if;
   ranges:=ranges+nummultirange(fragment);credit:=greatest(0,credit-(p_to-p_from));
  end if;
  position:=least(duration,p_to);ended:=ended or (position>=duration-0.15 and p_to>p_from);
  p:=p||jsonb_build_object('lastAt',t,'credit',credit);
 elsif p_event<>'answer' then raise exception 'Evento no válido' using errcode='P0001';end if;
 for a in select unnest(ranges) loop
  watched:=watched+upper(a)-lower(a);
  packed:=packed||jsonb_build_array(jsonb_build_array(lower(a),upper(a)));
 end loop;
 eligible:=q is not null and q<>'null'::jsonb and (watched>=greatest(duration*threshold/100-0.1,0.5) or (case when q->>'at' <> 'end' then ranges @> (q->>'at')::numeric else false end));
 if p_event='answer' then
  if not eligible then raise exception 'La pregunta todavía no está habilitada' using errcode='P0001';end if;
  if not (p ? 'answer') then
   if coalesce(p_answer,'') !~ '^[0-4]$' or p_answer::int>=jsonb_array_length(q->'options') then raise exception 'Selecciona una respuesta válida' using errcode='P0001';end if;
   answer_idx:=p_answer::int;correct:=answer_idx=(q->>'correctIndex')::int;
   p:=p||jsonb_build_object('answer',q->'options'->>answer_idx,'answerIndex',answer_idx,'correct',correct,'feedback',q->>'feedback','answeredAt',t);
  end if;
 end if;
 p:=p||jsonb_build_object('ranges',packed,'position',position,'watchedSeconds',round(watched,3),'ended',ended,'questionReady',eligible,'completed',watched>=greatest(duration*threshold/100-0.1,0.5) and (q is null or q='null'::jsonb or p ? 'answer'));
 update public.hlr_enrollments set video_progress=jsonb_set(video_progress,array[p_step::text],p,true) where id=e.id;
 return p-'ranges'-'lastAt'-'credit';
end $$;
revoke all on function public.hlr_video_event(text,uuid,integer,text,numeric,numeric,text) from public,anon,authenticated;
grant execute on function public.hlr_video_event(text,uuid,integer,text,numeric,numeric,text) to service_role;
create or replace function public.hlr_state(p_hash text,p_user uuid) returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.hlr_enrollments%rowtype; r public.hlr_routes%rowtype; s jsonb; d jsonb; available timestamptz; total integer; max_points integer;
begin
 select * into e from public.hlr_enrollments where session_hash=p_hash;
 if not found or e.participant_user_id is distinct from p_user then raise exception 'Sesión no válida' using errcode='P0001'; end if;
 select * into r from public.hlr_routes where id=e.route_id;
 d:=r.definition; total:=jsonb_array_length(d->'steps');
 select count(*)::int*20 into max_points from jsonb_array_elements(d->'steps') where value->>'kind'='quiz' or (value->>'kind'='video' and jsonb_typeof(value->'video'->'question')='object');
 s:=(d->'steps')->e.next_step;
 if s is not null then available:=e.started_at+make_interval(days=>greatest(0,(s->>'day')::int-1)); end if;
 return jsonb_build_object('title',d->>'title','participant',e.participant,'next',e.next_step,'total',total,'points',e.points,'maxPoints',max_points,'completed',e.finished_at is not null,'closed',r.status<>'published','certificate',e.certificate,'finishedAt',e.finished_at,'availableAt',available,'feedback',e.last_feedback,'videoProgress',coalesce(e.video_progress->e.next_step::text,'{}'::jsonb)-'ranges'-'lastAt'-'credit','step',case when r.status='published' and available<=now() then case when s->>'kind'='video' then jsonb_set(s,'{video,question}',case when jsonb_typeof(s->'video'->'question')='object' then (s->'video'->'question')-'correctIndex'-'feedback' else 'null'::jsonb end,true) else s-'correctIndex'-'feedback' end else null end);
end $$;

create or replace function public.hlr_submit(p_hash text,p_user uuid,p_step integer,p_request uuid,p_answer text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.hlr_enrollments%rowtype; r public.hlr_routes%rowtype; s jsonb; d jsonb; answer text; earned integer:=0; is_correct boolean; msg text; total integer; max_points integer; new_points integer; cert uuid; finished timestamptz; vp jsonb;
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
 elsif s->>'kind'='video' then
  vp:=e.video_progress->p_step::text;
  if not coalesce((vp->>'completed')::boolean,false) then raise exception 'Debes completar el porcentaje requerido y responder la pregunta del video' using errcode='P0001';end if;
  answer:=coalesce(vp->>'answer','Video completado');
  is_correct:=(vp->>'correct')::boolean;earned:=case when is_correct then 20 else 0 end;
  msg:='Video completado. '||coalesce(vp->>'feedback','');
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
  select count(*)::int*20 into max_points from jsonb_array_elements(d->'steps') where value->>'kind'='quiz' or (value->>'kind'='video' and jsonb_typeof(value->'video'->'question')='object');
  if coalesce((d->>'certificate')::boolean,false) and (max_points=0 or new_points*100>=max_points*(d->>'passing')::int) then cert:=gen_random_uuid(); end if;
 end if;
 update public.hlr_enrollments set next_step=e.next_step+1,points=new_points,answers=e.answers||jsonb_build_array(jsonb_build_object('title',s->>'title','day',s->>'day','kind',s->>'kind','answer',answer,'correct',is_correct,'points',earned,'at',now())),finished_at=finished,certificate=cert,last_request=p_request,last_feedback=jsonb_build_object('message',msg,'correct',is_correct,'points',earned) where id=e.id;
 return public.hlr_state(p_hash,p_user);
end $$;


commit;
