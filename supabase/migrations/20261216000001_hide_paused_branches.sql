-- -----------------------------------------------------------------------------
-- Delivery areas of a branch that is paused ("Stop orders" on the orders board)
-- are no longer listed, so customers are not routed to a branch that would
-- refuse the order. They come back as soon as the branch takes orders again.
-- Same columns and order as before; only the branch filter changes.
-- -----------------------------------------------------------------------------

create or replace function public.list_delivery_areas()
returns table (
  area_id uuid,
  city_en text,
  city_ar text,
  name_en text,
  name_ar text,
  zone_id uuid,
  branch_id uuid,
  branch_slug text,
  branch_name_en text,
  branch_name_ar text,
  fee_fils integer,
  min_order_fils integer,
  eta_minutes integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select area_id, city_en, city_ar, name_en, name_ar, zone_id, branch_id, branch_slug,
         branch_name_en, branch_name_ar, fee_fils, min_order_fils, eta_minutes
  from (
    select distinct on (lower(trim(a.city_en)), lower(trim(a.name_en)))
           a.id as area_id, trim(a.city_en) as city_en, trim(a.city_ar) as city_ar,
           trim(a.name_en) as name_en, trim(a.name_ar) as name_ar,
           z.id as zone_id, b.id as branch_id, b.slug as branch_slug,
           b.name_en as branch_name_en, b.name_ar as branch_name_ar,
           z.fee_fils, z.min_order_fils, z.eta_minutes
    from public.delivery_areas a
    join public.delivery_zones z on z.id = a.zone_id
    join public.branches b on b.id = z.branch_id
    where a.is_active and z.is_active and b.is_active and b.accepts_delivery
      and b.accepting_orders
    order by lower(trim(a.city_en)), lower(trim(a.name_en)),
             z.fee_fils, z.eta_minutes, b.sort_order, z.sort_order
  ) s
  order by lower(city_en), lower(name_en);
$$;

grant execute on function public.list_delivery_areas() to anon, authenticated;
