// Sends the "tap to choose a category" push for Apple Pay purchases that are still uncategorised.
// Called every minute by pg_cron (only when something is due), with header x-cron-secret.
// Tapping the notification opens /review?open=1, which opens the category sheet straight away.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

const rm = (n: number) =>
  'RM' + Number(n).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface Tx {
  id: string;
  user_id: string;
  description: string;
  amount: number;
  needs_review: boolean;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('POST only', { status: 405 });

  try {
    const { data: cfg, error: cfgError } = await admin
      .from('push_config')
      .select('vapid_public,vapid_private,contact,cron_secret')
      .eq('id', 1)
      .single();
    if (cfgError || !cfg) throw new Error('push_config is missing');
    if (req.headers.get('x-cron-secret') !== cfg.cron_secret) {
      return new Response('Unauthorized', { status: 401 });
    }
    if (!cfg.vapid_public || !cfg.vapid_private) return Response.json({ skipped: 'no push keys yet' });

    const now = Date.now();
    const { data: rows, error } = await admin
      .from('review_queue')
      .select('transaction_id, transactions(id,user_id,description,amount,needs_review)')
      .is('sent_at', null)
      .lte('due_at', new Date(now).toISOString())
      .gt('due_at', new Date(now - 60 * 60 * 1000).toISOString())
      .limit(50);
    if (error) throw new Error(error.message);
    if (!rows || rows.length === 0) return Response.json({ due: 0 });

    const processed: string[] = [];
    const stillOpen: Tx[] = [];
    for (const r of rows) {
      processed.push(r.transaction_id as string);
      const t = (Array.isArray(r.transactions) ? r.transactions[0] : r.transactions) as Tx | null;
      if (t && t.needs_review) stillOpen.push(t);
    }

    webpush.setVapidDetails(
      cfg.contact ? `mailto:${cfg.contact}` : 'mailto:notifications@example.com',
      cfg.vapid_public,
      cfg.vapid_private,
    );

    const byUser = new Map<string, Tx[]>();
    for (const t of stillOpen) byUser.set(t.user_id, [...(byUser.get(t.user_id) ?? []), t]);

    let delivered = 0;
    for (const [userId, items] of byUser) {
      const { data: subs } = await admin
        .from('push_subscriptions')
        .select('id,endpoint,p256dh,auth')
        .eq('user_id', userId);
      if (!subs || subs.length === 0) continue;

      const payload =
        items.length === 1
          ? {
              title: `${items[0].description} · ${rm(items[0].amount)}`,
              body: 'Tap to choose a category.',
              url: 'review?open=1',
              tag: `review-${items[0].id}`,
            }
          : {
              title: `${items.length} purchases need a category`,
              body: items.slice(0, 4).map((t) => t.description).join(', ') + (items.length > 4 ? ' and more' : ''),
              url: 'review',
              tag: 'review-summary',
            };

      for (const s of subs) {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify(payload),
            { TTL: 86400, urgency: 'high' },
          );
          delivered++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) {
            await admin.from('push_subscriptions').delete().eq('id', s.id);
          } else {
            console.error('push failed', code, (e as Error).message);
          }
        }
      }
    }

    // Everything handled (sent, already categorised, or nobody subscribed) leaves the queue
    await admin
      .from('review_queue')
      .update({ sent_at: new Date().toISOString() })
      .in('transaction_id', processed);

    return Response.json({ due: rows.length, reminded: stillOpen.length, delivered });
  } catch (e) {
    console.error(e);
    return new Response((e as Error).message, { status: 500 });
  }
});
