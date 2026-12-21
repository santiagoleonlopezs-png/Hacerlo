-- Archivos multimedia de HACERLO: política de organización activa, sin acceso público.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hacerlo-studio-media', 'hacerlo-studio-media', false, 20971520,
 array['image/png','image/jpeg','image/webp','video/mp4','video/webm','audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/webm','audio/ogg','audio/aac']);

create policy "studio_media_read_org"
on storage.objects for select to authenticated
using (
 bucket_id = 'hacerlo-studio-media'
 and array_length(storage.foldername(name),1)=2
 and (storage.foldername(name))[2] in ('avatars','audio')
 and public.is_org_member(case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then (storage.foldername(name))[1]::uuid else null end)
);

create policy "studio_media_insert_org"
on storage.objects for insert to authenticated
with check (
 bucket_id = 'hacerlo-studio-media'
 and array_length(storage.foldername(name),1)=2
 and (storage.foldername(name))[2] in ('avatars','audio')
 and public.can_edit_org(case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then (storage.foldername(name))[1]::uuid else null end)
 and storage.filename(name) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}--[a-z0-9._-]{1,105}$'
);
-- No se conceden permisos UPDATE/DELETE: un recurso reutilizado no se sobrescribe ni se borra accidentalmente.

