// Schickt eine Mitteilung an die Handys der anderen Mitglieder.
// Zugang: angemeldetes Mitglied, oder der tägliche Erinnerungslauf mit eigenem Geheimnis.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const env = (k: string) => Deno.env.get(k) ?? '';
const kopf = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'POST' };
const antwort = (status: number, d: unknown) => new Response(JSON.stringify(d), { status, headers: { ...kopf, 'content-type': 'application/json' } });
const text = (s: unknown, n: number) => String(s ?? '').slice(0, n);

async function gleich(a: string, b: string) {
  if (!a || !b) return false;
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  return x.reduce((r, v, i) => r | (v ^ y[i]), 0) === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: kopf });
  if (req.method !== 'POST') return antwort(405, { fehler: 'Nur POST' });
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

  let absender: string | null = null;
  if (!await gleich(req.headers.get('x-erinnerung') ?? '', env('ERINNERUNG_GEHEIM'))) {
    const { data } = await db.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer /i, ''));
    if (!data.user) return antwort(401, { fehler: 'Nicht angemeldet' });
    const { data: m } = await db.from('mitglieder').select('user_id').eq('user_id', data.user.id).maybeSingle();
    if (!m) return antwort(403, { fehler: 'Kein Mitglied' });
    absender = data.user.id;
  }
  const d = await req.json().catch(() => null);
  if (!d?.titel) return antwort(400, { fehler: 'Titel fehlt' });
  const nachricht = JSON.stringify({ titel: text(d.titel, 100), text: text(d.text, 300), tag: text(d.tag, 120), tab: text(d.tab, 20), dringend: d.dringend === true });

  webpush.setVapidDetails(env('VAPID_KONTAKT'), env('VAPID_PUBLIC'), env('VAPID_PRIVATE'));
  let frage = db.from('push_abos').select('endpoint, abo, user_id');
  if (absender) frage = frage.neq('user_id', absender);
  const { data: abos, error } = await frage;
  if (error) return antwort(500, { fehler: 'Datenbank' });
  let raus = 0;
  await Promise.all((abos ?? []).map(async (a) => {
    try {
      await webpush.sendNotification(a.abo, nachricht, { TTL: d.dringend ? 6 * 3600 : 24 * 3600, urgency: d.dringend ? 'high' : 'normal' });
      raus++;
    } catch (e) {
      // 404/410: App wurde gelöscht oder Mitteilungen abgeschaltet.
      const s = (e as { statusCode?: number }).statusCode;
      if (s === 404 || s === 410) await db.from('push_abos').delete().eq('endpoint', a.endpoint);
      else console.error('Push fehlgeschlagen', s);
    }
  }));
  return antwort(200, { gesendet: raus });
});
