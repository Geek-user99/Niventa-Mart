declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

export const META_PIXEL_ID = '1153915417122926';

function callFbq(eventName: string, params?: Record<string, unknown>) {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  try {
    if (params) {
      window.fbq('track', eventName, params);
    } else {
      window.fbq('track', eventName);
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
  callFbq('ViewContent', {
    content_ids: [product.id],
    content_name: product.name,
    content_category: product.category,
    content_type: 'product',
    value: product.sellingPrice,
    currency: 'BDT',
  });
}

export function trackMetaAddToCart(item: {
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
}) {
  callFbq('AddToCart', {
    content_ids: [item.productId],
    content_name: item.name,
    content_type: 'product',
    value: item.unitPrice * item.quantity,
    currency: 'BDT',
  });
}

export function trackMetaInitiateCheckout(
  items: Array<{ productId: string; quantity: number }>,
  totalValue: number
) {
  callFbq('InitiateCheckout', {
    content_ids: items.map((i) => i.productId),
    num_items: items.reduce((sum, i) => sum + i.quantity, 0),
    content_type: 'product',
    value: totalValue,
    currency: 'BDT',
  });
}

export function trackMetaPurchase(order: {
  orderNumber: string;
  totalAmount: number;
  items: Array<{ quantity: number }>;
}) {
  callFbq('Purchase', {
    order_id: order.orderNumber,
    value: order.totalAmount,
    currency: 'BDT',
    num_items: order.items.reduce((sum, i) => sum + i.quantity, 0),
    content_type: 'product',
  });
}
