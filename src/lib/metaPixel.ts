declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      push?: (...args: unknown[]) => void;
      loaded?: boolean;
      version?: string;
    };
    _fbq?: unknown;
  }
}

export const META_PIXEL_ID = '1153915417122926';

// Meta Pixel's client-side validator (fbevents.js) does not include BDT in its
// fixed currency allowlist and flags currency:'BDT' as INVALID_PARAM on Purchase.
// Convert BDT values to USD cleanly while preserving the exact BDT figure in value_bdt.
const BDT_TO_USD_RATE = 120;

function ensureFbq(): NonNullable<Window['fbq']> | null {
  if (typeof window === 'undefined') return null;

  if (typeof window.fbq === 'function') {
    return window.fbq;
  }

  try {
    const f = window;
    const b = document;
    const n: NonNullable<Window['fbq']> = function (...args: unknown[]) {
      if (n.callMethod) {
        n.callMethod(...args);
      } else {
        n.queue?.push(args);
      }
    };
    if (!f._fbq) f._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = '2.0';
    n.queue = [];
    f.fbq = n;

    const existingScript = b.querySelector(
      'script[src*="connect.facebook.net/en_US/fbevents.js"]'
    );
    if (!existingScript) {
      const t = b.createElement('script');
      t.async = true;
      t.src = 'https://connect.facebook.net/en_US/fbevents.js';
      const s = b.getElementsByTagName('script')[0];
      if (s && s.parentNode) {
        s.parentNode.insertBefore(t, s);
      } else {
        b.head.appendChild(t);
      }
    }

    n('init', META_PIXEL_ID);
    return n;
  } catch {
    return null;
  }
}

function toSafeBdt(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100) / 100;
}

function toUsdValue(bdtAmount: unknown): number {
  const bdt = toSafeBdt(bdtAmount);
  if (bdt <= 0) return 0;
  return Math.max(0.01, Math.round((bdt / BDT_TO_USD_RATE) * 100) / 100);
}

function callFbq(
  eventName: string,
  params?: Record<string, unknown>,
  options?: { eventID?: string }
) {
  const fbq = ensureFbq();
  if (!fbq) return;

  try {
    if (options && options.eventID) {
      fbq('track', eventName, params || {}, options);
    } else if (params) {
      fbq('track', eventName, params);
    } else {
      fbq('track', eventName);
    }
  } catch {
    // Ignore pixel errors if blocked by browser extensions
  }
}

export function trackMetaPageView() {
  callFbq('PageView');
}

export function trackMetaViewContent(product: {
  id: string;
  name: string;
  category: string;
  sellingPrice: number;
}) {
  const bdt = toSafeBdt(product.sellingPrice);
  const usd = toUsdValue(bdt);
  callFbq('ViewContent', {
    content_ids: [String(product.id)],
    contents: [
      {
        id: String(product.id),
        quantity: 1,
        item_price: usd,
      },
    ],
    content_name: product.name,
    content_category: product.category,
    content_type: 'product',
    value: usd,
    currency: 'USD',
    value_bdt: bdt,
  });
}

export function trackMetaAddToCart(item: {
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
}) {
  const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
  const unitUsd = toUsdValue(item.unitPrice);
  const totalBdt = toSafeBdt(Number(item.unitPrice) * qty);
  callFbq('AddToCart', {
    content_ids: [String(item.productId)],
    contents: [
      {
        id: String(item.productId),
        quantity: qty,
        item_price: unitUsd,
      },
    ],
    content_name: item.name,
    content_type: 'product',
    num_items: qty,
    value: toUsdValue(totalBdt),
    currency: 'USD',
    value_bdt: totalBdt,
  });
}

export function trackMetaInitiateCheckout(
  items: Array<{ productId: string; quantity: number; unitPrice?: number }>,
  totalValueBdt: number
) {
  if (!items || items.length === 0) return;
  const contentIds = Array.from(new Set(items.map((i) => String(i.productId))));
  const contents = items.map((i) => ({
    id: String(i.productId),
    quantity: Math.max(1, Math.round(Number(i.quantity) || 1)),
    ...(i.unitPrice !== undefined ? { item_price: toUsdValue(i.unitPrice) } : {}),
  }));
  const numItems = items.reduce(
    (sum, i) => sum + Math.max(1, Math.round(Number(i.quantity) || 1)),
    0
  );
  const bdt = toSafeBdt(totalValueBdt);

  callFbq('InitiateCheckout', {
    content_ids: contentIds,
    contents,
    num_items: numItems,
    content_type: 'product',
    value: toUsdValue(bdt),
    currency: 'USD',
    value_bdt: bdt,
  });
}

export function trackMetaPurchase(
  order: {
    orderNumber: string;
    totalAmount: number;
    items: Array<{ productName?: string; quantity: number; unitPrice?: number }>;
  },
  cartItems: Array<{ productId: string; quantity: number; unitPrice: number }> = []
) {
  const hasCartItems = cartItems.length > 0;
  const contentIds = hasCartItems
    ? Array.from(new Set(cartItems.map((i) => String(i.productId))))
    : order.items
        .map((i) => String(i.productName || '').trim())
        .filter(Boolean);

  const contents = hasCartItems
    ? cartItems.map((i) => ({
        id: String(i.productId),
        quantity: Math.max(1, Math.round(Number(i.quantity) || 1)),
        item_price: toUsdValue(i.unitPrice),
      }))
    : order.items.map((i) => ({
        id: String(i.productName || 'item'),
        quantity: Math.max(1, Math.round(Number(i.quantity) || 1)),
        ...(i.unitPrice !== undefined ? { item_price: toUsdValue(i.unitPrice) } : {}),
      }));

  const numItems = hasCartItems
    ? cartItems.reduce((sum, i) => sum + Math.max(1, Math.round(Number(i.quantity) || 1)), 0)
    : order.items.reduce(
        (sum, i) => sum + Math.max(1, Math.round(Number(i.quantity) || 1)),
        0
      );

  const bdt = toSafeBdt(order.totalAmount);

  callFbq(
    'Purchase',
    {
      order_id: order.orderNumber,
      content_ids: contentIds,
      contents,
      content_type: 'product',
      num_items: numItems,
      value: toUsdValue(bdt),
      currency: 'USD',
      value_bdt: bdt,
    },
    { eventID: order.orderNumber }
  );
}

export function trackMetaSearch(searchQuery: string) {
  const clean = searchQuery.trim();
  if (!clean) return;
  callFbq('Search', {
    search_string: clean,
  });
}
