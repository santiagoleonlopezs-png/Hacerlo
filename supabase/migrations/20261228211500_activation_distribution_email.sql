-- La distribución común usa el historial y tracking del Centro de Activación.
-- No cambia las políticas de lectura ni concede acceso a roles nuevos.
alter table public.activation_sends
  drop constraint activation_sends_kind_check,
  add constraint activation_sends_kind_check check (kind in ('comunicacion','reconocimiento','distribucion')),
  drop constraint activation_sends_manual_email_count_check,
  add constraint activation_sends_manual_email_count_check check (manual_email_count between 0 and 20);

-- Reserva atómica de cuota externa para todos los envíos, incluso concurrentes.
-- Cuenta los intentos registrados (incluidos los fallidos), no solo aceptaciones.
-- Las escrituras pasan por el servicio autorizado existente.
create function public.activation_external_quota() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  used bigint;
  utc_midnight timestamptz := date_trunc('day', now(), 'UTC');
begin
  if new.manual_email_count = 0 then
    return new;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('activation_external:' || new.sender_user_id::text, 0));
  select coalesce(sum(manual_email_count),0) into used
  from public.activation_sends
  where sender_user_id = new.sender_user_id
    and submitted_at >= utc_midnight
    and manual_email_count > 0;
  if used + new.manual_email_count > 20 then
    raise exception 'ACTIVATION_EXTERNAL_QUOTA' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.activation_external_quota() from public, anon, authenticated;
grant execute on function public.activation_external_quota() to service_role;
create trigger activation_external_quota_before_insert
  before insert on public.activation_sends
  for each row execute function public.activation_external_quota();

create index if not exists activation_sends_external_quota_idx
  on public.activation_sends(sender_user_id,submitted_at)
  where manual_email_count > 0;
