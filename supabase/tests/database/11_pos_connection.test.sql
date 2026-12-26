-- Connection to the till: key, menu from the POS, orders out, statuses in.
-- Run with: pnpm db:test
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(37);

insert into auth.users (id, email, aud, role) values
  ('a7000000-0000-4000-8000-000000000001', 'buyer@pos.test', 'authenticated', 'authenticated'),
  ('a7000000-0000-4000-8000-000000000002', 'admin@pos.test', 'authenticated', 'authenticated'),
  ('a7000000-0000-4000-8000-000000000003', 'staff@pos.test', 'authenticated', 'authenticated');
insert into public.branches (id, slug, name_en, name_ar, is_active, opening_hours) values
  ('b7000000-0000-4000-8000-000000000001', 'pos-one', 'Pos One', 'واحد', true,
   '{"sat":[{"open":"00:00","close":"00:00"}],"sun":[{"open":"00:00","close":"00:00"}],"mon":[{"open":"00:00","close":"00:00"}],"tue":[{"open":"00:00","close":"00:00"}],"wed":[{"open":"00:00","close":"00:00"}],"thu":[{"open":"00:00","close":"00:00"}],"fri":[{"open":"00:00","close":"00:00"}]}'),
  ('b7000000-0000-4000-8000-000000000002', 'pos-two', 'Pos Two', 'اثنان', true, '{}');
insert into public.staff_roles (user_id, role, branch_id) values
  ('a7000000-0000-4000-8000-000000000002', 'admin', null),
  ('a7000000-0000-4000-8000-000000000003', 'staff', 'b7000000-0000-4000-8000-000000000001');
insert into public.menu_categories (id, name_en, name_ar) values
  ('c7000000-0000-4000-8000-000000000001', 'Own cat', 'فئة');
insert into public.menu_items (id, category_id, name_en, name_ar, price_fils) values
  ('d7000000-0000-4000-8000-000000000001', 'c7000000-0000-4000-8000-000000000001', 'Website only', 'موقع', 2000);

create temp table t (k text primary key, v text);
grant all on t to anon, authenticated;

-- Key -------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok($$select public.create_pos_key()$$, '42501', null, 'staff cannot make a key');
select throws_ok($$select public.pos_connection_status()$$, '42501', null, 'staff cannot see the connection');
select throws_ok($$select public.pos_pull_orders('x')$$, '42501', null, 'signed-in users cannot call the POS functions');
select throws_ok($$select public.check_pos_key('x')$$, '42501', null, 'the key check is private');
select throws_ok($$select * from public.pos_connection$$, '42501', null, 'nobody reads the key table');
set local request.jwt.claims = '{"sub":"a7000000-0000-4000-8000-000000000002","role":"authenticated"}';
insert into t values ('key', public.create_pos_key());
select is(length((select v from t where k = 'key')), 64, 'an admin makes a key');
reset role;
select isnt((select key_hash from public.pos_connection), (select v from t where k = 'key'), 'only its hash is stored');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$select public.pos_pull_orders('wrong')$$, '42501', 'pos_key_invalid', 'a wrong key is refused');
select throws_ok($$select public.pos_sync_menu(null, '{}')$$, '42501', 'pos_key_invalid', 'no key is refused');

-- Branches --------------------------------------------------------------------
select ok(jsonb_array_length(public.pos_list_branches((select v from t where k = 'key'))) >= 2, 'the POS lists branches');
select lives_ok($$select public.pos_link_branches((select v from t where k = 'key'),
  '[{"branch_id":"b7000000-0000-4000-8000-000000000001","pos_branch_name":"Jaleeb"}]')$$, 'the POS links a branch');
select is((select pos_branch_name from public.branches where slug = 'pos-one'), 'Jaleeb', 'the branch is linked');
select is(jsonb_array_length(public.get_branch_menu('b7000000-0000-4000-8000-000000000001')), 0,
  'a linked branch does not sell dishes the POS does not know');

-- Menu ------------------------------------------------------------------------
create or replace function pg_temp.menu(p_price int, p_sold boolean, p_options text) returns jsonb language sql as $$
  select jsonb_build_object(
    'categories', '[{"pos_id":"c1","name_en":"Karahi","name_ar":"كراهي","sort_order":1}]'::jsonb,
    'items', jsonb_build_array(jsonb_build_object(
      'pos_id', 'item:1', 'category_pos_id', 'c1', 'name_en', 'Chicken Karahi', 'name_ar', 'كراهي دجاج',
      'price_fils', p_price, 'pickup_price_fils', 2500, 'sold_out', p_sold, 'sort_order', 1,
      'image_url', 'https://pos.test/a.jpg',
      'groups', jsonb_build_array(jsonb_build_object('pos_id', 'g1', 'name_en', 'Size', 'name_ar', 'الحجم',
        'min_select', 1, 'max_select', 1, 'options', p_options::jsonb)))))
$$;
select lives_ok($$select public.pos_sync_menu((select v from t where k = 'key'), pg_temp.menu(3000, false,
  '[{"pos_id":"o1","name_en":"Half","name_ar":"نصف","price_fils":0},{"pos_id":"o2","name_en":"Full","name_ar":"كامل","price_fils":2000,"pickup_price_fils":1500}]'))$$,
  'the POS sends its menu');
insert into t select 'item', id::text from public.menu_items where pos_id = 'item:1';
insert into t select 'full', o.id::text from public.modifier_options o where pos_id = 'o2';
select is((select (public.get_branch_menu('b7000000-0000-4000-8000-000000000001') #>> '{0,items,0,price_fils}')::int), 3000, 'delivery price by default');
select is((select (public.get_branch_menu('b7000000-0000-4000-8000-000000000001', 'pickup') #>> '{0,items,0,price_fils}')::int), 2500, 'pickup has its own price');

-- Orders ----------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-4000-8000-000000000001","role":"authenticated"}';
create or replace function pg_temp.buy(p_ref text, p_item text, p_opts jsonb) returns uuid language sql as $$
  select (public.place_order(jsonb_build_object('client_ref', p_ref, 'branch_id', 'b7000000-0000-4000-8000-000000000001',
    'type', 'pickup', 'customer_name', 'Sara', 'customer_phone', '50000000', 'notes', 'Ring me',
    'items', jsonb_build_array(jsonb_build_object('item_id', p_item, 'quantity', 2, 'option_ids', p_opts, 'notes', 'no onion')))) ->> 'id')::uuid
$$;
insert into t values ('o1', pg_temp.buy('77777777-0000-4000-8000-000000000001', (select v from t where k = 'item'), jsonb_build_array((select v from t where k = 'full'))));
insert into t values ('o2', pg_temp.buy('77777777-0000-4000-8000-000000000002', (select v from t where k = 'item'), jsonb_build_array((select v from t where k = 'full'))));
select is((select total_fils from public.orders where id = (select v from t where k = 'o1')::uuid), 8000, 'pickup prices are charged, choices too');
select throws_ok($$select pg_temp.buy('77777777-0000-4000-8000-000000000003', 'd7000000-0000-4000-8000-000000000001', '[]')$$,
  'P0001', 'item_unavailable', 'a dish the POS does not know cannot be ordered');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
insert into t select 'pull', public.pos_pull_orders((select v from t where k = 'key'))::text;
select is((select jsonb_array_length(v::jsonb -> 'orders') from t where k = 'pull'), 2, 'the POS sees both orders');
select is((select v::jsonb #>> '{orders,0,items,0,pos_id}' from t where k = 'pull'), 'item:1', 'lines carry the POS dish');
select is((select v::jsonb #>> '{orders,0,items,0,options,0,pos_id}' from t where k = 'pull'), 'o2', 'and the POS choice');
select is((select v::jsonb #>> '{orders,0,items,0,options,0,price_delta_fils}' from t where k = 'pull'), '1500', 'at the price charged');

select is(public.pos_update_order((select v from t where k = 'key'), (select v from t where k = 'o1')::uuid, 'accepted', null, 'T000001') ->> 'status',
  'accepted', 'the till accepts');
select is(public.pos_update_order((select v from t where k = 'key'), (select v from t where k = 'o1')::uuid, 'ready') ->> 'status',
  'ready', 'the till may skip preparing');
select is(public.pos_update_order((select v from t where k = 'key'), (select v from t where k = 'o1')::uuid, 'accepted') ->> 'status',
  'ready', 'a late repeat never moves it back');

-- The customer cancels the other one first.
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-4000-8000-000000000001","role":"authenticated"}';
select lives_ok($$select public.cancel_my_order((select v from t where k = 'o2')::uuid)$$, 'the customer cancels while it waits');
select throws_ok($$select public.cancel_my_order((select v from t where k = 'o1')::uuid)$$, 'P0001', 'cannot_cancel', 'but not once accepted');
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is(public.pos_update_order((select v from t where k = 'key'), (select v from t where k = 'o2')::uuid, 'accepted') ->> 'status',
  'cancelled', 'the till learns the customer cancelled');

-- Back office staff
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-4000-8000-000000000003","role":"authenticated"}';
select throws_ok($$select public.update_order_status((select v from t where k = 'o1')::uuid, 'cancelled', 'x')$$,
  'P0001', 'pos_managed', 'an order on the till is cancelled on the till');
select throws_ok($$select public.update_order_status((select v from t where k = 'o1')::uuid, 'completed')$$,
  'P0001', 'pos_managed', 'and finished on the till');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is(public.pos_update_order((select v from t where k = 'key'), (select v from t where k = 'o1')::uuid, 'completed') ->> 'status',
  'completed', 'payment on the till finishes it');
reset role;
select is((select payment_status::text from public.orders where id = (select v from t where k = 'o1')::uuid), 'paid', 'and the cash is collected');

-- Menu again: sold out, a removed choice, a removed dish ------------------------
select public.pos_sync_menu((select v from t where k = 'key'), pg_temp.menu(3200, true, '[{"pos_id":"o1","name_en":"Half","name_ar":"نصف","price_fils":0}]'));
select is((select id::text from public.menu_items where pos_id = 'item:1'), (select v from t where k = 'item'), 'a dish keeps its id');
select is((select public.get_branch_menu('b7000000-0000-4000-8000-000000000001') #>> '{0,items,0,is_available}'), 'false', 'sold out follows the POS');
select is((select count(*)::int from public.modifier_options o join public.modifier_groups g on g.id = o.group_id
  join public.menu_items i on i.id = g.item_id where i.pos_id = 'item:1'), 1, 'a removed choice goes');
select public.pos_sync_menu((select v from t where k = 'key'), '{"categories":[],"items":[]}');
select is((select is_active from public.menu_items where pos_id = 'item:1'), false, 'a dish taken off the website is hidden, not deleted');

-- Disconnect --------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"a7000000-0000-4000-8000-000000000002","role":"authenticated"}';
select public.disconnect_pos();
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$select public.pos_pull_orders((select v from t where k = 'key'))$$, '42501', 'pos_key_invalid', 'the key stops working');

select * from finish();
rollback;
