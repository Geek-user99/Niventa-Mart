-- Niventa Mart Production Database Schema & Row Level Security
-- Run this in Supabase SQL Editor or via Supabase CLI (`supabase db push`)

create extension if not exists pgcrypto;

-- 1. Admin Authorization Table
-- Add your Supabase Auth admin user UUID here after creating the user in Authentication -> Users
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'admin' check (role in ('admin', 'super_admin')),
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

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

create policy "Admins can view own admin record"
  on public.admin_users for select
  to authenticated
  using (auth.uid() = user_id);

-- 2. Public Products Catalog (Never stores wholesale supplier costs)
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  supplier_product_id text unique,
  slug text not null unique,
  name text not null,
  category text not null default 'Apparel',
  description text not null default '',
  images jsonb not null default '[]'::jsonb,
  selling_price numeric(10, 2) not null check (selling_price >= 0),
  compare_at_price numeric(10, 2),
  in_stock boolean not null default true,
  variants jsonb not null default '[]'::jsonb,
  is_published boolean not null default false,
  is_featured boolean not null default false,
  display_order integer not null default 100,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;

create policy "Public can read published products"
  on public.products for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

create policy "Only admins can insert products"
  on public.products for insert
  to authenticated
  with check (public.is_admin());

create policy "Only admins can update products"
  on public.products for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Only admins can delete products"
  on public.products for delete
  to authenticated
  using (public.is_admin());

-- 3. Private Supplier Cost & Minimum Selling Price Table (Strictly Admin-Only)
create table if not exists public.product_supplier_costs (
  product_id uuid primary key references public.products(id) on delete cascade,
  cost_price numeric(10, 2) not null default 0,
  packaging_cost numeric(10, 2) not null default 0,
  suggested_price numeric(10, 2) not null default 0,
  min_price_customer_pays_delivery numeric(10, 2) not null default 0,
  min_price_reseller_inside_dhaka numeric(10, 2) not null default 0,
  min_price_reseller_outside_dhaka numeric(10, 2) not null default 0,
  raw_supplier_payload jsonb,
  updated_at timestamptz not null default now()
);

alter table public.product_supplier_costs enable row level security;

create policy "Only admins can access supplier costs"
  on public.product_supplier_costs for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 4. Hero Banners
create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text not null default '',
  cta_label text not null default 'Shop Now',
  image_url text not null,
  target_url text not null default '/shop',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  show_overlay_text boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.banners enable row level security;

create policy "Public can view active banners"
  on public.banners for select
  to anon, authenticated
  using (is_active = true or public.is_admin());

create policy "Only admins can manage banners"
  on public.banners for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 5. Storefront Website Settings
create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  store_name text not null default 'Niventa Mart',
  support_email text not null default 'support@niventamart.xyz',
  announcement_enabled boolean not null default true,
  announcement_text text not null default 'Cash on Delivery across Bangladesh · Inside Dhaka ৳70 · Outside Dhaka ৳130',
  announcement_marquee boolean not null default true,
  announcement_speed_seconds integer not null default 26 check (announcement_speed_seconds between 8 and 90),
  delivery_inside_dhaka numeric(10, 2) not null default 70 check (delivery_inside_dhaka >= 0),
  delivery_outside_dhaka numeric(10, 2) not null default 130 check (delivery_outside_dhaka >= 0),
  delivery_charge_enabled boolean not null default true,
  delivery_charge_paid_by_customer boolean not null default true,
  social_links jsonb not null default '{"facebook":"","instagram":"","tiktok":"","youtube":""}'::jsonb,
  order_bump_enabled boolean not null default false,
  order_bump_title text not null default 'Add one of these items together to unlock a special offer!',
  order_bump_offer_type text not null default 'fixed_discount' check (order_bump_offer_type in ('fixed_discount', 'percent_discount', 'free_delivery')),
  order_bump_discount_value numeric(10, 2) not null default 100,
  order_bump_product_ids jsonb not null default '[]'::jsonb,
  show_sample_reviews boolean not null default true,
  auto_dispatch_supplier boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

create policy "Public can read site settings"
  on public.site_settings for select
  to anon, authenticated
  using (true);

create policy "Only admins can update site settings"
  on public.site_settings for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 6. Customer Orders (Created only via Edge Function service_role; readable only by Admins)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null,
  customer_phone text not null,
  customer_division text not null,
  customer_district text not null,
  customer_area text not null,
  customer_address text not null,
  customer_note text not null default '',
  delivery_zone text not null check (delivery_zone in ('inside_dhaka', 'outside_dhaka')),
  subtotal numeric(10, 2) not null check (subtotal >= 0),
  delivery_charge numeric(10, 2) not null check (delivery_charge >= 0),
  coupon_code text,
  coupon_discount numeric(10, 2) not null default 0,
  order_bump_applied boolean not null default false,
  order_bump_discount numeric(10, 2) not null default 0,
  discount_total numeric(10, 2) not null default 0,
  total_amount numeric(10, 2) not null check (total_amount >= 0),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
  supplier_sync_status text not null default 'not_sent',
  supplier_order_ids jsonb not null default '[]'::jsonb,
  supplier_last_response jsonb,
  push_notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders enable row level security;

create policy "Only admins can read orders"
  on public.orders for select
  to authenticated
  using (public.is_admin());

create policy "Only admins can update orders"
  on public.orders for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 7. Order Line Items
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  supplier_product_id text,
  product_name text not null,
  selected_color text,
  selected_size text,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  line_total numeric(10, 2) not null check (line_total >= 0)
);

alter table public.order_items enable row level security;

create policy "Only admins can read order items"
  on public.order_items for select
  to authenticated
  using (public.is_admin());

-- 8. Customer Reviews (Sample/Demo flag explicitly tracked)
create table if not exists public.customer_reviews (
  id uuid primary key default gen_random_uuid(),
  author_name text not null,
  location text not null default 'Dhaka',
  product_title text not null default '',
  rating integer not null default 5 check (rating between 1 and 5),
  review_text text not null,
  is_sample boolean not null default false,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.customer_reviews enable row level security;

create policy "Public can read published reviews"
  on public.customer_reviews for select
  to anon, authenticated
  using (is_published = true or public.is_admin());

create policy "Only admins can manage reviews"
  on public.customer_reviews for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 9. Admin Push Subscriptions & Notification Preferences
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text default '',
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

create policy "Admins manage own push subscriptions"
  on public.push_subscriptions for all
  to authenticated
  using (public.is_admin() and auth.uid() = user_id)
  with check (public.is_admin() and auth.uid() = user_id);

-- 10. Notification Delivery Log (Prevents duplicate notifications per order)
create table if not exists public.notification_logs (
  order_id uuid primary key references public.orders(id) on delete cascade,
  sent_at timestamptz not null default now(),
  recipient_count integer not null default 0
);

alter table public.notification_logs enable row level security;

create policy "Only admins can read notification logs"
  on public.notification_logs for select
  to authenticated
  using (public.is_admin());

-- 11. Edge Function Rate Limits (Service Role Only)
create table if not exists public.rate_limits (
  key text primary key,
  count integer not null default 1,
  window_start timestamptz not null default now()
);

alter table public.rate_limits enable row level security;

-- 12. Discount Coupons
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

create policy "Public can read active coupons"
  on public.coupons for select
  to anon, authenticated
  using (is_active = true or public.is_admin());

create policy "Only admins can manage coupons"
  on public.coupons for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Updated_at trigger helper
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at before update on public.products
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_banners_updated_at on public.banners;
create trigger trg_banners_updated_at before update on public.banners
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_settings_updated_at on public.site_settings;
create trigger trg_settings_updated_at before update on public.site_settings
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at before update on public.orders
  for each row execute function public.touch_updated_at();

-- Initial Site Settings Row
insert into public.site_settings (id) values (1) on conflict (id) do nothing;

-- Schema & Table Privileges (RLS policies below still enforce strict access control)
grant usage on schema public to anon, authenticated, service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant all privileges on all routines in schema public to service_role;
grant select on public.site_settings, public.products, public.banners, public.customer_reviews, public.coupons to anon, authenticated;
grant select, insert, update, delete on public.products, public.product_supplier_costs, public.banners, public.site_settings, public.orders, public.order_items, public.customer_reviews, public.push_subscriptions, public.notification_logs, public.admin_users, public.coupons to authenticated;
grant execute on function public.is_admin() to anon, authenticated, service_role;
