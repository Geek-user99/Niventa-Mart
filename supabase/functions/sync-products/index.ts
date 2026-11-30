// Supabase Edge Function: sync-products
// Required Secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, BUSINESS_KORO_API_KEY
// Optional Secret: BUSINESS_KORO_DOMAIN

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

function slugify(input: string, fallbackId: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return base || `product-${fallbackId}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const apiKey = Deno.env.get('BUSINESS_KORO_API_KEY');
    const domain = Deno.env.get('BUSINESS_KORO_DOMAIN');

    if (!apiKey) {
      return jsonResponse({ error: 'BUSINESS_KORO_API_KEY secret is not configured.' }, 500);
    }

    // Verify caller is an authenticated admin
    const authHeader = req.headers.get('Authorization') || '';
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: isAdmin } = await userClient.rpc('is_admin');

    if (!isAdmin) {
      return jsonResponse({ error: 'Forbidden: Admin access required' }, 403);
    }

    // Fetch products from Business Koro Storefront API
    const headers: Record<string, string> = {
      'x-api-key': apiKey,
      'Content-Type': 'application/json',
    };
    if (domain) {
      headers['x-domain'] = domain;
    }

    const res = await fetch('https://api.businesskoro.com/api/v1/storefront/products', {
      method: 'GET',
      headers,
    });

    if (res.status === 429) {
      return jsonResponse({ error: 'Business Koro rate limit reached (20 requests/min). Retry shortly.' }, 429);
    }
    if (!res.ok) {
      const text = await res.text();
      return jsonResponse({ error: `Business Koro API error (${res.status})`, details: text }, 502);
    }

    const payload = await res.json();
    const supplierProducts = Array.isArray(payload?.data) ? payload.data : [];

    // Update default delivery charges if provided by supplier API
    if (payload?.deliveryCharges) {
      await adminClient
        .from('site_settings')
        .update({
          delivery_inside_dhaka: Number(payload.deliveryCharges.insideDhaka ?? 70),
          delivery_outside_dhaka: Number(payload.deliveryCharges.outsideDhaka ?? 130),
        })
        .eq('id', 1);
    }

    let created = 0;
    let updated = 0;

    for (const sp of supplierProducts) {
      const supplierId = String(sp.id);
      const { data: existing } = await adminClient
        .from('products')
        .select('id, selling_price, is_published')
        .eq('supplier_product_id', supplierId)
        .maybeSingle();

      const suggested = Number(sp.suggestedPrice || 0);
      const minCustPays = Number(sp.minimumSellingPrice?.customerPaysDelivery || 0);
      const safeDefaultSelling = Math.max(suggested, minCustPays);

      if (existing) {
        await adminClient
          .from('products')
          .update({
            images: Array.isArray(sp.images) ? sp.images : [],
            in_stock: Boolean(sp.inStock),
            variants: Array.isArray(sp.variants) ? sp.variants : [],
            last_synced_at: new Date().toISOString(),
          })
          .eq('id', existing.id);

        await adminClient.from('product_supplier_costs').upsert({
          product_id: existing.id,
          cost_price: Number(sp.costPrice || 0),
          packaging_cost: Number(sp.packagingCost || 0),
          suggested_price: suggested,
          min_price_customer_pays_delivery: minCustPays,
          min_price_reseller_inside_dhaka: Number(sp.minimumSellingPrice?.resellerPaysDeliveryInsideDhaka || 0),
          min_price_reseller_outside_dhaka: Number(sp.minimumSellingPrice?.resellerPaysDeliveryOutsideDhaka || 0),
          raw_supplier_payload: sp,
        });
        updated++;
      } else {
        const { data: inserted } = await adminClient
          .from('products')
          .insert({
            supplier_product_id: supplierId,
            slug: slugify(String(sp.name || 'item'), supplierId.slice(0, 6)),
            name: String(sp.name || 'Untitled Supplier Product'),
            category: 'Catalog',
            description: String(sp.description || ''),
            images: Array.isArray(sp.images) ? sp.images : [],
            selling_price: safeDefaultSelling,
            in_stock: Boolean(sp.inStock),
            variants: Array.isArray(sp.variants) ? sp.variants : [],
            is_published: false, // Admin decides when to publish newly synced supplier items
            is_featured: false,
            last_synced_at: new Date().toISOString(),
          })
          .select('id')
          .single();

        if (inserted) {
          await adminClient.from('product_supplier_costs').upsert({
            product_id: inserted.id,
            cost_price: Number(sp.costPrice || 0),
            packaging_cost: Number(sp.packagingCost || 0),
            suggested_price: suggested,
            min_price_customer_pays_delivery: minCustPays,
            min_price_reseller_inside_dhaka: Number(sp.minimumSellingPrice?.resellerPaysDeliveryInsideDhaka || 0),
            min_price_reseller_outside_dhaka: Number(sp.minimumSellingPrice?.resellerPaysDeliveryOutsideDhaka || 0),
            raw_supplier_payload: sp,
          });
          created++;
        }
      }
    }

    return jsonResponse({
      success: true,
      syncedCount: supplierProducts.length,
      created,
      updated,
      deliveryCharges: payload?.deliveryCharges ?? null,
    });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unexpected sync error' }, 500);
  }
});
