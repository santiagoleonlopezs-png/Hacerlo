-- Explicitly qualify storage object path (initiatives also has a name column).
begin;
alter policy "Learning video editor upload" on storage.objects
with check(bucket_id='hacerlo-learning-video' and storage.objects.name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm)$' and exists(select 1 from public.initiatives i where i.id::text=split_part(storage.objects.name,'/',1) and public.can_edit_org(i.organization_id)));
alter policy "Learning video editor read" on storage.objects
using(bucket_id='hacerlo-learning-video' and exists(select 1 from public.initiatives i where i.id::text=split_part(storage.objects.name,'/',1) and public.can_edit_org(i.organization_id)));
commit;
