import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured, supabase } from './supabase';
import type {
  AdminProduct,
  Banner,
  CustomerReview,
  OrderRecord,
  OrderStatus,
  Product,
  SiteSettings,
} from '../types/store';

export interface StorefrontBootstrap {
  settings: SiteSettings;
  banners: Banner[];
  products: Product[];
  reviews: CustomerReview[];
  vapidPublicKey: string;
}

export interface CheckoutPayload {
  customerName: string;
  customerPhone: string;
  customerDivision: string;
  customerDistrict: string;
  customerArea: string;
  customerAddress: string;
  customerNote?: string;
  items: Array<{
    productId: string;
    selectedColor: string | null;
    selectedSize: string | null;
    quantity: number;
  }>;
}

export interface OrderConfirmation {
  orderNumber: string;
  status: OrderStatus;
  subtotal: number;
  deliveryCharge: number;
  totalAmount: number;
  deliveryZone: 'inside_dhaka' | 'outside_dhaka';
  createdAt: string;
  items: Array<{
    productName: string;
    selectedColor: string | null;
    selectedSize: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
}

const envVapidPublicKey = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) || '';

// Map Supabase snake_case rows into frontend camelCase interfaces
function mapProductRow(row: Record<string, unknown>, costRow?: Record<string, unknown>): AdminProduct {
  return {
    id: String(row.id),
    supplierProductId: row.supplier_product_id ? String(row.supplier_product_id) : null,
    slug: String(row.slug),
    name: String(row.name),
    category: String(row.category || 'Apparel'),
    description: String(row.description || ''),
    images: Array.isArray(row.images) ? (row.images as string[]) : [],
    sellingPrice: Number(row.selling_price || 0),
    compareAtPrice: row.compare_at_price !== null && row.compare_at_price !== undefined ? Number(row.compare_at_price) : null,
    inStock: Boolean(row.in_stock),
    variants: Array.isArray(row.variants) ? (row.variants as Product['variants']) : [],
    isPublished: Boolean(row.is_published),
    isFeatured: Boolean(row.is_featured),
    displayOrder: Number(row.display_order || 100),
    lastSyncedAt: row.last_synced_at ? String(row.last_synced_at) : null,
    costPrice: Number(costRow?.cost_price || 0),
    packagingCost: Number(costRow?.packaging_cost || 0),
    suggestedPrice: Number(costRow?.suggested_price || row.selling_price || 0),
    minPriceCustomerPaysDelivery: Number(costRow?.min_price_customer_pays_delivery || 0),
    minPriceResellerInsideDhaka: Number(costRow?.min_price_reseller_inside_dhaka || 0),
    minPriceResellerOutsideDhaka: Number(costRow?.min_price_reseller_outside_dhaka || 0),
  };
}

function mapBannerRow(row: Record<string, unknown>): Banner {
  return {
    id: String(row.id),
    title: String(row.title),
    subtitle: String(row.subtitle || ''),
    ctaLabel: String(row.cta_label || 'Shop Now'),
    imageUrl: String(row.image_url),
    targetUrl: String(row.target_url || '/shop'),
    sortOrder: Number(row.sort_order || 0),
    isActive: Boolean(row.is_active),
    showOverlayText: Boolean(row.show_overlay_text ?? true),
  };
}

function mapSettingsRow(row: Record<string, unknown>): SiteSettings {
  return {
    storeName: String(row.store_name || 'Niventa Mart'),
    supportEmail: String(row.support_email || 'support@niventamart.xyz'),
    announcementEnabled: Boolean(row.announcement_enabled ?? true),
    announcementText: String(row.announcement_text || ''),
    announcementMarquee: Boolean(row.announcement_marquee ?? true),
    announcementSpeedSeconds: Number(row.announcement_speed_seconds || 26),
    deliveryInsideDhaka: Number(row.delivery_inside_dhaka ?? 70),
    deliveryOutsideDhaka: Number(row.delivery_outside_dhaka ?? 130),
    deliveryChargePaidByCustomer: Boolean(row.delivery_charge_paid_by_customer ?? true),
    showSampleReviews: Boolean(row.show_sample_reviews ?? true),
    autoDispatchSupplier: Boolean(row.auto_dispatch_supplier ?? true),
  };
}

function mapReviewRow(row: Record<string, unknown>): CustomerReview {
  return {
    id: String(row.id),
    authorName: String(row.author_name),
    location: String(row.location || ''),
    productTitle: String(row.product_title || ''),
    rating: Number(row.rating || 5),
    reviewText: String(row.review_text || ''),
    isSample: Boolean(row.is_sample),
    isPublished: Boolean(row.is_published),
  };
}

const BUILTIN_BANNERS: Banner[] = [
  {
    id: 'builtin-banner-1',
    title: 'Signature Heavyweight Collection',
    subtitle: '',
    ctaLabel: 'Explore Collection',
    imageUrl: '/src/assets/images/hero_main_collection_16x9_1796060107446.jpg',
    targetUrl: '/shop',
    sortOrder: 1,
    isActive: true,
    showOverlayText: false,
  },
  {
    id: 'builtin-banner-2',
    title: '350 GSM Solid Pullover Hoodies',
    subtitle: '',
    ctaLabel: 'Shop Solid Hoodies',
    imageUrl: '/src/assets/images/hero_solid_hoodies_1796058989059.jpg',
    targetUrl: '/product/premium-350-gsm-solid-color-pullover-hoodie',
    sortOrder: 2,
    isActive: true,
    showOverlayText: true,
  },
  {
    id: 'builtin-banner-3',
    title: 'Paisley Hoodie & Dropshoulder Combo',
    subtitle: '',
    ctaLabel: 'View Combo Set',
    imageUrl: '/src/assets/images/hero_paisley_combo_1796058991641.jpg',
    targetUrl: '/product/paisley-hoodie-dropshoulder-tshirt-combo',
    sortOrder: 3,
    isActive: true,
    showOverlayText: true,
  },
  {
    id: 'builtin-banner-4',
    title: 'Minimalist Everyday Capsule',
    subtitle: '',
    ctaLabel: 'Browse Essentials',
    imageUrl: '/src/assets/images/hero_urban_capsule_1796058990383.jpg',
    targetUrl: '/categories',
    sortOrder: 4,
    isActive: true,
    showOverlayText: true,
  },
];

const BUILTIN_REVIEWS: CustomerReview[] = [
  {
    id: 'rev-1',
    authorName: 'Tanvir Ahmed',
    location: 'Dhanmondi, Dhaka',
    productTitle: 'Premium 350 GSM Solid Color Pullover Hoodie',
    rating: 5,
    reviewText:
      'হুডির কাপড়টা সত্যিই অনেক মোটা আর নরম। 350 GSM fleece winter-এর জন্য একদম পারফেক্ট, stitching-ও খুব neat।',
    isSample: true,
    isPublished: true,
  },
  {
    id: 'rev-2',
    authorName: 'Nafisa Rahman',
    location: 'Uttara, Dhaka',
    productTitle: 'Paisley Hoodie & Dropshoulder T-Shirt Combo',
    rating: 5,
    reviewText:
      'Combo pack-টা ভাইয়ার জন্য নিয়েছিলাম। Paisley print-টা wash করার পরও একদম crisp আছে, fitting-ও দারুণ।',
    isSample: true,
    isPublished: true,
  },
  {
    id: 'rev-3',
    authorName: 'Shakib Hasan',
    location: 'Agrabad, Chattogram',
    productTitle: 'Premium 350 GSM Solid Color Pullover Hoodie',
    rating: 5,
    reviewText:
      'Chattogram-এ ৩ দিনের মধ্যেই cash on delivery পেয়েছি। Caramel color-টা ছবি থেকে বাস্তবে আরও সুন্দর লাগে।',
    isSample: true,
    isPublished: true,
  },
  {
    id: 'rev-4',
    authorName: 'Mahmudul Karim',
    location: 'Mirpur, Dhaka',
    productTitle: 'Heavyweight 260 GSM Dropshoulder Tee',
    rating: 5,
    reviewText:
      'ড্রপশোল্ডার টি-শার্টের গলার রিব আর ফ্যাব্রিকের ওজন খুবই প্রিমিয়াম। রেগুলার ব্যবহারের জন্য অসাধারণ।',
    isSample: true,
    isPublished: true,
  },
];

// Showcase fallback displayed before Business Koro products are synced into Supabase (strictly public fields)
const BUILTIN_PRODUCTS: Product[] = [
  {
    id: 'prod-solid-hoodie-350',
    supplierProductId: null,
    slug: 'premium-350-gsm-solid-color-pullover-hoodie',
    name: 'Premium 350 GSM Solid Color Pullover Hoodie',
    category: 'Hoodies',
    description:
      'Crafted from heavyweight 350 GSM brushed cotton fleece with a structured double-layer hood, reinforced kangaroo pocket, and durable ribbed cuffs engineered to retain their shape.',
    images: [
      '/src/assets/images/product_solid_hoodie_1796058987004.jpg',
      '/src/assets/images/hero_solid_hoodies_1796058989059.jpg',
    ],
    sellingPrice: 1390,
    compareAtPrice: 1650,
    inStock: true,
    variants: [
      { color: 'Black', size: 'M', inStock: true },
      { color: 'Black', size: 'L', inStock: true },
      { color: 'Black', size: 'XL', inStock: true },
      { color: 'Navy', size: 'M', inStock: true },
      { color: 'Navy', size: 'L', inStock: true },
      { color: 'Cream', size: 'M', inStock: true },
      { color: 'Cream', size: 'L', inStock: true },
      { color: 'Caramel', size: 'L', inStock: true },
      { color: 'Caramel', size: 'XL', inStock: true },
    ],
    isPublished: true,
    isFeatured: true,
    displayOrder: 1,
    lastSyncedAt: null,
  },
  {
    id: 'prod-paisley-combo',
    supplierProductId: null,
    slug: 'paisley-hoodie-dropshoulder-tshirt-combo',
    name: 'Paisley Hoodie & Dropshoulder T-Shirt Combo',
    category: 'Combos',
    description:
      'Two-piece streetwear pairing combining our 350 GSM black pullover hoodie and matching 260 GSM oversized dropshoulder t-shirt, finished with high-density white paisley screen artwork.',
    images: [
      '/src/assets/images/product_paisley_combo_1796058987705.jpg',
      '/src/assets/images/hero_paisley_combo_1796058991641.jpg',
    ],
    sellingPrice: 1890,
    compareAtPrice: 2250,
    inStock: true,
    variants: [
      { color: 'Black', size: 'M', inStock: true },
      { color: 'Black', size: 'L', inStock: true },
      { color: 'Black', size: 'XL', inStock: true },
    ],
    isPublished: true,
    isFeatured: true,
    displayOrder: 2,
    lastSyncedAt: null,
  },
  {
    id: 'prod-dropshoulder-tee',
    supplierProductId: null,
    slug: 'heavyweight-260-gsm-dropshoulder-tee',
    name: 'Heavyweight 260 GSM Dropshoulder Tee',
    category: 'T-Shirts',
    description:
      'Architectural relaxed fit cut from 260 GSM combed ring-spun cotton with a thick 1-inch ribbed neckline for crisp everyday structure.',
    images: [
      '/src/assets/images/product_dropshoulder_tee_1796058988981.jpg',
      '/src/assets/images/hero_urban_capsule_1796058990383.jpg',
    ],
    sellingPrice: 690,
    compareAtPrice: 850,
    inStock: true,
    variants: [
      { color: 'Stone Beige', size: 'M', inStock: true },
      { color: 'Stone Beige', size: 'L', inStock: true },
      { color: 'Olive', size: 'M', inStock: true },
      { color: 'Olive', size: 'L', inStock: true },
      { color: 'Charcoal', size: 'L', inStock: true },
    ],
    isPublished: true,
    isFeatured: true,
    displayOrder: 3,
    lastSyncedAt: null,
  },
];

export async function fetchStorefrontBootstrap(): Promise<StorefrontBootstrap> {
  if (isSupabaseConfigured && supabase) {
    const [settingsRes, bannersRes, productsRes, reviewsRes] = await Promise.all([
      supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('banners').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
      supabase.from('products').select('*').eq('is_published', true).order('display_order', { ascending: true }),
      supabase.from('customer_reviews').select('*').eq('is_published', true),
    ]);

    const settings = settingsRes.data
      ? mapSettingsRow(settingsRes.data as Record<string, unknown>)
      : {
          storeName: 'Niventa Mart',
          supportEmail: 'support@niventamart.xyz',
          announcementEnabled: true,
          announcementText: 'Cash on Delivery across Bangladesh · Inside Dhaka ৳70 · Outside Dhaka ৳130',
          announcementMarquee: true,
          announcementSpeedSeconds: 26,
          deliveryInsideDhaka: 70,
          deliveryOutsideDhaka: 130,
          deliveryChargePaidByCustomer: true,
          showSampleReviews: true,
          autoDispatchSupplier: true,
        };

    const dbBanners = (bannersRes.data || []).map((b) => mapBannerRow(b as Record<string, unknown>));
    const dbProducts = (productsRes.data || []).map((p) => mapProductRow(p as Record<string, unknown>));
    const dbReviews = (reviewsRes.data || []).map((r) => mapReviewRow(r as Record<string, unknown>));
    const sourceReviews = dbReviews.length > 0 ? dbReviews : BUILTIN_REVIEWS;
    const filteredReviews = settings.showSampleReviews
      ? sourceReviews
      : sourceReviews.filter((r) => !r.isSample);

    return {
      settings,
      banners: dbBanners.length > 0 ? dbBanners : BUILTIN_BANNERS,
      products: dbProducts.length > 0 ? dbProducts : BUILTIN_PRODUCTS,
      reviews: filteredReviews,
      vapidPublicKey: envVapidPublicKey,
    };
  }

  const res = await fetch('/api/storefront/bootstrap');
  if (!res.ok) throw new Error('Unable to load storefront catalog.');
  return res.json();
}

export async function submitOrder(payload: CheckoutPayload): Promise<OrderConfirmation> {
  if (isSupabaseConfigured) {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Checkout failed.');
    return data.order;
  }

  const res = await fetch('/api/storefront/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Checkout failed.');
  return data.order;
}

export async function trackOrderStatus(orderNumber: string, phone: string) {
  if (isSupabaseConfigured) {
    const url = `${SUPABASE_URL}/functions/v1/order-status?orderNumber=${encodeURIComponent(
      orderNumber
    )}&phone=${encodeURIComponent(phone)}`;
    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
      },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Order not found.');
    return data.order;
  }

  const res = await fetch(
    `/api/storefront/track?orderNumber=${encodeURIComponent(orderNumber)}&phone=${encodeURIComponent(phone)}`
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Order not found.');
  return data.order;
}

// ------------------------------------------------------------
// ADMIN API ADAPTER (Supabase Auth + RLS OR Preview Server Auth)
// ------------------------------------------------------------
export async function getAdminAuthMode(): Promise<{
  mode: 'supabase' | 'local';
  configuredViaEnv: boolean;
  claimed: boolean;
}> {
  if (isSupabaseConfigured) {
    return { mode: 'supabase', configuredViaEnv: true, claimed: true };
  }
  const res = await fetch('/api/admin/auth-status');
  const data = await res.json();
  return { mode: 'local', ...data };
}

export async function adminLogin(
  email: string,
  password: string
): Promise<{ token: string; email: string }> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      throw new Error(error?.message || 'Supabase login failed.');
    }
    const { data: isAdmin, error: rpcErr } = await supabase.rpc('is_admin');
    if (rpcErr || !isAdmin) {
      await supabase.auth.signOut();
      throw new Error(
        'Admin check failed. Please run the 4-line is_admin() SQL update in Supabase SQL Editor.'
      );
    }
    return { token: data.session.access_token, email: data.user.email || email };
  }

  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Login failed.');
  return data;
}

export async function adminBootstrapLocal(
  email: string,
  password: string
): Promise<{ token: string; email: string }> {
  const res = await fetch('/api/admin/bootstrap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Setup failed.');
  return data;
}

export async function adminFetchDashboard(token: string): Promise<{
  settings: SiteSettings;
  banners: Banner[];
  products: AdminProduct[];
  orders: OrderRecord[];
  reviews: CustomerReview[];
  vapidPublicKey: string;
  supplierKeyConfigured: boolean;
  pushSubscriptionCount: number;
}> {
  if (isSupabaseConfigured && supabase) {
    const [settingsRes, bannersRes, productsRes, costsRes, ordersRes, itemsRes, reviewsRes, pushRes] =
      await Promise.all([
        supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('banners').select('*').order('sort_order', { ascending: true }),
        supabase.from('products').select('*').order('display_order', { ascending: true }),
        supabase.from('product_supplier_costs').select('*'),
        supabase.from('orders').select('*').order('created_at', { ascending: false }),
        supabase.from('order_items').select('*'),
        supabase.from('customer_reviews').select('*').order('created_at', { ascending: false }),
        supabase.from('push_subscriptions').select('id, enabled').eq('enabled', true),
      ]);

    const costsByProduct = new Map<string, Record<string, unknown>>();
    for (const c of costsRes.data || []) {
      costsByProduct.set(String((c as Record<string, unknown>).product_id), c as Record<string, unknown>);
    }

    const itemsByOrder = new Map<string, OrderRecord['items']>();
    for (const it of itemsRes.data || []) {
      const row = it as Record<string, unknown>;
      const oid = String(row.order_id);
      const list = itemsByOrder.get(oid) || [];
      list.push({
        productId: row.product_id ? String(row.product_id) : null,
        supplierProductId: row.supplier_product_id ? String(row.supplier_product_id) : null,
        productName: String(row.product_name),
        selectedColor: row.selected_color ? String(row.selected_color) : null,
        selectedSize: row.selected_size ? String(row.selected_size) : null,
        quantity: Number(row.quantity),
        unitPrice: Number(row.unit_price),
        lineTotal: Number(row.line_total),
      });
      itemsByOrder.set(oid, list);
    }

    const orders: OrderRecord[] = (ordersRes.data || []).map((o) => {
      const row = o as Record<string, unknown>;
      return {
        id: String(row.id),
        orderNumber: String(row.order_number),
        customerName: String(row.customer_name),
        customerPhone: String(row.customer_phone),
        customerDivision: String(row.customer_division),
        customerDistrict: String(row.customer_district),
        customerArea: String(row.customer_area),
        customerAddress: String(row.customer_address),
        customerNote: String(row.customer_note || ''),
        deliveryZone: (row.delivery_zone as 'inside_dhaka' | 'outside_dhaka') || 'inside_dhaka',
        subtotal: Number(row.subtotal),
        deliveryCharge: Number(row.delivery_charge),
        totalAmount: Number(row.total_amount),
        status: (row.status as OrderStatus) || 'pending',
        supplierSyncStatus: String(row.supplier_sync_status || 'manual_pending'),
        supplierOrderIds: Array.isArray(row.supplier_order_ids) ? (row.supplier_order_ids as string[]) : [],
        supplierLastResponse: row.supplier_last_response,
        pushNotifiedAt: row.push_notified_at ? String(row.push_notified_at) : null,
        createdAt: String(row.created_at),
        items: itemsByOrder.get(String(row.id)) || [],
      };
    });

    return {
      settings: mapSettingsRow((settingsRes.data || {}) as Record<string, unknown>),
      banners: (bannersRes.data || []).map((b) => mapBannerRow(b as Record<string, unknown>)),
      products: (productsRes.data || []).map((p) => {
        const row = p as Record<string, unknown>;
        return mapProductRow(row, costsByProduct.get(String(row.id)));
      }),
      orders,
      reviews: (reviewsRes.data || []).map((r) => mapReviewRow(r as Record<string, unknown>)),
      vapidPublicKey: envVapidPublicKey,
      supplierKeyConfigured: true,
      pushSubscriptionCount: (pushRes.data || []).length,
    };
  }

  const res = await fetch('/api/admin/dashboard', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load admin console.');
  return data;
}

export async function adminUpdateSettings(token: string, settings: SiteSettings) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('site_settings')
      .update({
        store_name: settings.storeName,
        support_email: settings.supportEmail,
        announcement_enabled: settings.announcementEnabled,
        announcement_text: settings.announcementText,
        announcement_marquee: settings.announcementMarquee,
        announcement_speed_seconds: settings.announcementSpeedSeconds,
        delivery_inside_dhaka: settings.deliveryInsideDhaka,
        delivery_outside_dhaka: settings.deliveryOutsideDhaka,
        delivery_charge_paid_by_customer: settings.deliveryChargePaidByCustomer,
        show_sample_reviews: settings.showSampleReviews,
        auto_dispatch_supplier: settings.autoDispatchSupplier,
      })
      .eq('id', 1);
    if (error) throw new Error(error.message);
    return settings;
  }

  const res = await fetch('/api/admin/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(settings),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to save settings.');
  return data.settings as SiteSettings;
}

export async function adminUpdateProduct(
  token: string,
  id: string,
  patch: Partial<AdminProduct>
) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('products')
      .update({
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.description !== undefined ? { description: patch.description } : {}),
        ...(patch.sellingPrice !== undefined ? { selling_price: patch.sellingPrice } : {}),
        ...(patch.compareAtPrice !== undefined ? { compare_at_price: patch.compareAtPrice } : {}),
        ...(patch.isPublished !== undefined ? { is_published: patch.isPublished } : {}),
        ...(patch.isFeatured !== undefined ? { is_featured: patch.isFeatured } : {}),
        ...(patch.displayOrder !== undefined ? { display_order: patch.displayOrder } : {}),
        ...(patch.inStock !== undefined ? { in_stock: patch.inStock } : {}),
      })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  const res = await fetch(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(patch),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update product.');
}

export async function adminSyncSupplier(token: string) {
  if (isSupabaseConfigured) {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/sync-products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        apikey: SUPABASE_ANON_KEY,
      },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Supplier sync failed.');
    return data;
  }

  const res = await fetch('/api/admin/sync-supplier', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Supplier sync failed.');
  return data;
}

export async function adminCreateBanner(token: string, banner: Omit<Banner, 'id'>) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('banners').insert({
      title: banner.title,
      subtitle: banner.subtitle,
      cta_label: banner.ctaLabel,
      image_url: banner.imageUrl,
      target_url: banner.targetUrl,
      sort_order: banner.sortOrder,
      is_active: banner.isActive,
      show_overlay_text: banner.showOverlayText,
    });
    if (error) throw new Error(error.message);
    return;
  }

  const res = await fetch('/api/admin/banners', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(banner),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to create banner.');
}

export async function adminUpdateBanner(token: string, id: string, patch: Partial<Banner>) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('banners')
      .update({
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.subtitle !== undefined ? { subtitle: patch.subtitle } : {}),
        ...(patch.ctaLabel !== undefined ? { cta_label: patch.ctaLabel } : {}),
        ...(patch.imageUrl !== undefined ? { image_url: patch.imageUrl } : {}),
        ...(patch.targetUrl !== undefined ? { target_url: patch.targetUrl } : {}),
        ...(patch.sortOrder !== undefined ? { sort_order: patch.sortOrder } : {}),
        ...(patch.isActive !== undefined ? { is_active: patch.isActive } : {}),
        ...(patch.showOverlayText !== undefined ? { show_overlay_text: patch.showOverlayText } : {}),
      })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  const res = await fetch(`/api/admin/banners/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(patch),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update banner.');
}

export async function adminDeleteBanner(token: string, id: string) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('banners').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }

  const res = await fetch(`/api/admin/banners/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to delete banner.');
}

export async function adminUpdateOrderStatus(token: string, orderId: string, status: OrderStatus) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
    if (error) throw new Error(error.message);
    return;
  }

  const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update order status.');
}

export async function adminSavePushSubscription(
  token: string,
  subscription: PushSubscriptionJSON,
  enabled: boolean
) {
  if (isSupabaseConfigured && supabase) {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) throw new Error('Not signed in.');
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        user_id: userData.user.id,
        endpoint: subscription.endpoint!,
        p256dh: subscription.keys?.p256dh || '',
        auth: subscription.keys?.auth || '',
        user_agent: navigator.userAgent.slice(0, 200),
        enabled,
      },
      { onConflict: 'endpoint' }
    );
    if (error) throw new Error(error.message);
    return;
  }

  const res = await fetch('/api/admin/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ subscription, enabled }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to save push subscription.');
}

export async function adminTogglePushPreference(
  token: string,
  enabled: boolean,
  endpoint?: string
) {
  if (isSupabaseConfigured && supabase) {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    let query = supabase.from('push_subscriptions').update({ enabled }).eq('user_id', userData.user.id);
    if (endpoint) query = query.eq('endpoint', endpoint);
    await query;
    return;
  }

  await fetch('/api/admin/push/preference', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ enabled, endpoint }),
  });
}

export async function adminSendTestPush(token: string) {
  if (isSupabaseConfigured) {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/send-push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        apikey: SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({
        title: 'Niventa Mart Push Active',
        body: 'Order notifications are configured and working on this device.',
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to send test notification.');
    return data;
  }

  const res = await fetch('/api/admin/push/test', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to send test notification.');
  return data;
}
