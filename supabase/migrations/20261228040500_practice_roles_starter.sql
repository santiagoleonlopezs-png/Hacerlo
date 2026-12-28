-- Preserve existing grants and security; only replace the two service-role entry points.
create or replace function public.hla_start(p_token text,p_hash text,p_participant text,p_user_id uuid)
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

create or replace function public.hla_claim(p_hash text,p_operation text,p_text text,p_count integer,p_request uuid,p_ticket_hash text,p_user_id uuid)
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

