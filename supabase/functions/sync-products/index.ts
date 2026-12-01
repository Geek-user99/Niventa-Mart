// Supabase Edge Function: sync-products
// Required Secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, BUSINESS_KORO_API_KEY
// Optional Secret: BUSINESS_KORO_DOMAIN
// Fetches catalog from Business Koro Storefront API v1 (/api/v1/storefront/products) and syncs to Supabase.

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

function normalizeImages(rawImages: unknown): string[] {
  if (!Array.isArray(rawImages)) return [];
  return rawImages
    .map((img) => {
      if (typeof img === 'string') return img.trim();
      if (img && typeof img === 'object') {
        const o = img as Record<string, unknown>;
        return String(o.url || o.src || o.imageUrl || '').trim();
      }
      return '';
    })
    .filter(Boolean);
}

function normalizeCategory(sp: Record<string, unknown>): string {
  const rawCat = sp.category;
  if (typeof rawCat === 'string' && rawCat.trim()) return rawCat.trim();
  if (rawCat && typeof rawCat === 'object') {
    const catName = (rawCat as Record<string, unknown>).name;
    if (typeof catName === 'string' && catName.trim()) return catName.trim();
  }
  if (typeof sp.categoryName === 'string' && sp.categoryName.trim()) {
    return sp.categoryName.trim();
  }
  return 'Catalog';
}

function normalizeVariants(rawVariants: unknown): Array<{
  color: string | null;
  size: string | null;
  inStock: boolean;
}> {
  if (!Array.isArray(rawVariants)) return [];
  return rawVariants
    .filter((v) => v && typeof v === 'object')
    .map((v) => {
      const obj = v as Record<string, unknown>;
      const rawColor = obj.color ?? obj.colorName ?? null;
      const rawSize = obj.size ?? obj.sizeName ?? null;
      const inStock =
        obj.inStock !== undefined
          ? Boolean(obj.inStock)
          : obj.stock !== undefined
          ? Number(obj.stock) > 0
          : true;
      return {
        color: rawColor ? String(rawColor).trim() : null,
        size: rawSize ? String(rawSize).trim() : null,
        inStock,
      };
    });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const apiKey = Deno.env.get('BUSINESS_KORO_API_KEY');
    const domain = Deno.env.get('BUSINESS_KORO_DOMAIN');

    if (!apiKey) {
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

    // 2. Choose working DB client: prefer service_role client, fall back to verified admin userClient
    // if service_role lacks table GRANT privileges on public tables.
    const serviceClient = serviceRoleKey
      ? createClient(supabaseUrl, serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;

    let dbClient = userClient;
    let existingRows: Array<{
      id: string;
      supplier_product_id: string | null;
      selling_price: number;
      is_published: boolean;
      images: string[] | null;
    }> = [];

    if (serviceClient) {
      const probe = await serviceClient
        .from('products')
        .select('id, supplier_product_id, selling_price, is_published, images');
      if (!probe.error && Array.isArray(probe.data)) {
        dbClient = serviceClient;
        existingRows = probe.data;
      } else {
        const adminProbe = await userClient
          .from('products')
          .select('id, supplier_product_id, selling_price, is_published, images');
        if (adminProbe.error) {
          return jsonResponse(
            {
              error: `Database permission error on products table (${probe.error?.message || adminProbe.error.message}). Please run 002_coupons_bumps_social.sql in Supabase SQL Editor.`,
            },
            500
          );
        }
        existingRows = adminProbe.data || [];
      }
    } else {
      const adminProbe = await userClient
        .from('products')
        .select('id, supplier_product_id, selling_price, is_published, images');
      if (adminProbe.error) {
        return jsonResponse({ error: `Products query failed: ${adminProbe.error.message}` }, 500);
      }
      existingRows = adminProbe.data || [];
    }

    // 3. Fetch products from Business Koro Storefront API v1
    const bkHeaders: Record<string, string> = {
      'x-api-key': apiKey,
      'Content-Type': 'application/json',
    };
    if (domain) {
      bkHeaders['x-domain'] = domain;
    }

    const res = await fetch('https://api.businesskoro.com/api/v1/storefront/products', {
      method: 'GET',
      headers: bkHeaders,
    });

    if (res.status === 429) {
      return jsonResponse(
        { error: 'Business Koro rate limit reached (20 requests/min). Retry in 1 minute.' },
        429
      );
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

    // Update default delivery charges if provided by Business Koro API
    if (payload?.deliveryCharges && typeof payload.deliveryCharges === 'object') {
      const dc = payload.deliveryCharges as Record<string, unknown>;
      await dbClient
        .from('site_settings')
        .update({
          delivery_inside_dhaka: Number(dc.insideDhaka ?? 70),
          delivery_outside_dhaka: Number(dc.outsideDhaka ?? 130),
        })
        .eq('id', 1);
    }

    const existingBySupplierId = new Map<
      string,
      { id: string; selling_price: number; is_published: boolean; images: string[] | null }
    >();
    for (const row of existingRows) {
      if (row.supplier_product_id) {
        existingBySupplierId.set(String(row.supplier_product_id), row);
      }
    }

    let created = 0;
    let updated = 0;
    const errors: string[] = [];
    const costRowsToUpsert: Array<Record<string, unknown>> = [];
    const nowIso = new Date().toISOString();

    for (const sp of supplierProducts) {
      const supplierId = String(sp.id || sp._id || sp.productId || '').trim();
      if (!supplierId) {
        errors.push('Skipped supplier product missing an ID.');
        continue;
      }

      const existing = existingBySupplierId.get(supplierId);
      const minSellingObj =
        (sp.minimumSellingPrice as Record<string, unknown> | undefined) || {};
      const suggested = Number(sp.suggestedPrice || sp.sellingPrice || sp.price || 0);
      const minCustPays = Number(minSellingObj.customerPaysDelivery || 0);
      const safeDefaultSelling = Math.max(suggested, minCustPays, 0);
      const images = normalizeImages(sp.images);
      const variants = normalizeVariants(sp.variants);
      const inStock = sp.inStock !== undefined ? Boolean(sp.inStock) : true;
      const category = normalizeCategory(sp);

      if (existing) {
        const currentCover =
          Array.isArray(existing.images) && existing.images.length > 0 ? existing.images[0] : null;
        const mergedImages =
          images.length > 0
            ? currentCover && images.includes(currentCover)
              ? [currentCover, ...images.filter((u) => u !== currentCover)]
              : images
            : existing.images || [];

        const { error: updErr } = await dbClient
          .from('products')
          .update({
            images: mergedImages,
            in_stock: inStock,
            variants,
            last_synced_at: nowIso,
          })
          .eq('id', existing.id);

        if (updErr) {
          errors.push(`Update failed for ${supplierId}: ${updErr.message}`);
          continue;
        }

        costRowsToUpsert.push({
          product_id: existing.id,
          cost_price: Number(sp.costPrice || 0),
          packaging_cost: Number(sp.packagingCost || 0),
          suggested_price: suggested,
          min_price_customer_pays_delivery: minCustPays,
          min_price_reseller_inside_dhaka: Number(minSellingObj.resellerPaysDeliveryInsideDhaka || 0),
          min_price_reseller_outside_dhaka: Number(minSellingObj.resellerPaysDeliveryOutsideDhaka || 0),
          raw_supplier_payload: sp,
        });
        updated++;
      } else {
        const uniqueSlug = slugify(String(sp.name || 'item'), supplierId);
        const productName = String(sp.name || 'Untitled Supplier Product').trim();
        const isFashionItem =
          /\b(fashion|apparel|clothing|hoodie|hoodies|t-shirt|tshirt|t-shirts|tee|tees|shirt|shirts|polo|jacket|jackets|panjabi|punjabi|pant|pants|trouser|trousers|jogger|joggers|jeans|denim|jersey|sweater|sweatshirt|kurti|saree|kamiz|three[- ]piece|combo|combos|wear|garment|outfit|dropshoulder|drop\s*shoulder|oversized|fleece|gsm)\b/i.test(
            `${category} ${productName}`
          );

        const { data: inserted, error: insErr } = await dbClient
          .from('products')
          .insert({
            supplier_product_id: supplierId,
            slug: uniqueSlug,
            name: productName,
            category,
            description: String(sp.description || ''),
            images,
            selling_price: safeDefaultSelling,
            in_stock: inStock,
            variants,
            is_published: true,
            is_featured: false,
            display_order: isFashionItem ? 10 : 200,
            last_synced_at: nowIso,
          })
          .select('id')
          .single();

        if (insErr || !inserted) {
          errors.push(
            `Insert failed for "${String(sp.name || supplierId)}": ${insErr?.message || 'unknown error'}`
          );
          continue;
        }

        costRowsToUpsert.push({
          product_id: inserted.id,
          cost_price: Number(sp.costPrice || 0),
          packaging_cost: Number(sp.packagingCost || 0),
          suggested_price: suggested,
          min_price_customer_pays_delivery: minCustPays,
          min_price_reseller_inside_dhaka: Number(minSellingObj.resellerPaysDeliveryInsideDhaka || 0),
          min_price_reseller_outside_dhaka: Number(minSellingObj.resellerPaysDeliveryOutsideDhaka || 0),
          raw_supplier_payload: sp,
        });
        created++;
      }
    }

    // Batch upsert private supplier costs
    if (costRowsToUpsert.length > 0) {
      const { error: costErr } = await dbClient
        .from('product_supplier_costs')
        .upsert(costRowsToUpsert, { onConflict: 'product_id' });
      if (costErr) {
        errors.push(`Supplier cost upsert warning: ${costErr.message}`);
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
