create or replace function public.reserve_paid_kit_order(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_order_id uuid;
begin
  update public.payment_orders
  set status = 'paid', reserved_at = null, updated_at = pg_catalog.now()
  where status = 'reserved'
    and reserved_at < pg_catalog.now() - interval '30 minutes';

  with next_order as (
    select po.id
    from public.payment_orders po
    where po.user_id = p_user_id and po.status = 'paid'
    order by po.paid_at nulls last, po.created_at
    for update skip locked
    limit 1
  )
  update public.payment_orders po
  set status = 'reserved', reserved_at = pg_catalog.now(), updated_at = pg_catalog.now()
  from next_order
  where po.id = next_order.id
  returning po.id into v_order_id;

  return v_order_id;
end;
$$;
