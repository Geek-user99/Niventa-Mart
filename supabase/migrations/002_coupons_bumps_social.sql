-- Niventa Mart Migration 002:
-- 1. Ensures admin access + table privileges (fixes silent 0-product / permission denied errors)
-- 2. Adds Delivery Charge ON/OFF toggle, Social Media Links, and Checkout Order Bump settings
-- 3. Creates Coupons table + RLS + Order discount tracking columns
-- Copy and run this entire script once in Supabase Dashboard -> SQL Editor.

-- Ensure primary Auth user is automatically recognized as Admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and (
      auth.uid() = (select id from auth.users order by created_at asc limit 1)
      or exists (select 1 from public.admin_users where user_id = auth.uid())
    );
$$;

-- Extend site_settings for Delivery ON/OFF, Social Media Links, and Order Bump Offers
alter table public.site_settings
  add column if not exists delivery_charge_enabled boolean not null default true,
  add column if not exists social_links jsonb not null default '{"facebook":"","instagram":"","tiktok":"","youtube":""}'::jsonb,
  add column if not exists order_bump_enabled boolean not null default false,
  add column if not exists order_bump_title text not null default 'Add one of these items together to unlock a special offer!',
  add column if not exists order_bump_offer_type text not null default 'fixed_discount',
  add column if not exists order_bump_discount_value numeric(10, 2) not null default 100,
  add column if not exists order_bump_product_ids jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'site_settings_order_bump_offer_type_check'
  ) then
    alter table public.site_settings
      add constraint site_settings_order_bump_offer_type_check
      check (order_bump_offer_type in ('fixed_discount', 'percent_discount', 'free_delivery'));
  end if;
end $$;

-- Coupons Table
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type text not null check (discount_type in ('fixed', 'percent', 'free_delivery')),
  discount_value numeric(10, 2) not null default 0 check (discount_value >= 0),
  min_order_amount numeric(10, 2) not null default 0 check (min_order_amount >= 0),
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.coupons enable row level security;

drop policy if exists "Public can read active coupons" on public.coupons;
create policy "Public can read active coupons"
  on public.coupons for select
  to anon, authenticated
  using (is_active = true or public.is_admin());

drop policy if exists "Only admins can manage coupons" on public.coupons;
create policy "Only admins can manage coupons"
  on public.coupons for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Track Coupon & Order Bump Discounts on Orders
alter table public.orders
  add column if not exists coupon_code text,
  add column if not exists coupon_discount numeric(10, 2) not null default 0,
  add column if not exists order_bump_applied boolean not null default false,
  add column if not exists order_bump_discount numeric(10, 2) not null default 0,
  add column if not exists discount_total numeric(10, 2) not null default 0;

-- Ensure initial settings row exists and disable automatic supplier dispatch so admin confirms orders first
insert into public.site_settings (id) values (1) on conflict (id) do nothing;
alter table public.site_settings alter column auto_dispatch_supplier set default false;
update public.site_settings set auto_dispatch_supplier = false where id = 1;

-- Explicit Table, Sequence & Function Grants (RLS still enforces admin/public boundaries)
grant usage on schema public to anon, authenticated, service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant all privileges on all routines in schema public to service_role;
grant select on public.site_settings, public.products, public.banners, public.customer_reviews, public.coupons to anon, authenticated;
grant select, insert, update, delete on public.products, public.product_supplier_costs, public.banners, public.site_settings, public.orders, public.order_items, public.customer_reviews, public.push_subscriptions, public.notification_logs, public.admin_users, public.coupons to authenticated;
grant execute on function public.is_admin() to anon, authenticated, service_role;
