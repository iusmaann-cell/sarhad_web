-- Guest checkout tests: anonymous sessions order like customers, but cannot use
-- per-customer promo codes; saved addresses no longer need a map pin.
-- Run with: pnpm db:test
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(6);

insert into auth.users (id, email, aud, role, is_anonymous) values
  ('aa000000-0000-4000-8000-000000000001', null, 'authenticated', 'authenticated', true),
  ('aa000000-0000-4000-8000-000000000002', 'member@t.test', 'authenticated', 'authenticated', false);

insert into public.branches (id, slug, name_en, name_ar, is_active, accepts_delivery, accepts_pickup, opening_hours) values
  ('ba000000-0000-4000-8000-000000000001', 'g-branch', 'Guest branch', 'فرع', true, true, true,
   '{"sat":[{"open":"00:00","close":"00:00"}],"sun":[{"open":"00:00","close":"00:00"}],"mon":[{"open":"00:00","close":"00:00"}],"tue":[{"open":"00:00","close":"00:00"}],"wed":[{"open":"00:00","close":"00:00"}],"thu":[{"open":"00:00","close":"00:00"}],"fri":[{"open":"00:00","close":"00:00"}]}');
insert into public.menu_categories (id, name_en, name_ar) values
  ('ca000000-0000-4000-8000-000000000001', 'Guest cat', 'فئة');
insert into public.menu_items (id, category_id, name_en, name_ar, price_fils) values
  ('da000000-0000-4000-8000-000000000001', 'ca000000-0000-4000-8000-000000000001', 'Broast', 'بروستد', 3000);
insert into public.promo_codes (code, name_en, name_ar, kind, value, max_uses_per_customer, first_order_only) values
  ('GUESTONCE', 'Once', 'مرة', 'percent', 10, 1, false),
  ('GUESTOPEN', 'Open', 'مفتوح', 'percent', 10, null, false);

-- A guest (anonymous session)
set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":true}';
select lives_ok(
  $$select public.place_order('{"client_ref":"aa999999-0000-4000-8000-000000000001","branch_id":"ba000000-0000-4000-8000-000000000001","type":"pickup","customer_name":"Guest","customer_phone":"50000000","items":[{"item_id":"da000000-0000-4000-8000-000000000001","quantity":1}]}')$$,
  'a guest places a pickup order');
select is(
  (select count(*)::int from public.orders where customer_id = 'aa000000-0000-4000-8000-000000000001'), 1,
  'the guest can see their own order');
select throws_ok(
  $$select public.promo_quote('GUESTONCE', 'ba000000-0000-4000-8000-000000000001', 3000, 0)$$,
  'P0001', 'promo_sign_in', 'a guest cannot use a once-per-customer code');
select is(
  (select (public.promo_quote('GUESTOPEN', 'ba000000-0000-4000-8000-000000000001', 3000, 0) ->> 'discount_fils')::int),
  300, 'a guest can use a code with no per-customer limit');
reset role;

-- A member
set local role authenticated;
set local request.jwt.claims = '{"sub":"aa000000-0000-4000-8000-000000000002","role":"authenticated"}';
select is(
  (select (public.promo_quote('GUESTONCE', 'ba000000-0000-4000-8000-000000000001', 3000, 0) ->> 'discount_fils')::int),
  300, 'a signed-in customer can use a once-per-customer code');
select lives_ok(
  $$insert into public.customer_addresses (area, block, street, building) values ('Salmiya', '1', '2', '3')$$,
  'an address can be saved without a map pin');
reset role;

select * from finish();
