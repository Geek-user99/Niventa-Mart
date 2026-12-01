import express from 'express';
import http from 'http';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import dotenv from 'dotenv';
import type * as WebPushType from 'web-push';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as typeof WebPushType;

dotenv.config();

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Generate ephemeral VAPID keys in memory only if not supplied in server env
const generatedVapid =
  !process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY
    ? webpush.generateVAPIDKeys()
    : null;

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || generatedVapid!.publicKey;
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || generatedVapid!.privateKey;
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:admin@niventamart.xyz';

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

interface VariantRow {
  color: string | null;
  size: string | null;
  inStock: boolean;
}

interface StoredProduct {
  id: string;
  supplierProductId: string | null;
  slug: string;
  name: string;
  category: string;
  description: string;
  images: string[];
  sellingPrice: number;
  compareAtPrice?: number | null;
  inStock: boolean;
  variants: VariantRow[];
  isPublished: boolean;
  isFeatured: boolean;
  displayOrder: number;
  lastSyncedAt?: string | null;
  costPrice: number;
  packagingCost: number;
  suggestedPrice: number;
  minPriceCustomerPaysDelivery: number;
  minPriceResellerInsideDhaka: number;
  minPriceResellerOutsideDhaka: number;
}

interface StoredBanner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  imageUrl: string;
  targetUrl: string;
  sortOrder: number;
  isActive: boolean;
  showOverlayText: boolean;
}

interface StoredSettings {
  storeName: string;
  supportEmail: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementMarquee: boolean;
  announcementSpeedSeconds: number;
  deliveryInsideDhaka: number;
  deliveryOutsideDhaka: number;
  deliveryChargeEnabled: boolean;
  deliveryChargePaidByCustomer: boolean;
  socialLinks: {
    facebook: string;
    instagram: string;
    tiktok: string;
    youtube: string;
  };
  orderBumpEnabled: boolean;
  orderBumpTitle: string;
  orderBumpOfferType: 'fixed_discount' | 'percent_discount' | 'free_delivery';
  orderBumpDiscountValue: number;
  orderBumpProductIds: string[];
  showSampleReviews: boolean;
  autoDispatchSupplier: boolean;
}

interface StoredCoupon {
  id: string;
  code: string;
  discountType: 'fixed' | 'percent' | 'free_delivery';
  discountValue: number;
  minOrderAmount: number;
  isActive: boolean;
  expiresAt?: string | null;
  createdAt: string;
}

interface StoredReview {
  id: string;
  authorName: string;
  location: string;
  productTitle: string;
  rating: number;
  reviewText: string;
  isSample: boolean;
  isPublished: boolean;
}

interface StoredOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerDivision: string;
  customerDistrict: string;
  customerArea: string;
  customerAddress: string;
  customerNote: string;
  deliveryZone: 'inside_dhaka' | 'outside_dhaka';
  subtotal: number;
  deliveryCharge: number;
  couponCode?: string | null;
  couponDiscount?: number;
  orderBumpApplied?: boolean;
  orderBumpDiscount?: number;
  discountTotal?: number;
  totalAmount: number;
  status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  supplierSyncStatus: string;
  supplierOrderIds: string[];
  supplierLastResponse?: unknown;
  pushNotifiedAt?: string | null;
  createdAt: string;
  items: Array<{
    productId: string | null;
    supplierProductId?: string | null;
    productName: string;
    selectedColor: string | null;
    selectedSize: string | null;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
}

interface StoredPushSub {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string;
  enabled: boolean;
  createdAt: string;
}

interface StoreData {
  settings: StoredSettings;
  banners: StoredBanner[];
  products: StoredProduct[];
  reviews: StoredReview[];
  coupons?: StoredCoupon[];
  orders: StoredOrder[];
  pushSubscriptions: StoredPushSub[];
  notifiedOrderIds: string[];
}

function getInitialStoreData(): StoreData {
  return {
    settings: {
      storeName: 'Niventa Mart',
      supportEmail: 'support@niventamart.xyz',
      announcementEnabled: true,
      announcementText:
        'Cash on Delivery across Bangladesh · Inside Dhaka ৳70 · Outside Dhaka ৳130 · Heavyweight 350 GSM Collection Now Live',
      announcementMarquee: true,
      announcementSpeedSeconds: 26,
      deliveryInsideDhaka: 70,
      deliveryOutsideDhaka: 130,
      deliveryChargeEnabled: true,
      deliveryChargePaidByCustomer: true,
      socialLinks: {
        facebook: '',
        instagram: '',
        tiktok: '',
        youtube: '',
      },
      orderBumpEnabled: true,
      orderBumpTitle: 'Add an essential item below to unlock ৳100 Combo Discount!',
      orderBumpOfferType: 'fixed_discount',
      orderBumpDiscountValue: 100,
      orderBumpProductIds: ['prod-dropshoulder-tee', 'prod-solid-hoodie-350'],
      showSampleReviews: true,
      autoDispatchSupplier: false,
    },
    banners: [
      {
        id: 'banner-1',
        title: 'Signature Heavyweight Collection',
        subtitle:
          '350 GSM brushed cotton fleece hoodies and coordinated dropshoulder combos built for structured everyday drape.',
        ctaLabel: 'Explore Collection',
        imageUrl: '/src/assets/images/hero_main_collection_16x9_1796060107446.jpg',
        targetUrl: '/shop',
        sortOrder: 1,
        isActive: true,
        showOverlayText: false,
      },
      {
        id: 'banner-2',
        title: '350 GSM Solid Pullover Hoodies',
        subtitle:
          'Four essential architectural tones in heavyweight ring-spun cotton fleece with double-lined hoods.',
        ctaLabel: 'Shop Solid Hoodies',
        imageUrl: '/src/assets/images/hero_solid_hoodies_1796058989059.jpg',
        targetUrl: '/product/premium-350-gsm-solid-color-pullover-hoodie',
        sortOrder: 2,
        isActive: true,
        showOverlayText: true,
      },
      {
        id: 'banner-3',
        title: 'Paisley Hoodie & Dropshoulder Combo',
        subtitle:
          'Coordinated monochrome paisley artwork across a heavyweight pullover hoodie and 260 GSM tee.',
        ctaLabel: 'View Combo Set',
        imageUrl: '/src/assets/images/hero_paisley_combo_1796058991641.jpg',
        targetUrl: '/product/paisley-hoodie-dropshoulder-tshirt-combo',
        sortOrder: 3,
        isActive: true,
        showOverlayText: true,
      },
      {
        id: 'banner-4',
        title: 'Minimalist Everyday Capsule',
        subtitle:
          'Relaxed oversized cotton silhouettes engineered for breathable all-season layering.',
        ctaLabel: 'Browse Essentials',
        imageUrl: '/src/assets/images/hero_urban_capsule_1796058990383.jpg',
        targetUrl: '/categories',
        sortOrder: 4,
        isActive: true,
        showOverlayText: true,
      },
    ],
    products: [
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
        costPrice: 780,
        packagingCost: 25,
        suggestedPrice: 1390,
        minPriceCustomerPaysDelivery: 805,
        minPriceResellerInsideDhaka: 875,
        minPriceResellerOutsideDhaka: 935,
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
        costPrice: 1120,
        packagingCost: 25,
        suggestedPrice: 1890,
        minPriceCustomerPaysDelivery: 1145,
        minPriceResellerInsideDhaka: 1215,
        minPriceResellerOutsideDhaka: 1275,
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
        costPrice: 360,
        packagingCost: 25,
        suggestedPrice: 690,
        minPriceCustomerPaysDelivery: 385,
        minPriceResellerInsideDhaka: 455,
        minPriceResellerOutsideDhaka: 515,
      },
    ],
    reviews: [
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
    ],
    coupons: [],
    orders: [],
    pushSubscriptions: [],
    notifiedOrderIds: [],
  };
}

function loadStore(): StoreData {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORE_FILE)) {
    const initial = getInitialStoreData();
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8')) as StoreData;
    const defaults = getInitialStoreData();
    return {
      ...defaults,
      ...parsed,
      settings: {
        ...defaults.settings,
        ...(parsed.settings || {}),
        socialLinks: {
          ...defaults.settings.socialLinks,
          ...(parsed.settings?.socialLinks || {}),
        },
        orderBumpProductIds: Array.isArray(parsed.settings?.orderBumpProductIds)
          ? parsed.settings.orderBumpProductIds
          : defaults.settings.orderBumpProductIds,
      },
      coupons: Array.isArray(parsed.coupons) ? parsed.coupons : [],
    };
  } catch {
    const initial = getInitialStoreData();
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
}

function saveStore(data: StoreData) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2));
}

// Scrypt password hashing for local preview admin auth when process.env.ADMIN_PASSWORD is not set
function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, s, 64).toString('hex');
  return { salt: s, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function getAuthState(): { configuredViaEnv: boolean; claimed: boolean } {
  if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0) {
    return { configuredViaEnv: true, claimed: true };
  }
  return { configuredViaEnv: false, claimed: fs.existsSync(AUTH_FILE) };
}

function signSessionToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + 1000 * 60 * 60 * 12 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): { email: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      email: string;
      exp: number;
    };
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return { email: parsed.email };
  } catch {
    return null;
  }
}

function stripSupplierSecrets(p: StoredProduct) {
  return {
    id: p.id,
    supplierProductId: p.supplierProductId,
    slug: p.slug,
    name: p.name,
    category: p.category,
    description: p.description,
    images: p.images,
    sellingPrice: p.sellingPrice,
    compareAtPrice: p.compareAtPrice ?? null,
    inStock: p.inStock,
    variants: p.variants,
    isPublished: p.isPublished,
    isFeatured: p.isFeatured,
    displayOrder: p.displayOrder,
    lastSyncedAt: p.lastSyncedAt ?? null,
  };
}

function normalizeBdPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s-]/g, '');
  if (/^01[3-9]\d{8}$/.test(cleaned)) return cleaned;
  if (/^\+8801[3-9]\d{8}$/.test(cleaned)) return cleaned.slice(3);
  if (/^8801[3-9]\d{8}$/.test(cleaned)) return cleaned.slice(2);
  return null;
}

function sanitizeText(val: unknown, maxLen: number): string {
  return String(val ?? '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function slugify(input: string, fallbackId: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return base || `product-${fallbackId}`;
}

// In-memory rate limiter
const rateWindow = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateWindow.get(key);
  if (!entry || now > entry.resetAt) {
    rateWindow.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

async function dispatchOrderPushNotifications(store: StoreData, order: StoredOrder): Promise<number> {
  if (store.notifiedOrderIds.includes(order.id)) {
    return 0;
  }
  const activeSubs = store.pushSubscriptions.filter((s) => s.enabled);
  const payload = JSON.stringify({
    title: `New Order ${order.orderNumber} — Niventa Mart`,
    body: `${order.customerName} (${order.customerDistrict}) · ৳${order.totalAmount}`,
    url: '/admin?tab=orders',
    orderId: order.id,
  });

  let sent = 0;
  const expiredEndpoints = new Set<string>();
  for (const sub of activeSubs) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        payload
      );
      sent++;
    } catch (err: unknown) {
      const code = (err as { statusCode?: number })?.statusCode;
      if (code === 404 || code === 410) {
        expiredEndpoints.add(sub.endpoint);
      }
    }
  }
  if (expiredEndpoints.size > 0) {
    store.pushSubscriptions = store.pushSubscriptions.filter(
      (s) => !expiredEndpoints.has(s.endpoint)
    );
  }
  store.notifiedOrderIds.push(order.id);
  order.pushNotifiedAt = new Date().toISOString();
  saveStore(store);
  return sent;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    const session = verifySessionToken(token);
    if (!session) {
      res.status(401).json({ error: 'Unauthorized. Please sign in as admin.' });
      return;
    }
    next();
  }

  // -------------------------------------------------------
  // PUBLIC STOREFRONT ENDPOINTS (Never leak supplier cost!)
  // -------------------------------------------------------
  app.get('/api/storefront/bootstrap', (_req, res) => {
    const store = loadStore();
    const publishedProducts = store.products
      .filter((p) => p.isPublished)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map(stripSupplierSecrets);
    const activeBanners = store.banners
      .filter((b) => b.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const publishedReviews = store.settings.showSampleReviews
      ? store.reviews.filter((r) => r.isPublished)
      : store.reviews.filter((r) => r.isPublished && !r.isSample);

    res.json({
      settings: store.settings,
      banners: activeBanners,
      products: publishedProducts,
      reviews: publishedReviews,
      vapidPublicKey: VAPID_PUBLIC_KEY,
    });
  });

  app.post('/api/storefront/orders', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`order:${ip}`, 8, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many order requests. Please try again in a few minutes.' });
      return;
    }

    const store = loadStore();
    const body = req.body || {};

    const customerName = sanitizeText(body.customerName, 100);
    const normalizedPhone = normalizeBdPhone(String(body.customerPhone || ''));
    const customerDivision = sanitizeText(body.customerDivision, 60);
    const customerDistrict = sanitizeText(body.customerDistrict, 60);
    const customerArea = sanitizeText(body.customerArea, 80);
    const customerAddress = sanitizeText(body.customerAddress, 300);
    const customerNote = sanitizeText(body.customerNote, 240);
    const requestedCouponCode = sanitizeText(body.couponCode, 40).toUpperCase();
    const items = Array.isArray(body.items) ? body.items : [];

    if (!customerName || customerName.length < 2) {
      res.status(400).json({ error: 'Please enter a valid customer name.' });
      return;
    }
    if (!normalizedPhone) {
      res.status(400).json({ error: 'Enter a valid Bangladeshi phone number (e.g. 017XXXXXXXX).' });
      return;
    }
    if (!customerDivision || !customerDistrict || !customerArea || customerAddress.length < 5) {
      res.status(400).json({ error: 'Complete division, district, area, and full delivery address are required.' });
      return;
    }
    if (items.length === 0 || items.length > 20) {
      res.status(400).json({ error: 'Your cart must contain 1 to 20 line items.' });
      return;
    }

    const isInsideDhaka = customerDistrict.toLowerCase() === 'dhaka';
    const deliveryZone = isInsideDhaka ? 'inside_dhaka' : 'outside_dhaka';
    const baseDeliveryCharge =
      store.settings.deliveryChargeEnabled !== false
        ? isInsideDhaka
          ? Number(store.settings.deliveryInsideDhaka)
          : Number(store.settings.deliveryOutsideDhaka)
        : 0;

    // Authoritative server-side price calculation (never trusts frontend price/total)
    let subtotal = 0;
    let totalQty = 0;
    const verifiedItems: StoredOrder['items'] = [];

    for (const rawItem of items) {
      const qty = Math.floor(Number(rawItem.quantity));
      if (!rawItem.productId || !Number.isFinite(qty) || qty < 1 || qty > 10) {
        res.status(400).json({ error: 'Item quantity must be between 1 and 10.' });
        return;
      }
      const product = store.products.find((p) => p.id === String(rawItem.productId));
      if (!product || !product.isPublished || !product.inStock) {
        res.status(400).json({ error: 'One or more selected products are currently unavailable.' });
        return;
      }

      const unitPrice = Number(product.sellingPrice);
      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;
      totalQty += qty;

      verifiedItems.push({
        productId: product.id,
        supplierProductId: product.supplierProductId,
        productName: product.name,
        selectedColor: rawItem.selectedColor ? sanitizeText(rawItem.selectedColor, 40) : null,
        selectedSize: rawItem.selectedSize ? sanitizeText(rawItem.selectedSize, 20) : null,
        quantity: qty,
        unitPrice,
        lineTotal,
      });
    }

    // Order Bump evaluation
    let orderBumpApplied = false;
    let orderBumpDiscount = 0;
    let bumpFreeDelivery = false;
    const bumpIds = Array.isArray(store.settings.orderBumpProductIds)
      ? store.settings.orderBumpProductIds
      : [];
    const hasBumpItem = verifiedItems.some((vi) => vi.productId && bumpIds.includes(vi.productId));

    if (store.settings.orderBumpEnabled && hasBumpItem && totalQty >= 2) {
      orderBumpApplied = true;
      const val = Math.max(0, Number(store.settings.orderBumpDiscountValue || 0));
      if (store.settings.orderBumpOfferType === 'fixed_discount') {
        orderBumpDiscount = Math.min(subtotal, val);
      } else if (store.settings.orderBumpOfferType === 'percent_discount') {
        orderBumpDiscount = Math.min(subtotal, Math.round(subtotal * (val / 100)));
      } else if (store.settings.orderBumpOfferType === 'free_delivery') {
        bumpFreeDelivery = true;
      }
    }

    // Coupon evaluation
    let appliedCouponCode: string | null = null;
    let couponDiscount = 0;
    let couponFreeDelivery = false;
    if (requestedCouponCode) {
      const coupon = (store.coupons || []).find(
        (c) => c.code.toUpperCase() === requestedCouponCode && c.isActive
      );
      if (!coupon) {
        res.status(400).json({ error: `Coupon "${requestedCouponCode}" is invalid or inactive.` });
        return;
      }
      if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
        res.status(400).json({ error: `Coupon "${requestedCouponCode}" has expired.` });
        return;
      }
      if (subtotal < coupon.minOrderAmount) {
        res.status(400).json({
          error: `Coupon "${requestedCouponCode}" requires a minimum subtotal of ৳${coupon.minOrderAmount}.`,
        });
        return;
      }
      appliedCouponCode = coupon.code;
      const remaining = Math.max(0, subtotal - orderBumpDiscount);
      if (coupon.discountType === 'fixed') {
        couponDiscount = Math.min(remaining, coupon.discountValue);
      } else if (coupon.discountType === 'percent') {
        couponDiscount = Math.min(remaining, Math.round(remaining * (coupon.discountValue / 100)));
      } else if (coupon.discountType === 'free_delivery') {
        couponFreeDelivery = true;
      }
    }

    const discountTotal = orderBumpDiscount + couponDiscount;
    const deliveryCharge = bumpFreeDelivery || couponFreeDelivery ? 0 : baseDeliveryCharge;
    const totalAmount = Math.max(0, subtotal - discountTotal) + deliveryCharge;
    const orderNumber = `NM-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const newOrder: StoredOrder = {
      id: crypto.randomUUID(),
      orderNumber,
      customerName,
      customerPhone: normalizedPhone,
      customerDivision,
      customerDistrict,
      customerArea,
      customerAddress,
      customerNote,
      deliveryZone,
      subtotal,
      deliveryCharge,
      couponCode: appliedCouponCode,
      couponDiscount,
      orderBumpApplied,
      orderBumpDiscount,
      discountTotal,
      totalAmount,
      status: 'pending',
      supplierSyncStatus: 'manual_pending',
      supplierOrderIds: [],
      createdAt: new Date().toISOString(),
      items: verifiedItems,
    };

    // Real Business Koro dispatch when BUSINESS_KORO_API_KEY is present in server env
    const bkKey = process.env.BUSINESS_KORO_API_KEY;
    const bkDomain = process.env.BUSINESS_KORO_DOMAIN;
    if (bkKey && store.settings.autoDispatchSupplier) {
      const dispatchable = verifiedItems.filter((vi) => Boolean(vi.supplierProductId));
      if (dispatchable.length > 0) {
        const headers: Record<string, string> = {
          'x-api-key': bkKey,
          'Content-Type': 'application/json',
        };
        if (bkDomain) headers['x-domain'] = bkDomain;

        let anyError = false;
        for (let i = 0; i < dispatchable.length; i++) {
          const item = dispatchable[i];
          for (let unit = 0; unit < item.quantity; unit++) {
            const payload: Record<string, unknown> = {
              productId: item.supplierProductId,
              customerName,
              customerPhone: normalizedPhone,
              customerAddress,
              customerDivision,
              customerDistrict,
              customerArea,
              sellingPrice: item.unitPrice,
              deliveryChargePaidByCustomer: store.settings.deliveryChargePaidByCustomer,
              customerNote: customerNote || `Order ${orderNumber}`,
            };
            if (item.selectedColor) payload.color = item.selectedColor;
            if (item.selectedSize) payload.size = item.selectedSize;
            if (i > 0 || unit > 0) payload.allowDuplicate = true;

            try {
              const bkRes = await fetch('https://api.businesskoro.com/api/v1/storefront/orders', {
                method: 'POST',
                headers,
                body: JSON.stringify(payload),
              });
              const bkJson = await bkRes.json().catch(() => ({}));
              newOrder.supplierLastResponse = bkJson;
              const supId = bkJson?.data?.id || bkJson?.id || bkJson?.orderId;
              if (bkRes.ok && supId) {
                newOrder.supplierOrderIds.push(String(supId));
              } else {
                anyError = true;
              }
            } catch (err) {
              anyError = true;
              newOrder.supplierLastResponse = {
                error: err instanceof Error ? err.message : 'Network error contacting Business Koro',
              };
            }
          }
        }
        newOrder.supplierSyncStatus = anyError ? 'partial_or_failed' : 'dispatched';
      }
    }

    store.orders.unshift(newOrder);
    saveStore(store);

    await dispatchOrderPushNotifications(store, newOrder);

    res.status(201).json({
      success: true,
      order: {
        orderNumber: newOrder.orderNumber,
        status: newOrder.status,
        subtotal: newOrder.subtotal,
        deliveryCharge: newOrder.deliveryCharge,
        couponCode: newOrder.couponCode,
        couponDiscount: newOrder.couponDiscount,
        orderBumpApplied: newOrder.orderBumpApplied,
        orderBumpDiscount: newOrder.orderBumpDiscount,
        discountTotal: newOrder.discountTotal,
        totalAmount: newOrder.totalAmount,
        deliveryZone: newOrder.deliveryZone,
        createdAt: newOrder.createdAt,
        items: newOrder.items.map((i) => ({
          productName: i.productName,
          selectedColor: i.selectedColor,
          selectedSize: i.selectedSize,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          lineTotal: i.lineTotal,
        })),
      },
    });
  });

  app.get('/api/storefront/validate-coupon', (req, res) => {
    const code = sanitizeText(req.query.code, 40).toUpperCase();
    const subtotal = Number(req.query.subtotal || 0);
    if (!code) {
      res.status(400).json({ error: 'Please enter a coupon code.' });
      return;
    }
    const store = loadStore();
    const coupon = (store.coupons || []).find((c) => c.code.toUpperCase() === code && c.isActive);
    if (!coupon) {
      res.status(404).json({ error: `Coupon "${code}" is invalid or inactive.` });
      return;
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
      res.status(400).json({ error: `Coupon "${code}" has expired.` });
      return;
    }
    if (subtotal < coupon.minOrderAmount) {
      res.status(400).json({
        error: `Minimum order of ৳${coupon.minOrderAmount.toLocaleString()} required for "${code}".`,
      });
      return;
    }
    res.json({ coupon });
  });

  app.get('/api/storefront/track', (req, res) => {
    const orderNumber = sanitizeText(req.query.orderNumber, 40);
    const phone = normalizeBdPhone(String(req.query.phone || ''));
    if (!orderNumber || !phone) {
      res.status(400).json({ error: 'Order number and valid phone number are required.' });
      return;
    }
    const store = loadStore();
    const order = store.orders.find(
      (o) =>
        o.orderNumber.toLowerCase() === orderNumber.toLowerCase() &&
        o.customerPhone === phone
    );
    if (!order) {
      res.status(404).json({ error: 'No matching order found. Check order number and phone.' });
      return;
    }
    res.json({
      order: {
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        area: order.customerArea,
        district: order.customerDistrict,
        subtotal: order.subtotal,
        deliveryCharge: order.deliveryCharge,
        totalAmount: order.totalAmount,
        status: order.status,
        createdAt: order.createdAt,
        items: order.items,
      },
    });
  });

  // -------------------------------------------------------
  // ADMIN AUTHENTICATION ROUTES
  // -------------------------------------------------------
  app.get('/api/admin/auth-status', (_req, res) => {
    res.json(getAuthState());
  });

  app.post('/api/admin/bootstrap', (req, res) => {
    const state = getAuthState();
    if (state.configuredViaEnv || state.claimed) {
      res.status(403).json({ error: 'Admin password is already configured.' });
      return;
    }
    const email = sanitizeText(req.body?.email || 'admin@niventamart.xyz', 120);
    const password = String(req.body?.password || '');
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    const { salt, hash } = hashPassword(password);
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(AUTH_FILE, JSON.stringify({ email, salt, hash }, null, 2));
    const token = signSessionToken(email);
    res.json({ token, email });
  });

  app.post('/api/admin/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`login:${ip}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 15 minutes.' });
      return;
    }
    const password = String(req.body?.password || '');
    const email = sanitizeText(req.body?.email || 'admin@niventamart.xyz', 120);

    if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0) {
      const envPass = process.env.ADMIN_PASSWORD;
      const a = Buffer.from(password);
      const b = Buffer.from(envPass);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid admin credentials.' });
        return;
      }
      res.json({ token: signSessionToken(email), email });
      return;
    }

    if (!fs.existsSync(AUTH_FILE)) {
      res.status(400).json({ error: 'Admin account not claimed yet.' });
      return;
    }
    const saved = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8')) as {
      email: string;
      salt: string;
      hash: string;
    };
    if (!verifyPassword(password, saved.salt, saved.hash)) {
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }
    res.json({ token: signSessionToken(saved.email), email: saved.email });
  });

  // -------------------------------------------------------
  // ADMIN PROTECTED DATA & SUPPLIER SYNC ROUTES
  // -------------------------------------------------------
  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const store = loadStore();
    res.json({
      settings: store.settings,
      banners: [...store.banners].sort((a, b) => a.sortOrder - b.sortOrder),
      products: [...store.products].sort((a, b) => a.displayOrder - b.displayOrder),
      orders: store.orders,
      reviews: store.reviews,
      coupons: store.coupons || [],
      vapidPublicKey: VAPID_PUBLIC_KEY,
      supplierKeyConfigured: Boolean(process.env.BUSINESS_KORO_API_KEY),
      pushSubscriptionCount: store.pushSubscriptions.filter((s) => s.enabled).length,
    });
  });

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const store = loadStore();
    const b = req.body || {};
    const rawSocial = (b.socialLinks as Record<string, unknown> | undefined) || {};
    const rawOffer = String(b.orderBumpOfferType ?? store.settings.orderBumpOfferType);
    const offerType: StoredSettings['orderBumpOfferType'] =
      rawOffer === 'percent_discount' || rawOffer === 'free_delivery'
        ? rawOffer
        : 'fixed_discount';

    store.settings = {
      storeName: sanitizeText(b.storeName ?? store.settings.storeName, 80) || 'Niventa Mart',
      supportEmail: sanitizeText(b.supportEmail ?? store.settings.supportEmail, 120),
      announcementEnabled: Boolean(b.announcementEnabled ?? store.settings.announcementEnabled),
      announcementText: sanitizeText(b.announcementText ?? store.settings.announcementText, 240),
      announcementMarquee: Boolean(b.announcementMarquee ?? store.settings.announcementMarquee),
      announcementSpeedSeconds: Math.min(
        90,
        Math.max(8, Number(b.announcementSpeedSeconds ?? store.settings.announcementSpeedSeconds))
      ),
      deliveryInsideDhaka: Math.max(0, Number(b.deliveryInsideDhaka ?? store.settings.deliveryInsideDhaka)),
      deliveryOutsideDhaka: Math.max(0, Number(b.deliveryOutsideDhaka ?? store.settings.deliveryOutsideDhaka)),
      deliveryChargeEnabled: Boolean(b.deliveryChargeEnabled ?? store.settings.deliveryChargeEnabled),
      deliveryChargePaidByCustomer: Boolean(
        b.deliveryChargePaidByCustomer ?? store.settings.deliveryChargePaidByCustomer
      ),
      socialLinks: {
        facebook: sanitizeText(rawSocial.facebook ?? store.settings.socialLinks.facebook, 250),
        instagram: sanitizeText(rawSocial.instagram ?? store.settings.socialLinks.instagram, 250),
        tiktok: sanitizeText(rawSocial.tiktok ?? store.settings.socialLinks.tiktok, 250),
        youtube: sanitizeText(rawSocial.youtube ?? store.settings.socialLinks.youtube, 250),
      },
      orderBumpEnabled: Boolean(b.orderBumpEnabled ?? store.settings.orderBumpEnabled),
      orderBumpTitle:
        sanitizeText(b.orderBumpTitle ?? store.settings.orderBumpTitle, 180) ||
        'Add one of these items together to unlock a special offer!',
      orderBumpOfferType: offerType,
      orderBumpDiscountValue: Math.max(
        0,
        Number(b.orderBumpDiscountValue ?? store.settings.orderBumpDiscountValue)
      ),
      orderBumpProductIds: Array.isArray(b.orderBumpProductIds)
        ? b.orderBumpProductIds.map((id: unknown) => String(id)).slice(0, 3)
        : store.settings.orderBumpProductIds,
      showSampleReviews: Boolean(b.showSampleReviews ?? store.settings.showSampleReviews),
      autoDispatchSupplier: Boolean(b.autoDispatchSupplier ?? store.settings.autoDispatchSupplier),
    };
    saveStore(store);
    res.json({ settings: store.settings });
  });

  app.post('/api/admin/coupons', requireAdmin, (req, res) => {
    const store = loadStore();
    const b = req.body || {};
    const code = sanitizeText(b.code, 40).toUpperCase();
    if (!code) {
      res.status(400).json({ error: 'Coupon code is required.' });
      return;
    }
    const existing = (store.coupons || []).some((c) => c.code.toUpperCase() === code);
    if (existing) {
      res.status(409).json({ error: `Coupon "${code}" already exists.` });
      return;
    }
    const discountType =
      b.discountType === 'percent' || b.discountType === 'free_delivery' ? b.discountType : 'fixed';
    const coupon: StoredCoupon = {
      id: crypto.randomUUID(),
      code,
      discountType,
      discountValue: Math.max(0, Number(b.discountValue || 0)),
      minOrderAmount: Math.max(0, Number(b.minOrderAmount || 0)),
      isActive: b.isActive !== false,
      expiresAt: b.expiresAt ? String(b.expiresAt) : null,
      createdAt: new Date().toISOString(),
    };
    store.coupons = [coupon, ...(store.coupons || [])];
    saveStore(store);
    res.status(201).json({ coupon });
  });

  app.put('/api/admin/coupons/:id', requireAdmin, (req, res) => {
    const store = loadStore();
    const coupon = (store.coupons || []).find((c) => c.id === req.params.id);
    if (!coupon) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    coupon.isActive = Boolean(req.body?.isActive);
    saveStore(store);
    res.json({ coupon });
  });

  app.delete('/api/admin/coupons/:id', requireAdmin, (req, res) => {
    const store = loadStore();
    store.coupons = (store.coupons || []).filter((c) => c.id !== req.params.id);
    saveStore(store);
    res.json({ success: true });
  });

  app.post('/api/admin/banners', requireAdmin, (req, res) => {
    const store = loadStore();
    const b = req.body || {};
    const banner: StoredBanner = {
      id: crypto.randomUUID(),
      title: sanitizeText(b.title, 100) || 'New Collection',
      subtitle: sanitizeText(b.subtitle, 220),
      ctaLabel: sanitizeText(b.ctaLabel, 40) || 'Shop Now',
      imageUrl: sanitizeText(b.imageUrl, 500) || '/assets/aistudio/Niventa_Mart_Hoodie_Collection_e35e8146.png',
      targetUrl: sanitizeText(b.targetUrl, 200) || '/shop',
      sortOrder: store.banners.length + 1,
      isActive: b.isActive !== false,
      showOverlayText: b.showOverlayText !== false,
    };
    store.banners.push(banner);
    saveStore(store);
    res.json({ banners: store.banners.sort((a, c) => a.sortOrder - c.sortOrder) });
  });

  app.put('/api/admin/banners/:id', requireAdmin, (req, res) => {
    const store = loadStore();
    const idx = store.banners.findIndex((b) => b.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Banner not found.' });
      return;
    }
    const cur = store.banners[idx];
    const b = req.body || {};
    store.banners[idx] = {
      ...cur,
      title: b.title !== undefined ? sanitizeText(b.title, 100) : cur.title,
      subtitle: b.subtitle !== undefined ? sanitizeText(b.subtitle, 220) : cur.subtitle,
      ctaLabel: b.ctaLabel !== undefined ? sanitizeText(b.ctaLabel, 40) : cur.ctaLabel,
      imageUrl: b.imageUrl !== undefined ? sanitizeText(b.imageUrl, 500) : cur.imageUrl,
      targetUrl: b.targetUrl !== undefined ? sanitizeText(b.targetUrl, 200) : cur.targetUrl,
      sortOrder: b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
      isActive: b.isActive !== undefined ? Boolean(b.isActive) : cur.isActive,
      showOverlayText: b.showOverlayText !== undefined ? Boolean(b.showOverlayText) : cur.showOverlayText,
    };
    saveStore(store);
    res.json({ banners: store.banners.sort((a, c) => a.sortOrder - c.sortOrder) });
  });

  app.delete('/api/admin/banners/:id', requireAdmin, (req, res) => {
    const store = loadStore();
    store.banners = store.banners.filter((b) => b.id !== req.params.id);
    saveStore(store);
    res.json({ banners: store.banners.sort((a, c) => a.sortOrder - c.sortOrder) });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const store = loadStore();
    const idx = store.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const cur = store.products[idx];
    const b = req.body || {};
    store.products[idx] = {
      ...cur,
      name: b.name !== undefined ? sanitizeText(b.name, 140) : cur.name,
      category: b.category !== undefined ? sanitizeText(b.category, 60) : cur.category,
      description: b.description !== undefined ? sanitizeText(b.description, 1500) : cur.description,
      images: Array.isArray(b.images)
        ? b.images.map((u: unknown) => sanitizeText(u, 500)).filter(Boolean)
        : cur.images,
      sellingPrice: b.sellingPrice !== undefined ? Math.max(0, Number(b.sellingPrice)) : cur.sellingPrice,
      compareAtPrice:
        b.compareAtPrice !== undefined
          ? b.compareAtPrice === null
            ? null
            : Math.max(0, Number(b.compareAtPrice))
          : cur.compareAtPrice,
      isPublished: b.isPublished !== undefined ? Boolean(b.isPublished) : cur.isPublished,
      isFeatured: b.isFeatured !== undefined ? Boolean(b.isFeatured) : cur.isFeatured,
      displayOrder: b.displayOrder !== undefined ? Number(b.displayOrder) : cur.displayOrder,
      inStock: b.inStock !== undefined ? Boolean(b.inStock) : cur.inStock,
    };
    saveStore(store);
    res.json({ product: store.products[idx] });
  });

  app.post('/api/admin/sync-supplier', requireAdmin, async (_req, res) => {
    const bkKey = process.env.BUSINESS_KORO_API_KEY;
    if (!bkKey) {
      res.status(400).json({
        error:
          'BUSINESS_KORO_API_KEY is not configured in server secrets yet. Add it in AI Studio Secrets or Supabase Edge Function Secrets to sync live supplier catalog.',
      });
      return;
    }

    const headers: Record<string, string> = {
      'x-api-key': bkKey,
      'Content-Type': 'application/json',
    };
    if (process.env.BUSINESS_KORO_DOMAIN) {
      headers['x-domain'] = process.env.BUSINESS_KORO_DOMAIN;
    }

    try {
      const apiRes = await fetch('https://api.businesskoro.com/api/v1/storefront/products', {
        method: 'GET',
        headers,
      });
      if (apiRes.status === 429) {
        res.status(429).json({ error: 'Business Koro rate limit reached (20 requests/min).' });
        return;
      }
      if (!apiRes.ok) {
        const text = await apiRes.text();
        res.status(502).json({ error: `Business Koro API returned ${apiRes.status}: ${text}` });
        return;
      }

      const payload = await apiRes.json();
      const supplierProducts = Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.products)
        ? payload.products
        : Array.isArray(payload)
        ? payload
        : [];
      if (supplierProducts.length === 0) {
        res.status(422).json({
          error: 'Business Koro returned 0 products. Check your Business Koro catalog and API key.',
        });
        return;
      }

      const store = loadStore();

      if (payload?.deliveryCharges) {
        store.settings.deliveryInsideDhaka = Number(payload.deliveryCharges.insideDhaka ?? 70);
        store.settings.deliveryOutsideDhaka = Number(payload.deliveryCharges.outsideDhaka ?? 130);
      }

      let created = 0;
      let updated = 0;
      const nowIso = new Date().toISOString();

      for (const sp of supplierProducts) {
        const supplierId = String(sp.id || sp._id || '');
        if (!supplierId) continue;
        const existingIdx = store.products.findIndex((p) => p.supplierProductId === supplierId);
        const suggested = Number(sp.suggestedPrice || sp.sellingPrice || 0);
        const minCustPays = Number(sp.minimumSellingPrice?.customerPaysDelivery || 0);
        const safeSelling = Math.max(suggested, minCustPays, 0);

        if (existingIdx >= 0) {
          const cur = store.products[existingIdx];
          const incomingImages = Array.isArray(sp.images) ? (sp.images as string[]) : [];
          const currentCover = cur.images[0];
          const mergedImages =
            incomingImages.length > 0
              ? currentCover && incomingImages.includes(currentCover)
                ? [currentCover, ...incomingImages.filter((u) => u !== currentCover)]
                : incomingImages
              : cur.images;

          store.products[existingIdx] = {
            ...cur,
            images: mergedImages,
            inStock: sp.inStock !== undefined ? Boolean(sp.inStock) : true,
            variants: Array.isArray(sp.variants) ? sp.variants : cur.variants,
            costPrice: Number(sp.costPrice || 0),
            packagingCost: Number(sp.packagingCost || 0),
            suggestedPrice: suggested,
            minPriceCustomerPaysDelivery: minCustPays,
            minPriceResellerInsideDhaka: Number(sp.minimumSellingPrice?.resellerPaysDeliveryInsideDhaka || 0),
            minPriceResellerOutsideDhaka: Number(sp.minimumSellingPrice?.resellerPaysDeliveryOutsideDhaka || 0),
            lastSyncedAt: nowIso,
          };
          updated++;
        } else {
          const prodCategory =
            typeof sp.category === 'string' && sp.category.trim() ? sp.category.trim() : 'Catalog';
          const prodName = String(sp.name || 'Supplier Product');
          const isFashion =
            /\b(fashion|apparel|clothing|hoodie|hoodies|t-shirt|tshirt|t-shirts|tee|tees|shirt|shirts|polo|jacket|jackets|panjabi|punjabi|pant|pants|trouser|trousers|jogger|joggers|jeans|denim|jersey|sweater|sweatshirt|kurti|saree|kamiz|three[- ]piece|combo|combos|wear|garment|outfit|dropshoulder|drop\s*shoulder|oversized|fleece|gsm)\b/i.test(
              `${prodCategory} ${prodName}`
            );
          store.products.push({
            id: crypto.randomUUID(),
            supplierProductId: supplierId,
            slug: `${slugify(String(sp.name || 'item'), supplierId)}-${supplierId.slice(-6)}`,
            name: prodName,
            category: prodCategory,
            description: String(sp.description || ''),
            images: Array.isArray(sp.images) ? sp.images : [],
            sellingPrice: safeSelling,
            compareAtPrice: null,
            inStock: sp.inStock !== undefined ? Boolean(sp.inStock) : true,
            variants: Array.isArray(sp.variants) ? sp.variants : [],
            isPublished: true,
            isFeatured: false,
            displayOrder: isFashion ? 10 : 200,
            lastSyncedAt: nowIso,
            costPrice: Number(sp.costPrice || 0),
            packagingCost: Number(sp.packagingCost || 0),
            suggestedPrice: suggested,
            minPriceCustomerPaysDelivery: minCustPays,
            minPriceResellerInsideDhaka: Number(sp.minimumSellingPrice?.resellerPaysDeliveryInsideDhaka || 0),
            minPriceResellerOutsideDhaka: Number(sp.minimumSellingPrice?.resellerPaysDeliveryOutsideDhaka || 0),
          });
          created++;
        }
      }

      saveStore(store);
      res.json({
        success: true,
        syncedCount: supplierProducts.length,
        created,
        updated,
        products: store.products.sort((a, b) => a.displayOrder - b.displayOrder),
        settings: store.settings,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Supplier sync failed' });
    }
  });

  app.put('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
    const store = loadStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const allowed = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
    const status = String(req.body?.status || '');
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    order.status = status as StoredOrder['status'];
    saveStore(store);
    res.json({ order });
  });

  app.post('/api/admin/orders/:id/dispatch', requireAdmin, async (req, res) => {
    const bkKey = process.env.BUSINESS_KORO_API_KEY;
    if (!bkKey) {
      res.status(400).json({ error: 'BUSINESS_KORO_API_KEY is not configured in server secrets.' });
      return;
    }
    const store = loadStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.status === 'cancelled') {
      res.status(400).json({ error: 'Cancelled orders cannot be sent to Business Koro.' });
      return;
    }
    if (order.supplierSyncStatus === 'dispatched' && order.supplierOrderIds.length > 0) {
      res.status(400).json({ error: 'This order has already been dispatched to Business Koro.' });
      return;
    }

    const dispatchable = order.items.filter((vi) => Boolean(vi.supplierProductId));
    if (dispatchable.length === 0) {
      res.status(400).json({
        error: 'This order contains no Business Koro synced products. Fulfill custom items manually.',
      });
      return;
    }

    const headers: Record<string, string> = {
      'x-api-key': bkKey,
      'Content-Type': 'application/json',
    };
    if (process.env.BUSINESS_KORO_DOMAIN) headers['x-domain'] = process.env.BUSINESS_KORO_DOMAIN;

    let anyError = false;
    let firstError = '';
    for (let i = 0; i < dispatchable.length; i++) {
      const item = dispatchable[i];
      for (let unit = 0; unit < item.quantity; unit++) {
        const payload: Record<string, unknown> = {
          productId: item.supplierProductId,
          customerName: order.customerName,
          customerPhone: order.customerPhone,
          customerAddress: order.customerAddress,
          customerDivision: order.customerDivision,
          customerDistrict: order.customerDistrict,
          customerArea: order.customerArea,
          sellingPrice: item.unitPrice,
          deliveryChargePaidByCustomer:
            order.deliveryCharge > 0 && store.settings.deliveryChargePaidByCustomer,
          customerNote: order.customerNote || `Order ${order.orderNumber}`,
        };
        if (item.selectedColor) payload.color = item.selectedColor;
        if (item.selectedSize) payload.size = item.selectedSize;
        if (i > 0 || unit > 0 || order.supplierOrderIds.length > 0) payload.allowDuplicate = true;

        try {
          const bkRes = await fetch('https://api.businesskoro.com/api/v1/storefront/orders', {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
          });
          const bkJson = await bkRes.json().catch(() => ({}));
          order.supplierLastResponse = bkJson;
          const supId = bkJson?.data?.id || bkJson?.id || bkJson?.orderId;
          if (bkRes.ok && supId) {
            if (!order.supplierOrderIds.includes(String(supId))) {
              order.supplierOrderIds.push(String(supId));
            }
          } else {
            anyError = true;
            if (!firstError) {
              firstError = String(
                bkJson?.message || bkJson?.error || `Business Koro returned HTTP ${bkRes.status}`
              );
            }
          }
        } catch (err) {
          anyError = true;
          firstError = err instanceof Error ? err.message : 'Network error calling Business Koro';
        }
      }
    }

    order.supplierSyncStatus = anyError
      ? order.supplierOrderIds.length > 0
        ? 'partial_or_failed'
        : 'failed'
      : 'dispatched';
    if (!anyError && order.status === 'pending') {
      order.status = 'confirmed';
    }
    saveStore(store);

    if (anyError && order.supplierOrderIds.length === 0) {
      res.status(502).json({ error: firstError || 'Failed to dispatch order.' });
      return;
    }

    res.json({
      success: !anyError,
      supplierSyncStatus: order.supplierSyncStatus,
      supplierOrderIds: order.supplierOrderIds,
      status: order.status,
      error: firstError || undefined,
    });
  });

  app.get('/api/admin/orders/:id/supplier-status', requireAdmin, async (req, res) => {
    const bkKey = process.env.BUSINESS_KORO_API_KEY;
    if (!bkKey) {
      res.status(400).json({ error: 'BUSINESS_KORO_API_KEY is not configured.' });
      return;
    }
    const store = loadStore();
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order || order.supplierOrderIds.length === 0) {
      res.status(404).json({ error: 'No Business Koro order ID linked to this order.' });
      return;
    }
    const headers: Record<string, string> = {
      'x-api-key': bkKey,
      'Content-Type': 'application/json',
    };
    if (process.env.BUSINESS_KORO_DOMAIN) headers['x-domain'] = process.env.BUSINESS_KORO_DOMAIN;

    try {
      const results = [];
      for (const sid of order.supplierOrderIds) {
        const bkRes = await fetch(
          `https://api.businesskoro.com/api/v1/storefront/orders/${encodeURIComponent(sid)}`,
          { headers }
        );
        const data = await bkRes.json().catch(() => ({}));
        results.push({ supplierOrderId: sid, status: bkRes.status, data });
      }
      res.json({ results });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Lookup failed' });
    }
  });

  // Push Notification Admin Endpoints
  app.post('/api/admin/push/subscribe', requireAdmin, (req, res) => {
    const store = loadStore();
    const sub = req.body?.subscription;
    const enabled = req.body?.enabled !== false;
    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
      res.status(400).json({ error: 'Invalid push subscription object.' });
      return;
    }
    const idx = store.pushSubscriptions.findIndex((s) => s.endpoint === sub.endpoint);
    if (idx >= 0) {
      store.pushSubscriptions[idx] = {
        ...store.pushSubscriptions[idx],
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
        enabled,
      };
    } else {
      store.pushSubscriptions.push({
        id: crypto.randomUUID(),
        endpoint: String(sub.endpoint),
        p256dh: String(sub.keys.p256dh),
        auth: String(sub.keys.auth),
        userAgent: sanitizeText(req.headers['user-agent'] || '', 200),
        enabled,
        createdAt: new Date().toISOString(),
      });
    }
    saveStore(store);
    res.json({ success: true, count: store.pushSubscriptions.filter((s) => s.enabled).length });
  });

  app.post('/api/admin/push/preference', requireAdmin, (req, res) => {
    const store = loadStore();
    const endpoint = String(req.body?.endpoint || '');
    const enabled = Boolean(req.body?.enabled);
    if (endpoint) {
      const sub = store.pushSubscriptions.find((s) => s.endpoint === endpoint);
      if (sub) sub.enabled = enabled;
    } else {
      for (const sub of store.pushSubscriptions) {
        sub.enabled = enabled;
      }
    }
    saveStore(store);
    res.json({ success: true, count: store.pushSubscriptions.filter((s) => s.enabled).length });
  });

  app.post('/api/admin/push/test', requireAdmin, async (_req, res) => {
    const store = loadStore();
    const subs = store.pushSubscriptions.filter((s) => s.enabled);
    if (subs.length === 0) {
      res.status(400).json({ error: 'No active push subscription enabled for this device.' });
      return;
    }
    let sent = 0;
    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({
            title: 'Niventa Mart Push Active',
            body: 'Order notifications are configured and working on this device.',
            url: '/admin?tab=notifications',
          })
        );
        sent++;
      } catch {
        // ignore stale test target
      }
    }
    res.json({ success: true, sent });
  });

  const httpServer = http.createServer(app);

  // -------------------------------------------------------
  // VITE / STATIC SERVING
  // -------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      plugins: [
        {
          name: 'disable-hmr-websocket-in-preview',
          enforce: 'post',
          transform(code, id) {
            if (
              id.endsWith('client.mjs') &&
              code.includes('transport.connect(createHMRHandler(handleMessage))')
            ) {
              return {
                code: code
                  .replace(
                    'transport.connect(createHMRHandler(handleMessage));',
                    '/* HMR WebSocket disabled in preview */'
                  )
                  .replace(
                    'else throw new SendBeforeConnectError("send was called before connect");',
                    'else return;'
                  ),
                map: null,
              };
            }
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Niventa Mart server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
