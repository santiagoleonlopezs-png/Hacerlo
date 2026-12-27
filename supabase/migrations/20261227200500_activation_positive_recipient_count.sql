-- La cantidad refleja el total de correos únicos de la activación, no el tamaño de un lote.
alter table public.activation_sends
  drop constraint activation_sends_recipient_count_check,
  add constraint activation_sends_recipient_count_check check (recipient_count >= 1),
  add column if not exists dispatch_cursor text;

comment on column public.activation_sends.dispatch_cursor is
  'Huella temporal de la activación y su siguiente posición. Se consume al continuar el envío.';

-- El seguimiento debe contar toda la activación también cuando supera una página REST.
create function public.activation_delivery_totals(p_activation uuid, p_org uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with items as (
    select delivered_at, opened_at, clicked_at, bounced_at, complained_at,
           suppressed_at, failed_at, delayed_at, coalesce(provider_last_event, 'unknown') as state
    from public.activation_email_items
    where activation_id = p_activation and organization_id = p_org
  ), states as (
    select state, count(*) as num from items group by state
  )
  select jsonb_build_object(
    'delivered_count', count(delivered_at),
    'opened_count', count(opened_at),
    'clicked_count', count(clicked_at),
    'bounced_count', count(bounced_at),
    'complained_count', count(complained_at),
    'suppressed_count', count(suppressed_at),
    'failed_delivery_count', count(failed_at),
    'delayed_count', count(delayed_at),
    'by_state', coalesce((select jsonb_object_agg(state, num) from states), '{}'::jsonb)
  ) from items;
$$;

revoke all on function public.activation_delivery_totals(uuid, uuid) from public, anon, authenticated;
grant execute on function public.activation_delivery_totals(uuid, uuid) to service_role;
