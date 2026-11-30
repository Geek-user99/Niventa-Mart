// Supabase Edge Function: send-push
// Sends Web Push notifications to enabled admin subscriptions using VAPID keys stored ONLY in Edge Secrets.
// Deduplicates by orderId in `notification_logs`.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY');
    const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY');
    const vapidSubject = Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@niventamart.xyz';

    if (!vapidPublic || !vapidPrivate) {
      return jsonResponse({ error: 'VAPID keys are not configured in Edge Function Secrets.' }, 500);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const authHeader = req.headers.get('Authorization') || '';
    const isInternalServiceCall = authHeader === `Bearer ${serviceRoleKey}`;

    if (!isInternalServiceCall) {
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: userData } = await userClient.auth.getUser();
      if (!userData?.user) return jsonResponse({ error: 'Unauthorized' }, 401);
      const { data: isAdmin } = await userClient.rpc('is_admin');
      if (!isAdmin) return jsonResponse({ error: 'Forbidden' }, 403);
    }

    const body = await req.json();
    const orderId = body.orderId ? String(body.orderId) : null;

    // Duplicate prevention for real orders
    if (orderId) {
      const { data: existingLog } = await adminClient
        .from('notification_logs')
        .select('order_id')
        .eq('order_id', orderId)
        .maybeSingle();
      if (existingLog) {
        return jsonResponse({ skipped: true, reason: 'Notification already sent for this order.' });
      }
    }

    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

    const { data: subscriptions } = await adminClient
      .from('push_subscriptions')
      .select('*')
      .eq('enabled', true);

    const payload = JSON.stringify({
      title: body.title || `New Order ${body.orderNumber || ''} — Niventa Mart`.trim(),
      body: body.body || `${body.customerName || 'Customer'} placed an order for ৳${body.totalAmount ?? ''}`,
      url: '/admin?tab=orders',
      orderId,
    });

    let sent = 0;
    for (const sub of subscriptions || []) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload
        );
        sent++;
      } catch (pushErr: unknown) {
        const statusCode = (pushErr as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await adminClient.from('push_subscriptions').delete().eq('id', sub.id);
        }
      }
    }

    if (orderId) {
      await adminClient.from('notification_logs').insert({ order_id: orderId, recipient_count: sent });
      await adminClient
        .from('orders')
        .update({ push_notified_at: new Date().toISOString() })
        .eq('id', orderId);
    }

    return jsonResponse({ success: true, sent });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Push dispatch failed' }, 500);
  }
});
