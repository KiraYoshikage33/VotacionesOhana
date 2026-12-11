// POST /api/push  -> envía una notificación a todos los suscritos.
// Solo funciona con la sesión de un administrador (se comprueba contra Supabase).
import { sendPush, type VapidKeys } from '../_lib/webpush';

interface Env {
  VITE_SUPABASE_URL: string;
  VITE_SUPABASE_ANON_KEY: string;
  VITE_VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  VAPID_SUBJECT?: string;
}

interface Sub {
  endpoint: string;
  p256dh: string;
  auth: string;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'unauthorized' }, 401);
  if (!env.VAPID_PRIVATE_KEY || !env.VITE_VAPID_PUBLIC_KEY) return json({ error: 'vapid_not_configured' }, 500);

  const sb = (path: string, init: RequestInit = {}) =>
    fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: env.VITE_SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });

  // ¿Es administrador?
  const adminRes = await sb('rpc/is_admin', { method: 'POST', body: '{}' });
  if (!adminRes.ok || (await adminRes.json()) !== true) return json({ error: 'forbidden' }, 403);

  const input = (await request.json().catch(() => null)) as { title?: string; body?: string; url?: string; tag?: string } | null;
  if (!input?.title) return json({ error: 'missing_title' }, 400);
  const message = {
    title: input.title.slice(0, 120),
    body: (input.body ?? '').slice(0, 400),
    url: input.url || '/',
    tag: input.tag || 'ohana',
  };

  const subsRes = await sb('push_subscriptions?select=endpoint,p256dh,auth');
  if (!subsRes.ok) return json({ error: 'cannot_read_subscriptions' }, 500);
  const subs = (await subsRes.json()) as Sub[];

  const vapid: VapidKeys = {
    publicKey: env.VITE_VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
    subject: env.VAPID_SUBJECT || 'mailto:premiosohana@gmail.com',
  };

  const results = await Promise.allSettled(subs.map((s) => sendPush(s, message, vapid, { topic: message.tag.slice(0, 32) })));
  let sent = 0;
  const gone: string[] = [];
  for (const r of results) {
    if (r.status === 'fulfilled') {
      if (r.value.status >= 200 && r.value.status < 300) sent++;
      if (r.value.gone) gone.push(r.value.endpoint);
    }
  }
  const failed = subs.length - sent;

  // Limpia suscripciones caducadas
  for (const endpoint of gone) {
    await sb(`push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'DELETE' });
  }
  await sb('push_log', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ title: message.title, body: message.body, url: message.url, sent, failed }),
  });

  return json({ ok: true, total: subs.length, sent, failed, removed: gone.length });
};
