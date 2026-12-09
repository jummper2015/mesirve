-- MESIRVE · Políticas RLS (idempotente)
-- Aplicar con: npm run db:policies
--
-- El servidor Next usa el rol `postgres` (bypassa RLS). Estas políticas
-- protegen el acceso público vía PostgREST (anon) y las sesiones de usuario
-- (authenticated) cuando el cliente Supabase hable directo con la base.

-- ---------------------------------------------------------------------------
-- Permisos base
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

revoke all on public.settings from anon, authenticated;
revoke all on public.couriers from anon, authenticated;
revoke all on public.delivery_slots from anon, authenticated;
revoke all on public.audit_log from anon, authenticated;
revoke all on public.coupons from anon, authenticated;
revoke all on public.coupon_redemptions from anon, authenticated;

-- El catálogo es de solo lectura y los pedidos los escribe el servidor.
revoke insert, update, delete on public.currencies,
  public.fx_rates,
  public.categories,
  public.products,
  public.product_variants,
  public.product_packaging,
  public.modifier_groups,
  public.modifiers,
  public.product_modifier_groups,
  public.combos,
  public.combo_items,
  public.combo_slots,
  public.combo_slot_options,
  public.offers,
  public.offer_products,
  public.zones,
  public.payment_methods
from anon, authenticated;

-- Las reseñas se escriben solo desde el servidor (comprador verificado).
revoke all on public.reviews from anon, authenticated;

revoke insert, update, delete on public.orders,
  public.order_items,
  public.order_events,
  public.payments,
  public.points_ledger,
  public.referrals,
  public.referral_codes
from anon, authenticated;

revoke all on public.profiles,
  public.addresses,
  public.favorites,
  public.carts,
  public.cart_items
from anon;

revoke all on public.orders,
  public.order_items,
  public.order_events,
  public.payments,
  public.points_ledger,
  public.referrals,
  public.referral_codes
from anon;

grant select on public.currencies,
  public.fx_rates,
  public.categories,
  public.products,
  public.product_variants,
  public.product_packaging,
  public.modifier_groups,
  public.modifiers,
  public.product_modifier_groups,
  public.combos,
  public.combo_items,
  public.combo_slots,
  public.combo_slot_options,
  public.offers,
  public.offer_products,
  public.zones,
  public.payment_methods
to anon, authenticated;

grant select on public.orders,
  public.order_items,
  public.order_events,
  public.payments,
  public.points_ledger,
  public.referrals,
  public.referral_codes,
  public.notifications,
  public.points_redemptions,
  public.campaigns
to authenticated;

grant select, insert, update, delete on public.profiles,
  public.addresses,
  public.favorites,
  public.carts,
  public.cart_items
to authenticated;

-- ---------------------------------------------------------------------------
-- Catálogo público: solo lectura
-- ---------------------------------------------------------------------------
alter table public.currencies enable row level security;
drop policy if exists currencies_public_read on public.currencies;
create policy currencies_public_read on public.currencies
  for select to anon, authenticated using (true);

alter table public.fx_rates enable row level security;
drop policy if exists fx_rates_public_read on public.fx_rates;
create policy fx_rates_public_read on public.fx_rates
  for select to anon, authenticated using (true);

alter table public.categories enable row level security;
drop policy if exists categories_public_read on public.categories;
create policy categories_public_read on public.categories
  for select to anon, authenticated using (is_active);

alter table public.products enable row level security;
drop policy if exists products_public_read on public.products;
create policy products_public_read on public.products
  for select to anon, authenticated using (is_active and is_available);

alter table public.product_variants enable row level security;
drop policy if exists product_variants_public_read on public.product_variants;
create policy product_variants_public_read on public.product_variants
  for select to anon, authenticated using (true);

alter table public.product_packaging enable row level security;
drop policy if exists product_packaging_public_read on public.product_packaging;
create policy product_packaging_public_read on public.product_packaging
  for select to anon, authenticated using (is_active);

alter table public.reviews enable row level security;

alter table public.modifier_groups enable row level security;
drop policy if exists modifier_groups_public_read on public.modifier_groups;
create policy modifier_groups_public_read on public.modifier_groups
  for select to anon, authenticated using (true);

alter table public.modifiers enable row level security;
drop policy if exists modifiers_public_read on public.modifiers;
create policy modifiers_public_read on public.modifiers
  for select to anon, authenticated using (true);

alter table public.product_modifier_groups enable row level security;
drop policy if exists product_modifier_groups_public_read on public.product_modifier_groups;
create policy product_modifier_groups_public_read on public.product_modifier_groups
  for select to anon, authenticated using (true);

alter table public.combos enable row level security;
drop policy if exists combos_public_read on public.combos;
create policy combos_public_read on public.combos
  for select to anon, authenticated using (is_active and is_available);

alter table public.combo_items enable row level security;
drop policy if exists combo_items_public_read on public.combo_items;
create policy combo_items_public_read on public.combo_items
  for select to anon, authenticated using (true);

alter table public.combo_slots enable row level security;
drop policy if exists combo_slots_public_read on public.combo_slots;
create policy combo_slots_public_read on public.combo_slots
  for select to anon, authenticated using (true);

alter table public.combo_slot_options enable row level security;
drop policy if exists combo_slot_options_public_read on public.combo_slot_options;
create policy combo_slot_options_public_read on public.combo_slot_options
  for select to anon, authenticated using (true);

alter table public.offers enable row level security;
drop policy if exists offers_public_read on public.offers;
create policy offers_public_read on public.offers
  for select to anon, authenticated using (is_active);

alter table public.offer_products enable row level security;
drop policy if exists offer_products_public_read on public.offer_products;
create policy offer_products_public_read on public.offer_products
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.offers
      where offers.id = offer_products.offer_id
        and offers.is_active
    )
  );

alter table public.zones enable row level security;
drop policy if exists zones_public_read on public.zones;
create policy zones_public_read on public.zones
  for select to anon, authenticated using (is_active);

alter table public.payment_methods enable row level security;
drop policy if exists payment_methods_public_read on public.payment_methods;
create policy payment_methods_public_read on public.payment_methods
  for select to anon, authenticated using (is_active);

-- ---------------------------------------------------------------------------
-- Perfiles
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (id = auth.uid());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Un usuario no puede ascenderse a admin ni a gestor desde el cliente.
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    new.is_admin := old.is_admin;
    new.is_manager := old.is_manager;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_no_escalation on public.profiles;
create trigger profiles_no_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

-- Crea el perfil público cuando Supabase Auth da de alta un cliente.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, preferred_locale)
  values (
    new.id,
    new.email,
    nullif(new.raw_user_meta_data->>'full_name', ''),
    coalesce(nullif(new.raw_user_meta_data->>'locale', ''), 'es')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Direcciones
-- ---------------------------------------------------------------------------
alter table public.addresses enable row level security;

drop policy if exists addresses_select_own on public.addresses;
create policy addresses_select_own on public.addresses
  for select to authenticated using (profile_id = auth.uid());

drop policy if exists addresses_insert_own on public.addresses;
create policy addresses_insert_own on public.addresses
  for insert to authenticated with check (profile_id = auth.uid());

drop policy if exists addresses_update_own on public.addresses;
create policy addresses_update_own on public.addresses
  for update to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

drop policy if exists addresses_delete_own on public.addresses;
create policy addresses_delete_own on public.addresses
  for delete to authenticated using (profile_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Favoritos
-- ---------------------------------------------------------------------------
alter table public.favorites enable row level security;

drop policy if exists favorites_select_own on public.favorites;
create policy favorites_select_own on public.favorites
  for select to authenticated using (profile_id = auth.uid());

drop policy if exists favorites_insert_own on public.favorites;
create policy favorites_insert_own on public.favorites
  for insert to authenticated with check (profile_id = auth.uid());

drop policy if exists favorites_delete_own on public.favorites;
create policy favorites_delete_own on public.favorites
  for delete to authenticated using (profile_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Carrito
-- ---------------------------------------------------------------------------
alter table public.carts enable row level security;

drop policy if exists carts_select_own on public.carts;
create policy carts_select_own on public.carts
  for select to authenticated using (profile_id = auth.uid());

drop policy if exists carts_insert_own on public.carts;
create policy carts_insert_own on public.carts
  for insert to authenticated with check (profile_id = auth.uid());

drop policy if exists carts_update_own on public.carts;
create policy carts_update_own on public.carts
  for update to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

drop policy if exists carts_delete_own on public.carts;
create policy carts_delete_own on public.carts
  for delete to authenticated using (profile_id = auth.uid());

alter table public.cart_items enable row level security;

drop policy if exists cart_items_all_own on public.cart_items;
create policy cart_items_all_own on public.cart_items
  for all to authenticated
  using (exists (
    select 1 from public.carts c
    where c.id = cart_items.cart_id and c.profile_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.carts c
    where c.id = cart_items.cart_id and c.profile_id = auth.uid()
  ));

-- ---------------------------------------------------------------------------
-- Pedidos, pagos, puntos y referidos: lectura de lo propio
-- ---------------------------------------------------------------------------
alter table public.orders enable row level security;

drop policy if exists orders_select_own on public.orders;
create policy orders_select_own on public.orders
  for select to authenticated using (profile_id = auth.uid());

alter table public.order_items enable row level security;

drop policy if exists order_items_select_own on public.order_items;
create policy order_items_select_own on public.order_items
  for select to authenticated using (exists (
    select 1 from public.orders o
    where o.id = order_items.order_id and o.profile_id = auth.uid()
  ));

alter table public.order_events enable row level security;

drop policy if exists order_events_select_own on public.order_events;
create policy order_events_select_own on public.order_events
  for select to authenticated using (exists (
    select 1 from public.orders o
    where o.id = order_events.order_id and o.profile_id = auth.uid()
  ));

alter table public.payments enable row level security;

drop policy if exists payments_select_own on public.payments;
create policy payments_select_own on public.payments
  for select to authenticated using (exists (
    select 1 from public.orders o
    where o.id = payments.order_id and o.profile_id = auth.uid()
  ));

alter table public.points_ledger enable row level security;

drop policy if exists points_ledger_select_own on public.points_ledger;
create policy points_ledger_select_own on public.points_ledger
  for select to authenticated using (profile_id = auth.uid());

alter table public.referral_codes enable row level security;

drop policy if exists referral_codes_select_own on public.referral_codes;
create policy referral_codes_select_own on public.referral_codes
  for select to authenticated using (profile_id = auth.uid());

alter table public.referrals enable row level security;

drop policy if exists referrals_select_own on public.referrals;
create policy referrals_select_own on public.referrals
  for select to authenticated using (
    referrer_id = auth.uid() or referee_id = auth.uid()
  );

alter table public.notifications enable row level security;

drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select to authenticated using (profile_id = auth.uid());

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

alter table public.campaigns enable row level security;

drop policy if exists campaigns_manager_read on public.campaigns;
create policy campaigns_manager_read on public.campaigns
  for select to authenticated using (manager_id = auth.uid());

alter table public.points_redemptions enable row level security;

drop policy if exists points_redemptions_select_own on public.points_redemptions;
create policy points_redemptions_select_own on public.points_redemptions
  for select to authenticated using (profile_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Sin acceso de cliente: solo el servidor (rol postgres)
-- ---------------------------------------------------------------------------
alter table public.settings enable row level security;
alter table public.couriers enable row level security;
alter table public.delivery_slots enable row level security;
alter table public.audit_log enable row level security;
alter table public.coupons enable row level security;
alter table public.coupon_redemptions enable row level security;
alter table public.manager_invites enable row level security;
