create table public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_reference text not null unique,
  product_code text not null default 'application_kit_v1' check (product_code = 'application_kit_v1'),
  amount_mad integer not null default 99 check (amount_mad = 99),
  currency text not null default 'MAD' check (currency = 'MAD'),
  status text not null default 'awaiting_transfer'
    check (status in ('awaiting_transfer', 'submitted', 'paid', 'reserved', 'used', 'rejected', 'expired')),
  transfer_reference text check (transfer_reference is null or char_length(transfer_reference) between 4 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz,
  reserved_at timestamptz,
  used_at timestamptz
);

create unique index payment_orders_one_open_per_user_idx
  on public.payment_orders (user_id)
  where status in ('awaiting_transfer', 'submitted');

create index payment_orders_user_created_idx
  on public.payment_orders (user_id, created_at desc);

alter table public.payment_orders enable row level security;

create policy "Users can read their own payment orders"
  on public.payment_orders
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.payment_orders from anon, authenticated;
grant select on table public.payment_orders to authenticated;
grant all on table public.payment_orders to service_role;

create or replace function public.reserve_paid_kit_order(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_order_id uuid;
begin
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

create or replace function public.complete_paid_kit_order(p_user_id uuid, p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  update public.payment_orders
  set status = 'used', used_at = pg_catalog.now(), updated_at = pg_catalog.now()
  where id = p_order_id and user_id = p_user_id and status = 'reserved';

  return found;
end;
$$;

create or replace function public.release_paid_kit_order(p_user_id uuid, p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  update public.payment_orders
  set status = 'paid', reserved_at = null, updated_at = pg_catalog.now()
  where id = p_order_id and user_id = p_user_id and status = 'reserved';

  return found;
end;
$$;

revoke all on function public.reserve_paid_kit_order(uuid) from public, anon, authenticated;
revoke all on function public.complete_paid_kit_order(uuid, uuid) from public, anon, authenticated;
revoke all on function public.release_paid_kit_order(uuid, uuid) from public, anon, authenticated;
grant execute on function public.reserve_paid_kit_order(uuid) to service_role;
grant execute on function public.complete_paid_kit_order(uuid, uuid) to service_role;
grant execute on function public.release_paid_kit_order(uuid, uuid) to service_role;
