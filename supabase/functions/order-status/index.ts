// Supabase Edge Function: order-status
// Allows customers to verify their own order status using orderNumber + matching phone number,
// and allows authenticated admins to fetch live Business Koro supplier status.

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

function normalizeBdPhone(raw: string): string {
  const cleaned = raw.replace(/[\s-]/g, '');
  if (cleaned.startsWith('+88')) return cleaned.slice(3);
  if (cleaned.startsWith('88')) return cleaned.slice(2);
  return cleaned;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const url = new URL(req.url);
    const orderNumber = (url.searchParams.get('orderNumber') || '').trim();
    const phone = normalizeBdPhone(url.searchParams.get('phone') || '');

    if (!orderNumber || !phone) {
      return jsonResponse({ error: 'Order number and phone number are required.' }, 400);
    }

    const { data: order } = await adminClient
      .from('orders')
      .select('id, order_number, customer_name, customer_phone, customer_area, customer_district, subtotal, delivery_charge, total_amount, status, created_at')
      .eq('order_number', orderNumber)
      .maybeSingle();

    if (!order || normalizeBdPhone(order.customer_phone) !== phone) {
      return jsonResponse({ error: 'No matching order found.' }, 404);
    }

    const { data: items } = await adminClient
      .from('order_items')
      .select('product_name, selected_color, selected_size, quantity, unit_price, line_total')
      .eq('order_id', order.id);

    return jsonResponse({
      order: {
        orderNumber: order.order_number,
        customerName: order.customer_name,
        area: order.customer_area,
        district: order.customer_district,
        subtotal: order.subtotal,
        deliveryCharge: order.delivery_charge,
        totalAmount: order.total_amount,
        status: order.status,
        createdAt: order.created_at,
        items: items || [],
      },
    });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Status lookup failed' }, 500);
  }
});
