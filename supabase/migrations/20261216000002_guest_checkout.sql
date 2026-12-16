-- -----------------------------------------------------------------------------
-- Guest checkout (2026-12-16)
--
-- Guests order through a Supabase anonymous session: they get a real auth user
-- (is_anonymous in the JWT), so place_order(), order tracking and online
-- payments work unchanged under the same RLS. Enable "Anonymous sign-ins" in
-- the Supabase project (Authentication > Sign In / Providers) for production.
--
-- 1. Saved addresses no longer need a map pin: delivery is by listed area and
--    the pin is optional at checkout.
-- 2. promo_quote(): new error 'promo_sign_in' when a guest uses a code limited
--    per customer or to a first order. Everything else is unchanged.
-- -----------------------------------------------------------------------------

alter table public.customer_addresses alter column latitude drop not null;
alter table public.customer_addresses alter column longitude drop not null;
alter table public.customer_addresses add constraint customer_addresses_pin_pair
  check ((latitude is null) = (longitude is null));

create or replace function public.promo_quote(
  p_code text,
  p_branch_id uuid,
  p_subtotal_fils integer,
  p_delivery_fee_fils integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_promo public.promo_codes;
  v_discount integer;
begin
  if v_user is null then
    raise exception 'sign_in_required' using errcode = 'P0001';
  end if;
  select * into v_promo from public.promo_codes
  where code = upper(trim(coalesce(p_code, '')));
  if not found or not v_promo.is_active
     or (v_promo.branch_id is not null and v_promo.branch_id <> p_branch_id)
     or (v_promo.starts_at is not null and v_promo.starts_at > now()) then
    raise exception 'promo_invalid' using errcode = 'P0001';
  end if;
  if v_promo.ends_at is not null and v_promo.ends_at <= now() then
    raise exception 'promo_expired' using errcode = 'P0001';
  end if;
  if p_subtotal_fils < v_promo.min_subtotal_fils then
    raise exception 'promo_min_order' using errcode = 'P0001';
  end if;
  if v_promo.max_uses is not null and public.promo_uses(v_promo.id) >= v_promo.max_uses then
    raise exception 'promo_used_up' using errcode = 'P0001';
  end if;
  -- Guests (anonymous sessions) can start a new identity at will, so codes
  -- limited per customer or to a first order need a real account.
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
     and (v_promo.max_uses_per_customer is not null or v_promo.first_order_only) then
    raise exception 'promo_sign_in' using errcode = 'P0001';
  end if;
  if v_promo.max_uses_per_customer is not null
     and public.promo_uses(v_promo.id, v_user) >= v_promo.max_uses_per_customer then
    raise exception 'promo_already_used' using errcode = 'P0001';
  end if;
  if v_promo.first_order_only and exists (
    select 1 from public.orders where customer_id = v_user and status <> 'cancelled'
  ) then
    raise exception 'promo_first_order' using errcode = 'P0001';
  end if;

  v_discount := case v_promo.kind
    when 'percent' then (p_subtotal_fils * v_promo.value) / 100
    when 'fixed' then least(v_promo.value, p_subtotal_fils)
    else coalesce(p_delivery_fee_fils, 0)
  end;
  if v_promo.kind = 'free_delivery' and coalesce(p_delivery_fee_fils, 0) = 0 then
    raise exception 'promo_delivery_only' using errcode = 'P0001';
  end if;
  if v_promo.max_discount_fils is not null then
    v_discount := least(v_discount, v_promo.max_discount_fils);
  end if;

  return jsonb_build_object(
    'promo_id', v_promo.id, 'code', v_promo.code, 'name_en', v_promo.name_en,
    'name_ar', v_promo.name_ar, 'kind', v_promo.kind, 'discount_fils', greatest(v_discount, 0)
  );
end;
$$;

revoke execute on function public.promo_quote(text, uuid, integer, integer) from public, anon;
grant execute on function public.promo_quote(text, uuid, integer, integer) to authenticated;
