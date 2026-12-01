// Supabase Edge Function: create-order
// Validates input, computes authoritative prices, delivery ON/OFF, coupons, and order bump offers from DB,
// enforces rate limits, dispatches to Business Koro API when configured, and triggers admin Web Push alerts.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const bkApiKey = Deno.env.get('BUSINESS_KORO_API_KEY');
    const bkDomain = Deno.env.get('BUSINESS_KORO_DOMAIN');

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const body = await req.json();

    const customerName = sanitizeText(body.customerName, 100);
    const normalizedPhone = normalizeBdPhone(String(body.customerPhone ?? ''));
    const customerDivision = sanitizeText(body.customerDivision, 60);
    const customerDistrict = sanitizeText(body.customerDistrict, 60);
    const customerArea = sanitizeText(body.customerArea, 80);
    const customerAddress = sanitizeText(body.customerAddress, 300);
    const customerNote = sanitizeText(body.customerNote, 240);
    const requestedCouponCode = sanitizeText(body.couponCode, 40).toUpperCase();
    const items = Array.isArray(body.items) ? body.items : [];

    if (!customerName || customerName.length < 2) {
      return jsonResponse({ error: 'Please enter a valid customer name.' }, 400);
    }
    if (!normalizedPhone) {
      return jsonResponse({ error: 'Please enter a valid Bangladeshi mobile number (e.g. 017XXXXXXXX).' }, 400);
    }
    if (!customerDivision || !customerDistrict || !customerArea || customerAddress.length < 5) {
      return jsonResponse({ error: 'Please provide complete delivery division, district, area, and full address.' }, 400);
    }
    if (items.length === 0 || items.length > 20) {
      return jsonResponse({ error: 'Cart must contain between 1 and 20 items.' }, 400);
    }

    // Simple DB-backed rate limit: max 6 orders per 15 minutes per phone/IP
    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const rateKey = `order:${normalizedPhone}:${clientIp}`;
    const now = new Date();
    const { data: rl } = await adminClient.from('rate_limits').select('*').eq('key', rateKey).maybeSingle();
    if (rl && now.getTime() - new Date(rl.window_start).getTime() < 15 * 60 * 1000) {
      if (rl.count >= 6) {
        return jsonResponse({ error: 'Too many order attempts. Please wait a few minutes.' }, 429);
      }
      await adminClient.from('rate_limits').update({ count: rl.count + 1 }).eq('key', rateKey);
    } else {
      await adminClient.from('rate_limits').upsert({ key: rateKey, count: 1, window_start: now.toISOString() });
    }

    // Load authoritative site settings
    const { data: settings } = await adminClient.from('site_settings').select('*').eq('id', 1).single();
    const isInsideDhaka = customerDistrict.toLowerCase() === 'dhaka';
    const deliveryZone = isInsideDhaka ? 'inside_dhaka' : 'outside_dhaka';
    const deliveryChargeEnabled = settings?.delivery_charge_enabled !== false;
    const baseDeliveryCharge = deliveryChargeEnabled
      ? isInsideDhaka
        ? Number(settings?.delivery_inside_dhaka ?? 70)
        : Number(settings?.delivery_outside_dhaka ?? 130)
      : 0;

    // Verify products and compute authoritative subtotal from DB (NEVER trust client prices)
    let subtotal = 0;
    let totalQty = 0;
    const verifiedItems: Array<{
      product_id: string;
      supplier_product_id: string | null;
      product_name: string;
      selected_color: string | null;
      selected_size: string | null;
      quantity: number;
      unit_price: number;
      line_total: number;
    }> = [];

    for (const item of items) {
      const qty = Math.floor(Number(item.quantity));
      if (!item.productId || !Number.isFinite(qty) || qty < 1 || qty > 10) {
        return jsonResponse({ error: 'Invalid item quantity (must be 1–10).' }, 400);
      }
      const { data: product } = await adminClient
        .from('products')
        .select('id, supplier_product_id, name, selling_price, in_stock, is_published, variants')
        .eq('id', String(item.productId))
        .single();

      if (!product || !product.is_published || !product.in_stock) {
        return jsonResponse({ error: 'One or more selected products are unavailable.' }, 400);
      }

      const unitPrice = Number(product.selling_price);
      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;
      totalQty += qty;

      verifiedItems.push({
        product_id: product.id,
        supplier_product_id: product.supplier_product_id,
        product_name: product.name,
        selected_color: item.selectedColor ? sanitizeText(item.selectedColor, 40) : null,
        selected_size: item.selectedSize ? sanitizeText(item.selectedSize, 20) : null,
        quantity: qty,
        unit_price: unitPrice,
        line_total: lineTotal,
      });
    }

    // Evaluate Order Bump Offer (server-authoritative)
    let orderBumpApplied = false;
    let orderBumpDiscount = 0;
    let bumpFreeDelivery = false;

    const bumpProductIds = Array.isArray(settings?.order_bump_product_ids)
      ? (settings.order_bump_product_ids as unknown[]).map((id) => String(id))
      : [];
    const hasBumpItem = verifiedItems.some((vi) => bumpProductIds.includes(vi.product_id));

    if (settings?.order_bump_enabled && hasBumpItem && totalQty >= 2) {
      orderBumpApplied = true;
      const offerType = String(settings.order_bump_offer_type || 'fixed_discount');
      const offerVal = Math.max(0, Number(settings.order_bump_discount_value || 0));
      if (offerType === 'fixed_discount') {
        orderBumpDiscount = Math.min(subtotal, offerVal);
      } else if (offerType === 'percent_discount') {
        orderBumpDiscount = Math.min(subtotal, Math.round(subtotal * (offerVal / 100)));
      } else if (offerType === 'free_delivery') {
        bumpFreeDelivery = true;
      }
    }

    // Evaluate Coupon Code (server-authoritative)
    let appliedCouponCode: string | null = null;
    let couponDiscount = 0;
    let couponFreeDelivery = false;

    if (requestedCouponCode) {
      const { data: coupon } = await adminClient
        .from('coupons')
        .select('*')
        .eq('code', requestedCouponCode)
        .eq('is_active', true)
        .maybeSingle();

      if (!coupon) {
        return jsonResponse({ error: `Coupon code "${requestedCouponCode}" is invalid or inactive.` }, 400);
      }
      if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
        return jsonResponse({ error: `Coupon code "${requestedCouponCode}" has expired.` }, 400);
      }
      const minOrder = Number(coupon.min_order_amount || 0);
      if (subtotal < minOrder) {
        return jsonResponse(
          { error: `Coupon "${requestedCouponCode}" requires a minimum subtotal of ৳${minOrder}.` },
          400
        );
      }

      appliedCouponCode = String(coupon.code);
      const remainingAfterBump = Math.max(0, subtotal - orderBumpDiscount);
      const cVal = Math.max(0, Number(coupon.discount_value || 0));

      if (coupon.discount_type === 'fixed') {
        couponDiscount = Math.min(remainingAfterBump, cVal);
      } else if (coupon.discount_type === 'percent') {
        couponDiscount = Math.min(remainingAfterBump, Math.round(remainingAfterBump * (cVal / 100)));
      } else if (coupon.discount_type === 'free_delivery') {
        couponFreeDelivery = true;
      }
    }

    const discountTotal = orderBumpDiscount + couponDiscount;
    const deliveryCharge = bumpFreeDelivery || couponFreeDelivery ? 0 : baseDeliveryCharge;
    const totalAmount = Math.max(0, subtotal - discountTotal) + deliveryCharge;
    const orderNumber = `NM-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const { data: order, error: orderErr } = await adminClient
      .from('orders')
      .insert({
        order_number: orderNumber,
        customer_name: customerName,
        customer_phone: normalizedPhone,
        customer_division: customerDivision,
        customer_district: customerDistrict,
        customer_area: customerArea,
        customer_address: customerAddress,
        customer_note: customerNote,
        delivery_zone: deliveryZone,
        subtotal,
        delivery_charge: deliveryCharge,
        coupon_code: appliedCouponCode,
        coupon_discount: couponDiscount,
        order_bump_applied: orderBumpApplied,
        order_bump_discount: orderBumpDiscount,
        discount_total: discountTotal,
        total_amount: totalAmount,
        status: 'pending',
        supplier_sync_status: 'pending_dispatch',
      })
      .select('*')
      .single();

    if (orderErr || !order) {
      return jsonResponse({ error: orderErr?.message || 'Failed to record order.' }, 500);
    }

    await adminClient.from('order_items').insert(
      verifiedItems.map((vi) => ({
        ...vi,
        order_id: order.id,
      }))
    );

    // Dispatch to Business Koro if auto-dispatch is enabled and API key is configured
    const supplierOrderIds: string[] = [];
    let supplierSyncStatus = 'manual_pending';
    let lastSupplierResp: unknown = null;

    if (bkApiKey && settings?.auto_dispatch_supplier) {
      const bkHeaders: Record<string, string> = {
        'x-api-key': bkApiKey,
        'Content-Type': 'application/json',
      };
      if (bkDomain) bkHeaders['x-domain'] = bkDomain;

      const dispatchableItems = verifiedItems.filter((vi) => Boolean(vi.supplier_product_id));
      if (dispatchableItems.length > 0) {
        let anyError = false;
        for (let idx = 0; idx < dispatchableItems.length; idx++) {
          const vi = dispatchableItems[idx];
          for (let unitIdx = 0; unitIdx < vi.quantity; unitIdx++) {
            const payload: Record<string, unknown> = {
              productId: vi.supplier_product_id,
              customerName,
              customerPhone: normalizedPhone,
              customerAddress,
              customerDivision,
              customerDistrict,
              customerArea,
              sellingPrice: vi.unit_price,
              deliveryChargePaidByCustomer:
                deliveryCharge > 0 && Boolean(settings?.delivery_charge_paid_by_customer ?? true),
              customerNote:
                [
                  customerNote,
                  appliedCouponCode ? `Coupon: ${appliedCouponCode}` : '',
                  orderBumpApplied ? 'Combo Bump Offer' : '',
                ]
                  .filter(Boolean)
                  .join(' · ') || `Order ${orderNumber}`,
            };
            if (vi.selected_color) payload.color = vi.selected_color;
            if (vi.selected_size) payload.size = vi.selected_size;
            if (idx > 0 || unitIdx > 0) payload.allowDuplicate = true;

            const bkRes = await fetch('https://api.businesskoro.com/api/v1/storefront/orders', {
              method: 'POST',
              headers: bkHeaders,
              body: JSON.stringify(payload),
            });
            const bkJson = await bkRes.json().catch(() => ({}));
            lastSupplierResp = bkJson;
            if (bkRes.ok && (bkJson?.data?.id || bkJson?.id || bkJson?.orderId)) {
              supplierOrderIds.push(String(bkJson?.data?.id || bkJson?.id || bkJson?.orderId));
            } else {
              anyError = true;
            }
          }
        }
        supplierSyncStatus = anyError ? 'partial_or_failed' : 'dispatched';
      }
    }

    await adminClient
      .from('orders')
      .update({
        supplier_sync_status: supplierSyncStatus,
        supplier_order_ids: supplierOrderIds,
        supplier_last_response: lastSupplierResp,
      })
      .eq('id', order.id);

    await fetch(`${supabaseUrl}/functions/v1/send-push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({
        orderId: order.id,
        orderNumber,
        customerName,
        totalAmount,
      }),
    }).catch(() => null);

    return jsonResponse({
      success: true,
      order: {
        orderNumber: order.order_number,
        status: order.status,
        subtotal: order.subtotal,
        deliveryCharge: order.delivery_charge,
        couponCode: order.coupon_code,
        couponDiscount: order.coupon_discount,
        orderBumpApplied: order.order_bump_applied,
        orderBumpDiscount: order.order_bump_discount,
        discountTotal: order.discount_total,
        totalAmount: order.total_amount,
        deliveryZone: order.delivery_zone,
        createdAt: order.created_at,
        items: verifiedItems.map((i) => ({
          productName: i.product_name,
          selectedColor: i.selected_color,
          selectedSize: i.selected_size,
          quantity: i.quantity,
          unitPrice: i.unit_price,
          lineTotal: i.line_total,
        })),
      },
    });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Checkout failed' }, 500);
  }
});
