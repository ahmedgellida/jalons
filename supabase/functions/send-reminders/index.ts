// StepsTime : fonction d'envoi des notifications push (Supabase Edge Function « send-reminders »).
// Appelée chaque minute par public.push_dispatch() (pg_cron) avec les rappels arrivés à l'heure.
// Ne lit ni n'écrit la base : elle reçoit les rappels et les transmet aux navigateurs abonnés.
//
// Secrets à définir (Edge Functions → Secrets) : VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET.
// Déploiement : « Verify JWT » désactivé ; l'accès est protégé par l'en-tête x-cron-secret.
import webpush from 'npm:web-push@3.6.7';

const PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY') ?? '';
const PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? '';

webpush.setVapidDetails('https://ahmedgellida.github.io/stepstime/', PUBLIC_KEY, PRIVATE_KEY);

type Item = { tag: string; title: string; body?: string; url?: string; subscription: webpush.PushSubscription };

Deno.serve(async (req) => {
  if (!CRON_SECRET || req.headers.get('x-cron-secret') !== CRON_SECRET) {
    return new Response('Accès refusé', { status: 403 });
  }
  const { items = [] } = (await req.json().catch(() => ({}))) as { items?: Item[] };
  const results = await Promise.allSettled(
    items.map((it) =>
      webpush.sendNotification(
        it.subscription,
        JSON.stringify({ title: it.title, body: it.body ?? '', tag: it.tag, url: it.url ?? './#/planner' }),
        { TTL: 900, urgency: 'high' },
      )
    ),
  );
  const failed = results
    .map((r, i) => (r.status === 'rejected' ? { tag: items[i].tag, status: (r.reason as { statusCode?: number })?.statusCode ?? null } : null))
    .filter(Boolean);
  if (failed.length) console.log('Envois en échec', JSON.stringify(failed));
  return Response.json({ sent: results.length - failed.length, failed });
});
