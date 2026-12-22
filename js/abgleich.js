// Abgleich zwischen den Handys über Supabase (direkte HTTP-Aufrufe, keine Fremdbibliothek).
import { SUPABASE_URL as URL_, SUPABASE_KEY as KEY, VAPID_PUBLIC } from './config.js';
import * as sp from './speicher.js';
import * as fotos from './fotos.js';

export const eingerichtet = Boolean(URL_ && KEY);
export const zustand = { angemeldet: Boolean(sp.geraet.get('sitzung')), laeuft: false, fehler: null, zuletzt: null };
let sitzung = sp.geraet.get('sitzung');

async function auth(art, koerper) {
  const r = await fetch(`${URL_}/auth/v1/token?grant_type=${art}`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify(koerper) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(r.status === 400 ? 'E-Mail oder Passwort stimmt nicht.' : r.status === 429 ? 'Zu viele Versuche. Warte ein paar Minuten.' : 'Anmelden klappt gerade nicht.'), { status: r.status });
  sitzung = { access: d.access_token, refresh: d.refresh_token, bis: Date.now() + d.expires_in * 1000 };
  sp.geraet.set('sitzung', sitzung); zustand.angemeldet = true;
}
export const anmelden = async (email, password) => { await auth('password', { email, password }); await abgleichen(); };
export async function abmelden() {
  await pushAus().catch(() => {});
  sitzung = null; zustand.angemeldet = false; sp.geraet.set('sitzung', null); sp.geraet.set('stand', null);
}
let erneuern = null;
async function schluessel() {
  if (sitzung.bis - Date.now() < 60000) {
    erneuern ??= auth('refresh_token', { refresh_token: sitzung.refresh }).finally(() => { erneuern = null; });
    try { await erneuern; } catch (e) {
      if (e.status === 400 || e.status === 401) { sitzung = null; zustand.angemeldet = false; sp.geraet.set('sitzung', null); throw new Error('Bitte neu anmelden.'); }
      throw e;
    }
  }
  return sitzung.access;
}
async function ruf(pfad, opt = {}) {
  const r = await fetch(URL_ + pfad, { ...opt, headers: { apikey: KEY, authorization: `Bearer ${await schluessel()}`, 'content-type': 'application/json', ...opt.headers } });
  if (!r.ok) throw new Error(`Abgleich fehlgeschlagen (${r.status})`);
  return r;
}

let nochmal = false;
export async function abgleichen() {
  if (!eingerichtet || !sitzung || !navigator.onLine) return;
  if (zustand.laeuft) { nochmal = true; return; }
  zustand.laeuft = true;
  try {
    const liste = [...sp.offen].map(sp.roh).filter(Boolean);
    for (let i = 0; i < liste.length; i += 200) {
      const teil = liste.slice(i, i + 200);
      await ruf('/rest/v1/eintraege?on_conflict=id', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(teil) });
      sp.gesendet(teil);
    }
    let stand = sp.geraet.get('stand', 0);
    // 50 zurück, falls zwei Handys genau gleichzeitig geschrieben haben.
    let ab = Math.max(0, stand - 50);
    for (;;) {
      const d = await (await ruf(`/rest/v1/eintraege?select=id,art,daten,geaendert,geloescht,stand&stand=gt.${ab}&order=stand.asc&limit=500`)).json();
      sp.uebernimm(d);
      if (d.length) { ab = d.at(-1).stand; stand = Math.max(stand, ab); }
      if (d.length < 500) break;
    }
    sp.geraet.set('stand', stand);
    await fotosAbgleichen();
    await meldungenSenden();
    zustand.fehler = null; zustand.zuletzt = Date.now();
  } catch (e) { zustand.fehler = e.message; }
  zustand.laeuft = false;
  dispatchEvent(new Event('abgleich'));
  if (nochmal) { nochmal = false; abgleichen(); }
}

/* ---------- Fotos im privaten Speicher ---------- */
async function fotosAbgleichen() {
  for (const f of await fotos.ungesendet()) {
    await ruf(`/storage/v1/object/fotos/${f.id}.jpg`, { method: 'POST', headers: { 'content-type': 'image/jpeg', 'x-upsert': 'true' }, body: f.bytes });
    await fotos.istGesendet(f);
  }
  await fotos.raeumeAuf(id => ruf('/storage/v1/object/fotos', { method: 'DELETE', body: JSON.stringify({ prefixes: [`${id}.jpg`] }) }));
}
fotos.ferne(async id => eingerichtet && sitzung && navigator.onLine ? (await ruf(`/storage/v1/object/authenticated/fotos/${id}.jpg`)).blob() : null);

/* ---------- Nachricht an das andere Handy ---------- */
export function melde(m) {
  if (!eingerichtet || !sitzung) return;
  sp.geraet.set('meldungen', [...sp.geraet.get('meldungen', []), { ...m, zeit: Date.now() }]);
  abgleichen();
}
async function meldungenSenden() {
  const alle = sp.geraet.get('meldungen', []);
  if (!alle.length) return;
  sp.geraet.set('meldungen', null);
  // Nachrichten, die länger als 6 Stunden offline lagen, wären nur noch verwirrend.
  const frisch = alle.filter(m => Date.now() - m.zeit < 6 * 3600e3);
  for (const [i, { zeit, ...m }] of frisch.entries()) {
    try { await ruf('/functions/v1/push', { method: 'POST', body: JSON.stringify(m) }); }
    catch (e) { sp.geraet.set('meldungen', [...frisch.slice(i), ...sp.geraet.get('meldungen', [])]); throw new Error('Eintrag ist da, aber die Nachricht ging nicht raus.'); }
  }
}

/* ---------- Push auf diesem Gerät ---------- */
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
export const pushMoeglich = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const pushAn = async () => pushMoeglich() && Notification.permission === 'granted' && Boolean(await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription());
export async function pushEin() {
  if (!pushMoeglich()) throw new Error('Auf dem iPhone geht das nur, wenn Kasama auf dem Home-Bildschirm liegt und von dort geöffnet wird.');
  if (await Notification.requestPermission() !== 'granted') throw new Error('Mitteilungen sind für Kasama ausgeschaltet. Du kannst sie in den Einstellungen des Handys erlauben.');
  const reg = await navigator.serviceWorker.ready;
  const abo = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(VAPID_PUBLIC) });
  await ruf('/rest/v1/push_abos?on_conflict=endpoint', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ endpoint: abo.endpoint, abo: abo.toJSON() }) });
}
export async function pushAus() {
  const abo = await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription();
  if (!abo) return;
  if (sitzung) await ruf('/rest/v1/push_abos?endpoint=eq.' + encodeURIComponent(abo.endpoint), { method: 'DELETE' });
  await abo.unsubscribe();
}

export function starten() {
  if (!eingerichtet) return;
  let t; sp.beiAenderung(eigen => { if (eigen) { clearTimeout(t); t = setTimeout(abgleichen, 400); } });
  addEventListener('online', abgleichen);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && abgleichen());
  setInterval(() => document.visibilityState === 'visible' && abgleichen(), 20000);
  navigator.serviceWorker?.addEventListener('message', e => e.data === 'neu' && abgleichen());
  abgleichen();
}
