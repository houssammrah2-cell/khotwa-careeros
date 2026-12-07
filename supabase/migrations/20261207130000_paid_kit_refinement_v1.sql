alter table public.payment_orders
  add column if not exists refinement_reserved_at timestamptz,
  add column if not exists refinement_used_at timestamptz,
  add column if not exists refinement_reservation_token uuid;

create or replace function public.reserve_paid_kit_refinement(
  p_user_id uuid,
  p_order_id uuid,
  p_reservation_token uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_rows integer := 0;
begin
  update public.payment_orders
  set refinement_reserved_at = pg_catalog.now(),
      refinement_reservation_token = p_reservation_token,
      updated_at = pg_catalog.now()
  where id = p_order_id
    and user_id = p_user_id
    and status = 'used'
    and refinement_used_at is null
    and (
      refinement_reserved_at is null
      or refinement_reserved_at < pg_catalog.now() - interval '30 minutes'
    );

  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

create or replace function public.complete_paid_kit_refinement(
  p_user_id uuid,
  p_order_id uuid,
  p_reservation_token uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_rows integer := 0;
begin
  update public.payment_orders
  set refinement_used_at = pg_catalog.now(),
      refinement_reserved_at = null,
      refinement_reservation_token = null,
      updated_at = pg_catalog.now()
  where id = p_order_id
    and user_id = p_user_id
    and status = 'used'
    and refinement_used_at is null
    and refinement_reservation_token = p_reservation_token;

  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

create or replace function public.release_paid_kit_refinement(
  p_user_id uuid,
  p_order_id uuid,
  p_reservation_token uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_rows integer := 0;
begin
  update public.payment_orders
  set refinement_reserved_at = null,
      refinement_reservation_token = null,
      updated_at = pg_catalog.now()
  where id = p_order_id
    and user_id = p_user_id
    and status = 'used'
    and refinement_used_at is null
    and refinement_reservation_token = p_reservation_token;

  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

revoke all on function public.reserve_paid_kit_refinement(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.complete_paid_kit_refinement(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.release_paid_kit_refinement(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.reserve_paid_kit_refinement(uuid, uuid, uuid) to service_role;
grant execute on function public.complete_paid_kit_refinement(uuid, uuid, uuid) to service_role;
grant execute on function public.release_paid_kit_refinement(uuid, uuid, uuid) to service_role;
