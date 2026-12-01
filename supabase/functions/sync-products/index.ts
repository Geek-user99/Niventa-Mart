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

function slugify(input: string, suffixId: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
  const cleanSuffix = suffixId.replace(/[^a-zA-Z0-9]/g, '').slice(-8) || 'item';
  return base ? `${base}-${cleanSuffix}` : `product-${cleanSuffix}`;
}

function extractSupplierProducts(payload: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(payload)) return payload as Array<Record<string, unknown>>;
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as Array<Record<string, unknown>>;
    if (Array.isArray(obj.products)) return obj.products as Array<Record<string, unknown>>;
    if (obj.data && typeof obj.data === 'object') {
      const inner = obj.data as Record<string, unknown>;
      if (Array.isArray(inner.products)) return inner.products as Array<Record<string, unknown>>;
      if (Array.isArray(inner.items)) return inner.items as Array<Record<string, unknown>>;
    }
  }
  return [];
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
      return jsonResponse({ error: 'BUSINESS_KORO_API_KEY secret is not configured in Supabase Edge Function Secrets.' }, 500);
    }

    // Verify caller is an authenticated admin
    const authHeader = req.headers.get('Authorization') || '';
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return jsonResponse({ error: 'Unauthorized: Please sign in as admin.' }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: isAdmin, error: adminErr } = await userClient.rpc('is_admin');

    if (adminErr || !isAdmin) {
      return jsonResponse({ error: 'Forbidden: Admin access required.' }, 403);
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
    const supplierProducts = extractSupplierProducts(payload);

    if (supplierProducts.length === 0) {
      return jsonResponse(
        {
          error:
            'Business Koro returned 0 products. Check that your products are active in Business Koro and verify BUSINESS_KORO_API_KEY / BUSINESS_KORO_DOMAIN.',
          syncedCount: 0,
          created: 0,
          updated: 0,
          payloadKeys: payload && typeof payload === 'object' ? Object.keys(payload) : [],
        },
        422
      );
    }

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
    const errors: string[] = [];

    for (const sp of supplierProducts) {
      const supplierId = String(sp.id || sp._id || sp.productId || '').trim();
      if (!supplierId) {
        errors.push('Skipped supplier product missing an ID.');
        continue;
      }

      const { data: existing, error: lookupErr } = await adminClient
        .from('products')
        .select('id, selling_price, is_published')
        .eq('supplier_product_id', supplierId)
        .maybeSingle();

      if (lookupErr) {
        errors.push(`Lookup failed for ${supplierId}: ${lookupErr.message}`);
        continue;
      }

      const minSellingObj =
        (sp.minimumSellingPrice as Record<string, unknown> | undefined) || {};
      const suggested = Number(sp.suggestedPrice || sp.sellingPrice || sp.price || 0);
      const minCustPays = Number(minSellingObj.customerPaysDelivery || 0);
      const safeDefaultSelling = Math.max(suggested, minCustPays, 0);
      const images = Array.isArray(sp.images)
        ? (sp.images as unknown[]).map((img) => String(img)).filter(Boolean)
        : [];
      const variants = Array.isArray(sp.variants) ? sp.variants : [];
      const inStock = sp.inStock !== undefined ? Boolean(sp.inStock) : true;
      const category =
        typeof sp.category === 'string' && sp.category.trim() ? sp.category.trim() : 'Catalog';

      if (existing) {
        const { error: updErr } = await adminClient
          .from('products')
          .update({
            images,
            in_stock: inStock,
            variants,
            last_synced_at: new Date().toISOString(),
          })
          .eq('id', existing.id);

        if (updErr) {
          errors.push(`Update failed for ${supplierId}: ${updErr.message}`);
          continue;
        }

        const { error: costErr } = await adminClient.from('product_supplier_costs').upsert({
          product_id: existing.id,
          cost_price: Number(sp.costPrice || 0),
          packaging_cost: Number(sp.packagingCost || 0),
          suggested_price: suggested,
          min_price_customer_pays_delivery: minCustPays,
          min_price_reseller_inside_dhaka: Number(minSellingObj.resellerPaysDeliveryInsideDhaka || 0),
          min_price_reseller_outside_dhaka: Number(minSellingObj.resellerPaysDeliveryOutsideDhaka || 0),
          raw_supplier_payload: sp,
        });

        if (costErr) {
          errors.push(`Cost upsert failed for ${supplierId}: ${costErr.message}`);
        } else {
          updated++;
        }
      } else {
        const uniqueSlug = slugify(String(sp.name || 'item'), supplierId);
        const { data: inserted, error: insErr } = await adminClient
          .from('products')
          .insert({
            supplier_product_id: supplierId,
            slug: uniqueSlug,
            name: String(sp.name || 'Untitled Supplier Product'),
            category,
            description: String(sp.description || ''),
            images,
            selling_price: safeDefaultSelling,
            in_stock: inStock,
            variants,
            is_published: true,
            is_featured: false,
            last_synced_at: new Date().toISOString(),
          })
          .select('id')
          .single();

        if (insErr || !inserted) {
          errors.push(`Insert failed for "${String(sp.name || supplierId)}": ${insErr?.message || 'unknown error'}`);
          continue;
        }

        const { error: costErr } = await adminClient.from('product_supplier_costs').upsert({
          product_id: inserted.id,
          cost_price: Number(sp.costPrice || 0),
          packaging_cost: Number(sp.packagingCost || 0),
          suggested_price: suggested,
          min_price_customer_pays_delivery: minCustPays,
          min_price_reseller_inside_dhaka: Number(minSellingObj.resellerPaysDeliveryInsideDhaka || 0),
          min_price_reseller_outside_dhaka: Number(minSellingObj.resellerPaysDeliveryOutsideDhaka || 0),
          raw_supplier_payload: sp,
        });

        if (costErr) {
          errors.push(`Cost insert failed for ${supplierId}: ${costErr.message}`);
        }
        created++;
      }
    }

    if (created === 0 && updated === 0 && errors.length > 0) {
      return jsonResponse(
        {
          error: `Sync failed for all ${supplierProducts.length} products: ${errors[0]}`,
          syncedCount: supplierProducts.length,
          created: 0,
          updated: 0,
          failedCount: errors.length,
          errors: errors.slice(0, 5),
        },
        500
      );
    }

    return jsonResponse({
      success: true,
      syncedCount: supplierProducts.length,
      created,
      updated,
      failedCount: errors.length,
      errors: errors.slice(0, 5),
      deliveryCharges: payload?.deliveryCharges ?? null,
    });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unexpected sync error' }, 500);
  }
});
