// Supabase Edge Function: dispatch-order
// Required Secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, BUSINESS_KORO_API_KEY
// Optional Secret: BUSINESS_KORO_DOMAIN
// Allows an authenticated admin to confirm and dispatch a pending order to Business Koro in 1 click.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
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
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const bkApiKey = Deno.env.get('BUSINESS_KORO_API_KEY');
    const bkDomain = Deno.env.get('BUSINESS_KORO_DOMAIN');

    if (!bkApiKey) {
      return jsonResponse(
        { error: 'BUSINESS_KORO_API_KEY secret is not configured in Supabase Edge Function Secrets.' },
        500
      );
    }

    // 1. Verify caller is an authenticated admin
    const authHeader = req.headers.get('Authorization') || '';
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return jsonResponse({ error: 'Unauthorized: Please sign in as admin.' }, 401);
    }

    const { data: isAdmin, error: adminErr } = await userClient.rpc('is_admin');
    if (adminErr || !isAdmin) {
      return jsonResponse({ error: 'Forbidden: Admin access required.' }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const orderId = String(body?.orderId || '').trim();
    if (!orderId) {
      return jsonResponse({ error: 'orderId is required.' }, 400);
    }

    // 2. Select working DB client (prefer service_role if table grants work, else verified admin userClient)
    const serviceClient = serviceRoleKey
      ? createClient(supabaseUrl, serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;

    let dbClient = userClient;
    if (serviceClient) {
      const probe = await serviceClient.from('orders').select('id').eq('id', orderId).maybeSingle();
      if (!probe.error) {
        dbClient = serviceClient;
      }
    }

    // 3. Load order, line items, and site_settings
    const [orderRes, itemsRes, settingsRes] = await Promise.all([
      dbClient.from('orders').select('*').eq('id', orderId).maybeSingle(),
      dbClient.from('order_items').select('*').eq('order_id', orderId),
      dbClient.from('site_settings').select('*').eq('id', 1).maybeSingle(),
    ]);

    if (orderRes.error || !orderRes.data) {
      return jsonResponse(
        { error: orderRes.error?.message || 'Order not found.' },
        orderRes.error ? 500 : 404
      );
    }

    const order = orderRes.data as Record<string, unknown>;
    const orderItems = (itemsRes.data || []) as Array<Record<string, unknown>>;
    const settings = (settingsRes.data || {}) as Record<string, unknown>;

    if (order.status === 'cancelled') {
      return jsonResponse({ error: 'Cancelled orders cannot be sent to Business Koro.' }, 400);
    }

    const existingIds = Array.isArray(order.supplier_order_ids)
      ? (order.supplier_order_ids as unknown[]).map((id) => String(id))
      : [];
    if (order.supplier_sync_status === 'dispatched' && existingIds.length > 0) {
      return jsonResponse({ error: 'This order is already dispatched to Business Koro.' }, 400);
    }

    const dispatchableItems = orderItems.filter((it) => Boolean(it.supplier_product_id));
    if (dispatchableItems.length === 0) {
      return jsonResponse(
        {
          error:
            'This order has no Business Koro synced products (missing supplier_product_id). Custom showcase items must be fulfilled manually.',
        },
        400
      );
    }

    // 4. Dispatch each item unit to Business Koro Storefront API v1
    const bkHeaders: Record<string, string> = {
      'x-api-key': bkApiKey,
      'Content-Type': 'application/json',
    };
    if (bkDomain) bkHeaders['x-domain'] = bkDomain;

    const newIds: string[] = [...existingIds];
    let anyError = false;
    let firstErrorMessage = '';
    let lastSupplierResp: unknown = null;

    const noteParts = [
      String(order.customer_note || '').trim(),
      order.coupon_code ? `Coupon: ${String(order.coupon_code)}` : '',
      order.order_bump_applied ? 'Combo Bump Offer' : '',
    ].filter(Boolean);
    const composedNote = noteParts.join(' · ') || `Order ${String(order.order_number || '')}`;
    const deliveryPaidByCustomer =
      Number(order.delivery_charge || 0) > 0 &&
      Boolean(settings?.delivery_charge_paid_by_customer ?? true);

    for (let idx = 0; idx < dispatchableItems.length; idx++) {
      const it = dispatchableItems[idx];
      const qty = Math.max(1, Number(it.quantity || 1));

      for (let unitIdx = 0; unitIdx < qty; unitIdx++) {
        const payload: Record<string, unknown> = {
          productId: String(it.supplier_product_id),
          customerName: String(order.customer_name || ''),
          customerPhone: String(order.customer_phone || ''),
          customerAddress: String(order.customer_address || ''),
          customerDivision: String(order.customer_division || ''),
          customerDistrict: String(order.customer_district || ''),
          customerArea: String(order.customer_area || ''),
          sellingPrice: Number(it.unit_price || 0),
          deliveryChargePaidByCustomer: deliveryPaidByCustomer,
          customerNote: composedNote,
        };
        if (it.selected_color) payload.color = String(it.selected_color);
        if (it.selected_size) payload.size = String(it.selected_size);
        if (idx > 0 || unitIdx > 0 || existingIds.length > 0) {
          payload.allowDuplicate = true;
        }

        try {
          const bkRes = await fetch('https://api.businesskoro.com/api/v1/storefront/orders', {
            method: 'POST',
            headers: bkHeaders,
            body: JSON.stringify(payload),
          });
          const bkJson = await bkRes.json().catch(() => ({}));
          lastSupplierResp = bkJson;

          const supId = bkJson?.data?.id || bkJson?.id || bkJson?.orderId;
          if (bkRes.ok && supId) {
            if (!newIds.includes(String(supId))) {
              newIds.push(String(supId));
            }
          } else {
            anyError = true;
            if (!firstErrorMessage) {
              firstErrorMessage = String(
                bkJson?.message || bkJson?.error || `Business Koro returned HTTP ${bkRes.status}`
              );
            }
          }
        } catch (err) {
          anyError = true;
          const msg = err instanceof Error ? err.message : 'Network error calling Business Koro';
          if (!firstErrorMessage) firstErrorMessage = msg;
          lastSupplierResp = { error: msg };
        }
      }
    }

    const supplierSyncStatus = anyError
      ? newIds.length > 0
        ? 'partial_or_failed'
        : 'failed'
      : 'dispatched';
    const nextStatus =
      !anyError && order.status === 'pending' ? 'confirmed' : String(order.status || 'pending');

    const { error: updErr } = await dbClient
      .from('orders')
      .update({
        status: nextStatus,
        supplier_sync_status: supplierSyncStatus,
        supplier_order_ids: newIds,
        supplier_last_response: lastSupplierResp,
      })
      .eq('id', orderId);

    if (updErr) {
      return jsonResponse({ error: `Dispatched to supplier but DB update failed: ${updErr.message}` }, 500);
    }

    if (anyError && newIds.length === 0) {
      return jsonResponse(
        {
          error: firstErrorMessage || 'Failed to send order to Business Koro.',
          supplierSyncStatus,
          supplierOrderIds: newIds,
          status: nextStatus,
        },
        502
      );
    }

    return jsonResponse({
      success: !anyError,
      supplierSyncStatus,
      supplierOrderIds: newIds,
      status: nextStatus,
      error: firstErrorMessage || undefined,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected dispatch error' },
      500
    );
  }
});
