-- Connection to the till (POS).
--
-- The POS server is the only caller of the pos_* functions below. It signs its
-- calls with a connection key made in the back office (Settings > POS), so it
-- needs neither a user account nor the project's secret key, and it can do
-- only what these functions allow:
--   * send the menu (names, prices, photos, choices, sold out),
--   * read the orders of the branches linked to it,
--   * move those orders on.
-- The POS server always starts the conversation. While it is away, orders wait
-- here and it catches up when it is back.

-- -----------------------------------------------------------------------------
-- What the POS owns
-- -----------------------------------------------------------------------------

alter table public.menu_categories add column pos_id text unique;

alter table public.menu_items
  add column pos_id text unique,
  -- Pickup price when it differs from the delivery price (price_fils).
  add column pickup_price_fils integer check (pickup_price_fils is null or pickup_price_fils >= 0),
  add column pos_sold_out boolean not null default false;
comment on column public.menu_items.pos_id is 'Set for dishes sent by the POS ("item:<id>" or "deal:<id>"). The POS owns their name, price, photo and choices.';

alter table public.modifier_groups add column pos_id text;
create unique index modifier_groups_pos_idx on public.modifier_groups (item_id, pos_id) where pos_id is not null;

alter table public.modifier_options
  add column pos_id text,
  add column pickup_price_delta_fils integer
    check (pickup_price_delta_fils is null or pickup_price_delta_fils >= 0);
create unique index modifier_options_pos_idx on public.modifier_options (group_id, pos_id) where pos_id is not null;

alter table public.branches add column pos_branch_name text;
comment on column public.branches.pos_branch_name is 'The POS branch that takes this branch''s orders. Null = not connected to a POS.';

alter table public.orders add column pos_order_label text;
comment on column public.orders.pos_order_label is 'Order number on the till (DL000123). Set once the till has the order.';
create index orders_updated_idx on public.orders (updated_at);

alter table public.order_items add column pos_id text;

-- -----------------------------------------------------------------------------
-- The connection key. One at a time; only its hash is stored.
-- -----------------------------------------------------------------------------

create table public.pos_connection (
  id boolean primary key default true check (id),
  key_hash text not null,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  last_seen_at timestamptz,
  menu_synced_at timestamptz
);

alter table public.pos_connection enable row level security;
-- No policies: read and written only through the functions below.
revoke all on public.pos_connection from anon, authenticated;

create or replace function public.create_pos_key()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if not public.is_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  insert into public.pos_connection (id, key_hash, created_by)
  values (true, encode(extensions.digest(v_key, 'sha256'), 'hex'), auth.uid())
  on conflict (id) do update
    set key_hash = excluded.key_hash, created_by = excluded.created_by,
        created_at = now(), last_seen_at = null;
  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (auth.uid(), 'insert', 'pos_connection', 'key');
  return v_key;
end;
$$;

revoke execute on function public.create_pos_key() from public, anon;
grant execute on function public.create_pos_key() to authenticated;

-- Stops the connection: the key no longer works and the branches go back to
-- being run from the back office.
create or replace function public.disconnect_pos()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  delete from public.pos_connection where id;
  -- Orders still open are finished in the back office from now on.
  update public.orders set pos_order_label = null
  where pos_order_label is not null and status not in ('completed', 'cancelled');
  update public.branches set pos_branch_name = null where pos_branch_name is not null;
  insert into public.audit_log (actor_id, action, entity, entity_id)
  values (auth.uid(), 'delete', 'pos_connection', 'key');
end;
$$;

revoke execute on function public.disconnect_pos() from public, anon;
grant execute on function public.disconnect_pos() to authenticated;

create or replace function public.pos_connection_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object('created_at', c.created_at, 'last_seen_at', c.last_seen_at,
                              'menu_synced_at', c.menu_synced_at)
    from public.pos_connection c
  );
end;
$$;

revoke execute on function public.pos_connection_status() from public, anon;
grant execute on function public.pos_connection_status() to authenticated;

create or replace function public.check_pos_key(p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.pos_connection
    where key_hash = encode(extensions.digest(coalesce(p_key, ''), 'sha256'), 'hex')
  ) then
    raise exception 'pos_key_invalid' using errcode = '42501';
  end if;
  update public.pos_connection set last_seen_at = now()
  where last_seen_at is null or last_seen_at < now() - interval '20 seconds';
end;
$$;

revoke execute on function public.check_pos_key(text) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Prices: a POS dish has a delivery price and, when different, a pickup price.
-- Dishes made in the back office keep one price with a per-branch override.
-- -----------------------------------------------------------------------------

create or replace function public.menu_item_price(
  p_item public.menu_items, p_override integer, p_type public.order_type
)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when p_item.pos_id is null then coalesce(p_override, p_item.price_fils)
    when p_type = 'pickup' then coalesce(p_item.pickup_price_fils, p_item.price_fils)
    else p_item.price_fils
  end;
$$;

create or replace function public.menu_option_price(
  p_option public.modifier_options, p_type public.order_type
)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when p_type = 'pickup'
    then coalesce(p_option.pickup_price_delta_fils, p_option.price_delta_fils)
    else p_option.price_delta_fils end;
$$;

grant execute on function public.menu_item_price(public.menu_items, integer, public.order_type) to anon, authenticated;
grant execute on function public.menu_option_price(public.modifier_options, public.order_type) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- get_branch_menu(): as before, plus the order type. Without one it answers
-- with delivery prices.
-- -----------------------------------------------------------------------------

drop function public.get_branch_menu(uuid);

create function public.get_branch_menu(
  p_branch_id uuid,
  p_type public.order_type default 'delivery'
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with b as (
    select id, pos_branch_name is not null as on_pos
    from public.branches
    where id = p_branch_id and (is_active or public.can_access_branch(id))
  ),
  shown as (
    select i.*
    from public.menu_items i, b
    -- A branch run from the POS sells only what the POS sent.
    where i.is_active and (not b.on_pos or i.pos_id is not null)
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'name_en', c.name_en,
      'name_ar', c.name_ar,
      'description_en', c.description_en,
      'description_ar', c.description_ar,
      'items', (
        select jsonb_agg(
          jsonb_build_object(
            'id', i.id,
            'name_en', i.name_en,
            'name_ar', i.name_ar,
            'description_en', i.description_en,
            'description_ar', i.description_ar,
            'image_path', i.image_path,
            'calories', i.calories,
            'is_featured', i.is_featured,
            'price_fils', public.menu_item_price(m, bmi.price_override_fils, p_type),
            'is_available', coalesce(bmi.is_available, true) and not i.pos_sold_out,
            'modifier_groups', coalesce((
              select jsonb_agg(
                jsonb_build_object(
                  'id', g.id,
                  'name_en', g.name_en,
                  'name_ar', g.name_ar,
                  'min_select', g.min_select,
                  'max_select', g.max_select,
                  'options', coalesce((
                    select jsonb_agg(
                      jsonb_build_object(
                        'id', o.id,
                        'name_en', o.name_en,
                        'name_ar', o.name_ar,
                        'price_delta_fils', public.menu_option_price(o, p_type)
                      ) order by o.sort_order, o.name_en
                    )
                    from public.modifier_options o
                    where o.group_id = g.id and o.is_active
                  ), '[]'::jsonb)
                ) order by g.sort_order, g.name_en
              )
              from public.modifier_groups g
              where g.item_id = i.id
            ), '[]'::jsonb)
          ) order by i.sort_order, i.name_en
        )
        from shown i
        join public.menu_items m on m.id = i.id
        left join public.branch_menu_items bmi
          on bmi.item_id = i.id and bmi.branch_id = p_branch_id
        where i.category_id = c.id
      )
    ) order by c.sort_order, c.name_en
  ), '[]'::jsonb)
    from public.menu_categories c
    where c.is_active and exists (select 1 from shown s where s.category_id = c.id);
$$;

grant execute on function public.get_branch_menu(uuid, public.order_type) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- place_order(): unchanged, except that prices follow the order type and each
-- line remembers the POS id of the dish and its choices.
-- -----------------------------------------------------------------------------


create or replace function public.place_order(p_order jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_ref uuid := nullif(p_order ->> 'client_ref', '')::uuid;
  v_branch public.branches%rowtype;
  v_type public.order_type := (p_order ->> 'type')::public.order_type;
  v_existing record;
  v_line jsonb;
  v_item record;
  v_qty integer;
  v_option_ids uuid[];
  v_options jsonb;
  v_delta integer;
  v_unit integer;
  v_subtotal integer := 0;
  v_lines jsonb := '[]'::jsonb;
  v_group record;
  v_count integer;
  v_lat double precision;
  v_lng double precision;
  v_address jsonb;
  v_fee integer := 0;
  v_zone_id uuid;
  v_eta integer;
  v_order_id uuid;
  v_number bigint;
  v_i integer := 0;
  v_code text;
  v_promo jsonb;
  v_discount integer := 0;
  v_method public.payment_method;
  v_provider uuid;
  v_area_id uuid := nullif(p_order ->> 'delivery_area_id', '')::uuid;
  v_area_name text;
  v_min integer := 0;
  v_branch_id uuid := nullif(p_order ->> 'branch_id', '')::uuid;
begin
  if v_user is null then
    raise exception 'sign_in_required' using errcode = 'P0001';
  end if;
  if v_ref is null then
    raise exception 'invalid_order' using errcode = 'P0001';
  end if;

  -- A retry of an order that already went through returns the same order.
  select id, order_number, payment_method into v_existing from public.orders
  where customer_id = v_user and client_ref = v_ref;
  if found then
    return jsonb_build_object('id', v_existing.id, 'order_number', v_existing.order_number,
                              'payment_method', v_existing.payment_method);
  end if;

  if v_type <> 'delivery' then
    v_area_id := null;
  end if;

  -- Delivery to a listed area: the area decides the branch.
  if v_area_id is not null then
    select a.name_en, z.id, z.branch_id, z.fee_fils, z.min_order_fils, z.eta_minutes
      into v_area_name, v_zone_id, v_branch_id, v_fee, v_min, v_eta
    from public.delivery_areas a
    join public.delivery_zones z on z.id = a.zone_id
    where a.id = v_area_id and a.is_active and z.is_active;
    if not found then
      raise exception 'area_unavailable' using errcode = 'P0001';
    end if;
  end if;

  select * into v_branch from public.branches where id = v_branch_id;
  if not found or not v_branch.is_active then
    raise exception 'branch_unavailable' using errcode = 'P0001';
  end if;
  if not v_branch.accepting_orders or not public.branch_is_open(v_branch.id) then
    raise exception 'branch_closed' using errcode = 'P0001';
  end if;
  if (v_type = 'delivery' and not v_branch.accepts_delivery)
     or (v_type = 'pickup' and not v_branch.accepts_pickup) then
    raise exception 'type_unavailable' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(p_order ->> 'customer_name', ''))) = 0
     or length(regexp_replace(coalesce(p_order ->> 'customer_phone', ''), '\D', '', 'g')) < 8 then
    raise exception 'contact_required' using errcode = 'P0001';
  end if;

  if jsonb_typeof(p_order -> 'items') <> 'array'
     or jsonb_array_length(p_order -> 'items') = 0
     or jsonb_array_length(p_order -> 'items') > 50 then
    raise exception 'cart_empty' using errcode = 'P0001';
  end if;

  for v_line in select * from jsonb_array_elements(p_order -> 'items') loop
    v_qty := coalesce((v_line ->> 'quantity')::integer, 0);
    if v_qty < 1 or v_qty > 50 then
      raise exception 'invalid_quantity' using errcode = 'P0001';
    end if;

    select i.id, i.name_en, i.name_ar, i.pos_id,
           public.menu_item_price(i, bmi.price_override_fils, v_type) as price,
           coalesce(bmi.is_available, true) and i.is_active and c.is_active and not i.pos_sold_out
             -- A branch run from the POS sells only what the POS sent.
             and (v_branch.pos_branch_name is null or i.pos_id is not null) as ok
      into v_item
    from public.menu_items i
    join public.menu_categories c on c.id = i.category_id
    left join public.branch_menu_items bmi on bmi.item_id = i.id and bmi.branch_id = v_branch.id
    where i.id = (v_line ->> 'item_id')::uuid;
    if not found or not v_item.ok then
      raise exception 'item_unavailable' using errcode = 'P0001';
    end if;

    select coalesce(array_agg(distinct x::uuid), '{}') into v_option_ids
    from jsonb_array_elements_text(coalesce(v_line -> 'option_ids', '[]'::jsonb)) x;

    -- Every chosen option must be an active option of this item.
    if exists (
      select 1 from unnest(v_option_ids) oid
      where not exists (
        select 1 from public.modifier_options o
        join public.modifier_groups g on g.id = o.group_id
        where o.id = oid and o.is_active and g.item_id = v_item.id
      )
    ) then
      raise exception 'invalid_options' using errcode = 'P0001';
    end if;

    -- Each add-on group's min/max rule.
    for v_group in select g.id, g.min_select, g.max_select from public.modifier_groups g where g.item_id = v_item.id loop
      select count(*) into v_count from public.modifier_options o
      where o.group_id = v_group.id and o.id = any (v_option_ids);
      if v_count < v_group.min_select or v_count > v_group.max_select then
        raise exception 'invalid_options' using errcode = 'P0001';
      end if;
    end loop;

    select coalesce(sum(public.menu_option_price(o, v_type)), 0)::integer,
           coalesce(jsonb_agg(jsonb_build_object(
             'id', o.id, 'group_en', g.name_en, 'group_ar', g.name_ar,
             'name_en', o.name_en, 'name_ar', o.name_ar,
             'price_delta_fils', public.menu_option_price(o, v_type), 'pos_id', o.pos_id
           ) order by g.sort_order, o.sort_order), '[]'::jsonb)
      into v_delta, v_options
    from public.modifier_options o
    join public.modifier_groups g on g.id = o.group_id
    where o.id = any (v_option_ids);

    v_unit := v_item.price + v_delta;
    v_subtotal := v_subtotal + v_unit * v_qty;
    v_lines := v_lines || jsonb_build_object(
      'item_id', v_item.id, 'pos_id', v_item.pos_id, 'name_en', v_item.name_en, 'name_ar', v_item.name_ar,
      'unit', v_unit, 'qty', v_qty, 'options', v_options,
      'notes', nullif(left(trim(coalesce(v_line ->> 'notes', '')), 200), '')
    );
  end loop;

  if v_type = 'delivery' then
    v_address := p_order -> 'address';
    v_lat := (v_address ->> 'latitude')::double precision;
    v_lng := (v_address ->> 'longitude')::double precision;
    if (v_area_id is null and (v_lat is null or v_lng is null))
       or (v_area_id is null and length(trim(coalesce(v_address ->> 'area', ''))) = 0)
       or length(trim(coalesce(v_address ->> 'block', ''))) = 0
       or length(trim(coalesce(v_address ->> 'street', ''))) = 0
       or length(trim(coalesce(v_address ->> 'building', ''))) = 0 then
      raise exception 'address_required' using errcode = 'P0001';
    end if;
    if v_lat is not null and (v_lat not between -90 and 90 or v_lng is null or v_lng not between -180 and 180) then
      raise exception 'address_required' using errcode = 'P0001';
    end if;

    if v_area_id is null then
      select z.id, z.fee_fils, z.min_order_fils, z.eta_minutes into v_zone_id, v_fee, v_min, v_eta
      from public.delivery_zones z
      where z.branch_id = v_branch.id and z.is_active
        and extensions.st_covers(z.area, extensions.st_setsrid(extensions.st_makepoint(v_lng, v_lat), 4326))
      order by z.fee_fils, z.eta_minutes
      limit 1;
      if not found then
        raise exception 'outside_zone' using errcode = 'P0001';
      end if;
    end if;
    if v_subtotal < v_min then
      raise exception 'below_minimum' using errcode = 'P0001';
    end if;
    v_address := jsonb_strip_nulls(jsonb_build_object(
      'area', case when v_area_id is not null then v_area_name else trim(v_address ->> 'area') end,
      'block', trim(v_address ->> 'block'),
      'street', trim(v_address ->> 'street'), 'avenue', nullif(trim(v_address ->> 'avenue'), ''),
      'building', trim(v_address ->> 'building'), 'floor', nullif(trim(v_address ->> 'floor'), ''),
      'apartment', nullif(trim(v_address ->> 'apartment'), ''),
      'notes', nullif(left(trim(coalesce(v_address ->> 'notes', '')), 300), ''),
      'latitude', v_lat, 'longitude', v_lng
    ));
  else
    v_address := null;
  end if;

  -- Promo code: checked again here, with the code locked so its use limits hold.
  v_code := nullif(upper(trim(coalesce(p_order ->> 'promo_code', ''))), '');
  if v_code is not null then
    perform 1 from public.promo_codes where code = v_code for update;
    v_promo := public.promo_quote(v_code, v_branch.id, v_subtotal, v_fee);
    v_discount := least((v_promo ->> 'discount_fils')::integer, v_subtotal + v_fee);
  end if;

  -- Payment: cash, or an active online gateway.
  v_method := coalesce(nullif(p_order -> 'payment' ->> 'method', ''), 'cash')::public.payment_method;
  if v_method = 'online' then
    select id into v_provider from public.payment_providers
    where id = nullif(p_order -> 'payment' ->> 'provider_id', '')::uuid and is_active;
    if not found then
      raise exception 'payment_unavailable' using errcode = 'P0001';
    end if;
  end if;

  insert into public.orders (
    client_ref, customer_id, branch_id, type, customer_name, customer_phone, address,
    delivery_zone_id, delivery_area_id, eta_minutes, subtotal_fils, delivery_fee_fils, discount_fils,
    total_fils, notes, payment_method, payment_provider_id, promo_code
  ) values (
    v_ref, v_user, v_branch.id, v_type, trim(p_order ->> 'customer_name'),
    trim(p_order ->> 'customer_phone'), v_address,
    v_zone_id, v_area_id, v_eta,
    v_subtotal, v_fee, v_discount, v_subtotal + v_fee - v_discount,
    nullif(left(trim(coalesce(p_order ->> 'notes', '')), 500), ''),
    v_method, v_provider, v_promo ->> 'code'
  ) returning id, order_number into v_order_id, v_number;

  for v_line in select * from jsonb_array_elements(v_lines) loop
    v_i := v_i + 1;
    insert into public.order_items (
      order_id, item_id, pos_id, name_en, name_ar, unit_price_fils, quantity, line_total_fils, options, notes, sort_order
    ) values (
      v_order_id, (v_line ->> 'item_id')::uuid, v_line ->> 'pos_id', v_line ->> 'name_en', v_line ->> 'name_ar',
      (v_line ->> 'unit')::integer, (v_line ->> 'qty')::integer,
      (v_line ->> 'unit')::integer * (v_line ->> 'qty')::integer,
      v_line -> 'options', v_line ->> 'notes', v_i
    );
  end loop;

  if v_promo is not null then
    insert into public.promo_redemptions (promo_id, order_id, customer_id, discount_fils)
    values ((v_promo ->> 'promo_id')::uuid, v_order_id, v_user, v_discount);
  end if;

  -- Remember the contact details on the profile when it has none yet.
  update public.profiles set
    full_name = coalesce(nullif(full_name, ''), trim(p_order ->> 'customer_name')),
    phone = coalesce(nullif(phone, ''), trim(p_order ->> 'customer_phone'))
  where id = v_user;

  return jsonb_build_object('id', v_order_id, 'order_number', v_number, 'payment_method', v_method,
                            'branch_id', v_branch.id);
end;
$$;

revoke execute on function public.place_order(jsonb) from public, anon;
grant execute on function public.place_order(jsonb) to authenticated;

create or replace function public.update_order_status(
  p_order_id uuid,
  p_status public.order_status,
  p_reason text default null
)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found or not public.can_access_branch(v_order.branch_id) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  if v_order.status in ('completed', 'cancelled') then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;

  -- An order the till already has is finished or cancelled on the till, so
  -- the kitchen, the stock and the cash drawer always agree with the website.
  if p_status in ('completed', 'cancelled') and v_order.pos_order_label is not null
     and exists (select 1 from public.branches b where b.id = v_order.branch_id and b.pos_branch_name is not null) then
    raise exception 'pos_managed' using errcode = 'P0001';
  end if;

  -- Online orders reach the kitchen only once the payment is confirmed.
  if p_status <> 'cancelled' and v_order.payment_method = 'online' and v_order.payment_status <> 'paid' then
    raise exception 'awaiting_payment' using errcode = 'P0001';
  end if;

  if p_status = 'cancelled' then
    if v_reason is null then
      raise exception 'reason_required' using errcode = 'P0001';
    end if;
    update public.orders
    set status = 'cancelled', cancelled_at = now(), cancel_reason = left(v_reason, 300)
    where id = p_order_id;
    return 'cancelled';
  end if;

  if p_status is distinct from public.order_next_status(v_order.type, v_order.status) then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;

  update public.orders
  set status = p_status,
      accepted_at = case when p_status = 'accepted' then now() else accepted_at end,
      ready_at = case when p_status = 'ready' then now() else ready_at end,
      completed_at = case when p_status = 'completed' then now() else completed_at end,
      -- Cash is collected when the order is handed over.
      payment_status = case when p_status = 'completed' and payment_method = 'cash'
                            then 'paid'::public.payment_status else payment_status end
  where id = p_order_id;
  return p_status;
end;
$$;

-- -----------------------------------------------------------------------------
-- pos_list_branches / pos_link_branches: which branch goes to which till.
-- -----------------------------------------------------------------------------

create or replace function public.pos_list_branches(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.check_pos_key(p_key);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', id, 'name_en', name_en, 'name_ar', name_ar, 'is_active', is_active,
      'pos_branch_name', pos_branch_name) order by sort_order, name_en)
    from public.branches
  ), '[]'::jsonb);
end;
$$;

-- p_links: [{ branch_id, pos_branch_name }]. Branches left out are unlinked.
create or replace function public.pos_link_branches(p_key text, p_links jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.check_pos_key(p_key);
  update public.branches b
  set pos_branch_name = l.name
  from (
    select b2.id, (
      select nullif(trim(x ->> 'pos_branch_name'), '')
      from jsonb_array_elements(coalesce(p_links, '[]'::jsonb)) x
      where (x ->> 'branch_id')::uuid = b2.id limit 1
    ) as name
    from public.branches b2
  ) l
  where l.id = b.id and b.pos_branch_name is distinct from l.name;
  update public.orders o set pos_order_label = null
  from public.branches b
  where b.id = o.branch_id and b.pos_branch_name is null
    and o.pos_order_label is not null and o.status not in ('completed', 'cancelled');
end;
$$;

-- -----------------------------------------------------------------------------
-- pos_sync_menu: the whole online menu, as the POS has it.
-- p_menu: { categories: [{ pos_id, name_en, name_ar, sort_order }],
--           items: [{ pos_id, category_pos_id, name_en, name_ar, description_en,
--                     price_fils, pickup_price_fils, image_url, sold_out, sort_order,
--                     groups: [{ pos_id, name_en, name_ar, min_select, max_select,
--                                options: [{ pos_id, name_en, name_ar,
--                                            price_fils, pickup_price_fils }] }] }] }
-- POS dishes missing from the list are hidden, never deleted. Descriptions,
-- calories and "popular" belong to the back office and are left alone
-- (description_en is only a first text for a new dish).
-- -----------------------------------------------------------------------------

create or replace function public.pos_sync_menu(p_key text, p_menu jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_group jsonb;
  v_option jsonb;
  v_category uuid;
  v_item_id uuid;
  v_group_id uuid;
  v_g integer;
  v_o integer;
begin
  perform public.check_pos_key(p_key);
  if jsonb_typeof(p_menu -> 'categories') is distinct from 'array'
     or jsonb_typeof(p_menu -> 'items') is distinct from 'array' then
    raise exception 'invalid_menu' using errcode = 'P0001';
  end if;
  -- One sync at a time.
  perform pg_advisory_xact_lock(hashtext('pos_sync_menu'));

  insert into public.menu_categories as c (pos_id, name_en, name_ar, sort_order, is_active)
  select x ->> 'pos_id', x ->> 'name_en', x ->> 'name_ar', (x ->> 'sort_order')::integer, true
  from jsonb_array_elements(p_menu -> 'categories') x
  on conflict (pos_id) do update
    set name_en = excluded.name_en, name_ar = excluded.name_ar,
        sort_order = excluded.sort_order, is_active = true
    where (c.name_en, c.name_ar, c.sort_order, c.is_active)
      is distinct from (excluded.name_en, excluded.name_ar, excluded.sort_order, true);

  for v_item in select * from jsonb_array_elements(p_menu -> 'items') loop
    select id into v_category from public.menu_categories where pos_id = v_item ->> 'category_pos_id';
    if v_category is null then
      raise exception 'invalid_menu' using errcode = 'P0001';
    end if;

    insert into public.menu_items as i (
      pos_id, category_id, name_en, name_ar, description_en, price_fils, pickup_price_fils,
      image_path, pos_sold_out, sort_order, is_active
    ) values (
      v_item ->> 'pos_id', v_category, v_item ->> 'name_en', v_item ->> 'name_ar',
      nullif(v_item ->> 'description_en', ''), (v_item ->> 'price_fils')::integer,
      (v_item ->> 'pickup_price_fils')::integer, nullif(v_item ->> 'image_url', ''),
      coalesce((v_item ->> 'sold_out')::boolean, false), (v_item ->> 'sort_order')::integer, true
    )
    on conflict (pos_id) do update set
      category_id = excluded.category_id, name_en = excluded.name_en, name_ar = excluded.name_ar,
      price_fils = excluded.price_fils, pickup_price_fils = excluded.pickup_price_fils,
      image_path = excluded.image_path, pos_sold_out = excluded.pos_sold_out,
      sort_order = excluded.sort_order, is_active = true
    where (i.category_id, i.name_en, i.name_ar, i.price_fils, i.pickup_price_fils, i.image_path,
           i.pos_sold_out, i.sort_order, i.is_active)
      is distinct from (excluded.category_id, excluded.name_en, excluded.name_ar, excluded.price_fils,
           excluded.pickup_price_fils, excluded.image_path, excluded.pos_sold_out, excluded.sort_order, true);
    select id into v_item_id from public.menu_items where pos_id = v_item ->> 'pos_id';

    v_g := 0;
    for v_group in select * from jsonb_array_elements(coalesce(v_item -> 'groups', '[]'::jsonb)) loop
      v_g := v_g + 1;
      insert into public.modifier_groups as g (item_id, pos_id, name_en, name_ar, min_select, max_select, sort_order)
      values (v_item_id, v_group ->> 'pos_id', v_group ->> 'name_en', v_group ->> 'name_ar',
              (v_group ->> 'min_select')::integer, (v_group ->> 'max_select')::integer, v_g)
      on conflict (item_id, pos_id) where pos_id is not null do update set
        name_en = excluded.name_en, name_ar = excluded.name_ar, min_select = excluded.min_select,
        max_select = excluded.max_select, sort_order = excluded.sort_order
      returning id into v_group_id;

      v_o := 0;
      for v_option in select * from jsonb_array_elements(coalesce(v_group -> 'options', '[]'::jsonb)) loop
        v_o := v_o + 1;
        insert into public.modifier_options as o (
          group_id, pos_id, name_en, name_ar, price_delta_fils, pickup_price_delta_fils, sort_order, is_active
        ) values (
          v_group_id, v_option ->> 'pos_id', v_option ->> 'name_en', v_option ->> 'name_ar',
          (v_option ->> 'price_fils')::integer, (v_option ->> 'pickup_price_fils')::integer, v_o, true
        )
        on conflict (group_id, pos_id) where pos_id is not null do update set
          name_en = excluded.name_en, name_ar = excluded.name_ar,
          price_delta_fils = excluded.price_delta_fils,
          pickup_price_delta_fils = excluded.pickup_price_delta_fils,
          sort_order = excluded.sort_order, is_active = true;
      end loop;
      delete from public.modifier_options o
      where o.group_id = v_group_id and not exists (
        select 1 from jsonb_array_elements(coalesce(v_group -> 'options', '[]'::jsonb)) x
        where x ->> 'pos_id' = o.pos_id
      );
    end loop;
    delete from public.modifier_groups g
    where g.item_id = v_item_id and not exists (
      select 1 from jsonb_array_elements(coalesce(v_item -> 'groups', '[]'::jsonb)) x
      where x ->> 'pos_id' = g.pos_id
    );
  end loop;

  update public.menu_items i set is_active = false
  where i.pos_id is not null and i.is_active and not exists (
    select 1 from jsonb_array_elements(p_menu -> 'items') x where x ->> 'pos_id' = i.pos_id
  );
  update public.menu_categories c set is_active = false
  where c.pos_id is not null and c.is_active and not exists (
    select 1 from jsonb_array_elements(p_menu -> 'categories') x where x ->> 'pos_id' = c.pos_id
  );
  update public.pos_connection set menu_synced_at = now() where id;
  return jsonb_build_object('items', jsonb_array_length(p_menu -> 'items'));
end;
$$;

-- -----------------------------------------------------------------------------
-- pos_pull_orders: open orders of the linked branches, plus any that changed
-- since p_since (so the till also hears about cancelled and finished ones).
-- Online orders are left out until they are paid.
-- -----------------------------------------------------------------------------

create or replace function public.pos_pull_orders(p_key text, p_since timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_since timestamptz := greatest(coalesce(p_since, now() - interval '1 day'), now() - interval '3 days');
begin
  perform public.check_pos_key(p_key);
  perform public.expire_unpaid_orders();
  return jsonb_build_object('now', now(), 'orders', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', o.id, 'order_number', o.order_number, 'branch_id', o.branch_id, 'type', o.type,
      'status', o.status, 'payment_method', o.payment_method, 'payment_status', o.payment_status,
      'customer_name', o.customer_name, 'customer_phone', o.customer_phone, 'address', o.address,
      'eta_minutes', o.eta_minutes, 'notes', o.notes, 'cancel_reason', o.cancel_reason,
      'subtotal_fils', o.subtotal_fils, 'delivery_fee_fils', o.delivery_fee_fils,
      'discount_fils', o.discount_fils, 'total_fils', o.total_fils, 'promo_code', o.promo_code,
      'promo_kind', (select p.kind from public.promo_codes p where p.code = o.promo_code),
      'created_at', o.created_at, 'pos_order_label', o.pos_order_label,
      'items', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'pos_id', i.pos_id, 'name_en', i.name_en, 'name_ar', i.name_ar,
          'unit_price_fils', i.unit_price_fils, 'quantity', i.quantity,
          'options', i.options, 'notes', i.notes) order by i.sort_order), '[]'::jsonb)
        from public.order_items i where i.order_id = o.id
      )) order by o.created_at)
    from public.orders o
    join public.branches b on b.id = o.branch_id
    where b.pos_branch_name is not null
      and (o.payment_method = 'cash' or o.payment_status = 'paid')
      and (o.status not in ('completed', 'cancelled') or o.updated_at >= v_since)
  ), '[]'::jsonb));
end;
$$;

-- -----------------------------------------------------------------------------
-- pos_update_order: the till moved an order on. Safe to repeat. Steps can be
-- skipped (a till has no "preparing" button) but never undone, and a finished
-- or cancelled order stays as it is: the answer carries the real status, so the
-- till learns when the customer cancelled first.
-- -----------------------------------------------------------------------------

create or replace function public.pos_update_order(
  p_key text,
  p_order_id uuid,
  p_status public.order_status,
  p_reason text default null,
  p_pos_label text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_steps constant public.order_status[] :=
    array['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'completed']::public.order_status[];
begin
  perform public.check_pos_key(p_key);
  select o.* into v_order from public.orders o
  join public.branches b on b.id = o.branch_id and b.pos_branch_name is not null
  where o.id = p_order_id
  for update of o;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if v_order.payment_method = 'online' and v_order.payment_status = 'unpaid' then
    raise exception 'awaiting_payment' using errcode = 'P0001';
  end if;
  if v_order.status in ('completed', 'cancelled') then
    return jsonb_build_object('status', v_order.status, 'cancel_reason', v_order.cancel_reason);
  end if;

  if p_status = 'cancelled' then
    update public.orders
    set status = 'cancelled', cancelled_at = now(),
        cancel_reason = left(coalesce(nullif(trim(p_reason), ''), 'Cancelled by the restaurant'), 300),
        pos_order_label = coalesce(p_pos_label, pos_order_label)
    where id = p_order_id;
  elsif array_position(v_steps, p_status) > array_position(v_steps, v_order.status)
        and not (p_status = 'out_for_delivery' and v_order.type = 'pickup') then
    update public.orders
    set status = p_status,
        pos_order_label = coalesce(p_pos_label, pos_order_label),
        accepted_at = coalesce(accepted_at, now()),
        ready_at = case when p_status in ('ready', 'out_for_delivery', 'completed')
                        then coalesce(ready_at, now()) else ready_at end,
        completed_at = case when p_status = 'completed' then now() else completed_at end,
        payment_status = case when p_status = 'completed' and payment_method = 'cash'
                              then 'paid'::public.payment_status else payment_status end
    where id = p_order_id;
  elsif p_pos_label is not null and p_pos_label is distinct from v_order.pos_order_label then
    update public.orders set pos_order_label = p_pos_label where id = p_order_id;
  end if;

  select * into v_order from public.orders where id = p_order_id;
  return jsonb_build_object('status', v_order.status, 'cancel_reason', v_order.cancel_reason);
end;
$$;

-- The POS server has no user account: it calls these with the public key and
-- its connection key, which every function checks first.
revoke execute on function public.pos_list_branches(text) from public, authenticated;
revoke execute on function public.pos_link_branches(text, jsonb) from public, authenticated;
revoke execute on function public.pos_sync_menu(text, jsonb) from public, authenticated;
revoke execute on function public.pos_pull_orders(text, timestamptz) from public, authenticated;
revoke execute on function public.pos_update_order(text, uuid, public.order_status, text, text) from public, authenticated;
grant execute on function public.pos_list_branches(text) to anon;
grant execute on function public.pos_link_branches(text, jsonb) to anon;
grant execute on function public.pos_sync_menu(text, jsonb) to anon;
grant execute on function public.pos_pull_orders(text, timestamptz) to anon;
grant execute on function public.pos_update_order(text, uuid, public.order_status, text, text) to anon;
