-- Synthetic transaction test; rollback every fixture before the migration commits.
do $test$
declare i uuid; route uuid; enrollment uuid; other_enrollment uuid; participant uuid:=gen_random_uuid(); other_user uuid:=gen_random_uuid(); token text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''); h text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''); h2 text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''); req uuid; v jsonb; s int; n int;
 tutor_step jsonb:='{"kind":"challenge","format":"tutor","day":1,"title":"Tutor ficticio","body":"Escucha antes de responder.","tutorGoal":"Practicar escucha activa."}';
begin
 select id into i from public.initiatives limit 1;
 if i is null then raise exception 'Test needs an existing initiative'; end if;
 if has_table_privilege('anon','public.hlr_tutor_turns','SELECT') or has_table_privilege('authenticated','public.hlr_tutor_turns','SELECT') or has_function_privilege('anon','public.hlr_tutor_action(text,uuid,integer,text,uuid,text)','EXECUTE') or has_function_privilege('authenticated','public.hlr_tutor_action(text,uuid,integer,text,uuid,text)','EXECUTE') or not has_function_privilege('service_role','public.hlr_tutor_action(text,uuid,integer,text,uuid,text)','EXECUTE') or not (select relrowsecurity from pg_class where oid='public.hlr_tutor_turns'::regclass) then raise exception 'Tutor grants/RLS incorrect'; end if;
 begin
  insert into public.hlr_routes(initiative_id,token,definition,status) values(i,token,jsonb_build_object('title','QA ficticio','topic','Escucha','identityMode','account','steps',jsonb_build_array(tutor_step,tutor_step,tutor_step,tutor_step)),'published') returning id into route;
  perform public.hlr_enroll(token,h,'Participante ficticio',participant);
  perform public.hlr_enroll(token,h2,'Otro participante ficticio',other_user);
  select id into enrollment from public.hlr_enrollments where session_hash=h;
  select id into other_enrollment from public.hlr_enrollments where session_hash=h2;
  begin perform public.hlr_tutor_action(h,other_user,0,'history',null,'');raise exception 'Expected cross-account denial' using errcode='P7778';exception when sqlstate 'P0001' then null;end;
  begin perform public.hlr_tutor_action(h,participant,1,'history',null,'');raise exception 'Expected inactive-step denial' using errcode='P7778';exception when sqlstate 'P0001' then null;end;
  for s in 0..2 loop
   for n in 1..8 loop
    req:=gen_random_uuid();
    v:=public.hlr_tutor_action(h,participant,s,'claim',req,'¿Cómo puedo practicar?');
    if v->>'goal'<>'Practicar escucha activa.' or (v->>'remaining')::int<>8-n then raise exception 'Incorrect context or quota'; end if;
    if s=1 and n=1 and (jsonb_array_length(v->'prior')<>1 or jsonb_array_length(v->'previousTurns')<>3) then raise exception 'Missing prior context'; end if;
    if n=1 then begin perform public.hlr_tutor_action(h,participant,s,'claim',gen_random_uuid(),'Consulta simultánea');raise exception 'Expected pending denial' using errcode='P7778';exception when sqlstate 'P0001' then null;end; end if;
    v:=public.hlr_tutor_action(h,participant,s,'finish',req,'Practica una pregunta abierta.');
    if jsonb_array_length(v->'history')<>n then raise exception 'History incorrect'; end if;
    v:=public.hlr_tutor_action(h,participant,s,'claim',req,'¿Cómo puedo practicar?');if v->>'cached'<>'true' then raise exception 'Cache missing'; end if;
   end loop;
   begin perform public.hlr_tutor_action(h,participant,s,'claim',gen_random_uuid(),'Consulta extra');raise exception 'Expected step quota denial' using errcode='P7778';exception when sqlstate 'P0001' then null;end;
   v:=public.hlr_submit(h,participant,s,gen_random_uuid(),'Escuchar antes de responder');if (v->>'next')::int<>s+1 then raise exception 'Submit did not advance';end if;
  end loop;
  begin perform public.hlr_tutor_action(h,participant,3,'claim',gen_random_uuid(),'Consulta extra');raise exception 'Expected route quota denial' using errcode='P7778';exception when sqlstate 'P0001' then null;end;
  v:=public.hlr_tutor_action(h2,other_user,0,'history',null,'');if jsonb_array_length(v->'history')<>0 then raise exception 'Other enrollment leaked';end if;
  v:=public.hlr_tutor_summary(route);if (v->>enrollment::text)::int<>24 or v ? other_enrollment::text then raise exception 'Summary incorrect';end if;
  update public.hlr_routes set status='closed' where id=route;
  begin perform public.hlr_tutor_action(h2,other_user,0,'claim',gen_random_uuid(),'Consulta cerrada');raise exception 'Expected closed denial' using errcode='P7778';exception when sqlstate 'P0001' then null;end;
  raise exception 'All tutor checks passed; rollback fixtures' using errcode='P7777';
 exception when sqlstate 'P7777' then null;
 end;
 if exists(select 1 from public.hlr_routes where id=route) then raise exception 'Fixtures were not rolled back';end if;
end $test$;
