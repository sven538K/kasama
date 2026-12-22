// Abgleich zwischen den Handys über ein privates GitHub-Repository (direkte HTTP-Aufrufe, keine Fremdbibliothek).
// data.json: alle Einträge · meldungen.json: letzte Nachrichten, löst den Versand aus · abos.json: Handys mit Mitteilungen · fotos/
import { DATEN_REPO, VAPID_PUBLIC } from './config.js';
import * as sp from './speicher.js';
import * as fotos from './fotos.js';

export const eingerichtet = Boolean(DATEN_REPO);
let schluessel = sp.geraet.get('schluessel'), marke = null;
export const zustand = { verbunden: Boolean(schluessel), laeuft: false, fehler: null, abgelehnt: false, zuletzt: null, push: null /* 'an', 'aus' oder 'geht nicht' */ };

/* ---------- Dateien im Repository ---------- */
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
const ausB64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
const zuB64 = s => b64(new TextEncoder().encode(s));
const warte = ms => new Promise(r => setTimeout(r, ms));

async function ruf(pfad, { erlaubt = [], ...opt } = {}) {
  const r = await fetch(`https://api.github.com/repos/${DATEN_REPO}/${pfad}`, { cache: 'no-store', ...opt,
    headers: { authorization: `Bearer ${schluessel}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', ...opt.headers } })
    .catch(() => { throw new Error('GitHub ist gerade nicht erreichbar.'); });
  if (r.ok || erlaubt.includes(r.status)) return r;
  const limit = r.headers.get('x-ratelimit-remaining') === '0' || r.status === 429;
  throw Object.assign(new Error(r.status === 401 ? 'Der Schlüssel ist abgelaufen oder falsch.' : limit ? 'GitHub braucht eine kurze Pause. Es geht gleich von allein weiter.'
    : r.status === 403 ? 'Der Schlüssel darf hier nicht schreiben. Er braucht „Contents: Read and write“.' : r.status === 404 ? 'Der Schlüssel passt nicht zu eurem Speicher.' : `Abgleich fehlgeschlagen (${r.status}).`), { status: r.status });
}
async function lies(datei) {
  const j = await (await ruf(`contents/${datei}`)).json();
  // Ab 1 MB liefert GitHub den Inhalt nur noch über die Blob-Adresse.
  const roh = j.content || !j.size ? j.content : (await (await ruf(`git/blobs/${j.sha}`)).json()).content;
  return { sha: j.sha, inhalt: JSON.parse(ausB64(roh)) };
}
/* Lesen, ändern, schreiben. War das andere Handy schneller, von vorn. */
async function bearbeite(datei, aendern) {
  for (let i = 0; ; i++) {
    const { sha, inhalt } = await lies(datei), neu = aendern(inhalt);
    if (neu === null) return;
    const r = await ruf(`contents/${datei}`, { method: 'PUT', body: JSON.stringify({ message: 'Kasama', content: zuB64(neu), sha }), erlaubt: i < 6 ? [409, 422] : [] });
    if (r.ok) return;
    await warte(250 * (i + 1) + Math.random() * 500);
  }
}
const pruefe = d => { if (!Array.isArray(d?.eintraege)) throw new Error('Die Daten im Speicher sind nicht lesbar. Es wurde nichts überschrieben.'); return d.eintraege; };
const alsText = liste => `{"app":"kasama","eintraege":[\n${liste.map(e => JSON.stringify(e)).join(',\n')}\n]}\n`;

/* ---------- Verbinden ---------- */
export async function verbinden(neu) {
  const vorher = schluessel; schluessel = neu.trim(); marke = null;
  try {
    const liste = pruefe((await lies('data.json')).inhalt);
    // Die Familie im gemeinsamen Speicher gilt. Danach fragt die App, wem dieses Handy gehört.
    const familie = liste.find(e => e.id === 'einst-familie' && !e.geloescht);
    if (familie) { sp.erzwinge(familie); sp.geraet.set('ich', null); }
  } catch (e) { schluessel = vorher; throw e; }
  sp.geraet.set('schluessel', schluessel); Object.assign(zustand, { verbunden: true, fehler: null, abgelehnt: false });
  sp.alleOffen();
  await abgleichen();
  if (zustand.fehler) throw new Error(zustand.fehler);
  pushPruefen();
}
export async function trennen() {
  await pushAus().catch(() => {});
  schluessel = marke = null; sp.geraet.set('schluessel', null); Object.assign(zustand, { verbunden: false, fehler: null, abgelehnt: false });
}
export const zeigeSchluessel = () => schluessel;

/* ---------- Abgleich ---------- */
let nochmal = false;
export async function abgleichen() {
  if (!eingerichtet || !schluessel || !navigator.onLine) return;
  if (zustand.laeuft) { nochmal = true; return; }
  zustand.laeuft = true;
  try {
    // Hat sich nichts geändert, antwortet GitHub mit 304. Das kostet nichts vom Kontingent.
    const r = await ruf('contents/data.json', { method: 'HEAD', headers: marke ? { 'if-none-match': marke } : {}, erlaubt: [304] });
    if (r.status !== 304) { sp.uebernimm(pruefe((await lies('data.json')).inhalt)); marke = r.headers.get('etag'); }
    if (sp.offen.size) await schreibe();
    await fotosAbgleichen();
    await meldungenSenden();
    Object.assign(zustand, { fehler: null, abgelehnt: false, zuletzt: Date.now() });
  } catch (e) { zustand.fehler = e.message; zustand.abgelehnt = e.status === 401; }
  zustand.laeuft = false;
  dispatchEvent(new Event('abgleich'));
  if (nochmal) { nochmal = false; abgleichen(); }
}
async function schreibe() {
  let teil = [];
  await bearbeite('data.json', d => {
    sp.uebernimm(pruefe(d));
    const m = new Map(d.eintraege.map(e => [e.id, e]));
    teil = [...sp.offen].map(sp.roh).filter(Boolean);
    const neuer = teil.filter(e => !(m.get(e.id)?.geaendert >= e.geaendert));
    if (!neuer.length) return null;
    neuer.forEach(e => m.set(e.id, e));
    return alsText([...m.values()]);
  });
  sp.gesendet(teil); marke = null;
}

/* ---------- Fotos ---------- */
async function fotosAbgleichen() {
  for (const f of await fotos.ungesendet()) {
    const content = b64(new Uint8Array(await f.bytes.arrayBuffer()));
    for (let i = 0; ; i++) {
      const r = await ruf(`contents/fotos/${f.id}.jpg`, { method: 'PUT', body: JSON.stringify({ message: 'Foto', content }), erlaubt: i < 6 ? [409, 422] : [422] });
      if (r.status !== 409) break; // 422: liegt schon dort
      await warte(400 * (i + 1));
    }
    await fotos.istGesendet(f);
  }
  await fotos.raeumeAuf(async id => {
    const r = await ruf(`contents/fotos/${id}.jpg`, { erlaubt: [404] }); if (r.status === 404) return;
    await ruf(`contents/fotos/${id}.jpg`, { method: 'DELETE', body: JSON.stringify({ message: 'Foto entfernt', sha: (await r.json()).sha }) });
  });
}
fotos.ferne(async id => {
  if (!schluessel || !navigator.onLine) return null;
  const r = await ruf(`contents/fotos/${id}.jpg`, { headers: { accept: 'application/vnd.github.raw+json' }, erlaubt: [404] });
  return r.ok ? new Blob([await r.arrayBuffer()], { type: 'image/jpeg' }) : null;
});

/* ---------- Nachricht an das andere Handy ---------- */
// Kurz sammeln: Wer fünf Sachen hintereinander einträgt, löst nur eine Nachricht aus. Dringendes geht sofort raus.
const SAMMELN = 8000;
let bald;
export function melde(m) {
  if (!eingerichtet || !schluessel) return;
  const alt = sp.geraet.get('meldungen', []).filter(x => x.tag !== m.tag);
  sp.geraet.set('meldungen', [...alt, { ...m, id: sp.neueId(), von: sp.geraet.get('ich'), zeit: Date.now() }]);
  clearTimeout(bald); bald = setTimeout(abgleichen, m.dringend ? 0 : SAMMELN + 200);
}
// Doch nicht gebraucht: Was noch nicht verschickt ist, geht gar nicht erst raus.
export function vergiss(tag) {
  const alle = sp.geraet.get('meldungen', []), rest = alle.filter(m => m.tag !== tag);
  if (rest.length !== alle.length) sp.geraet.set('meldungen', rest.length ? rest : null);
}
async function meldungenSenden() {
  const jetzt = Date.now(), alle = sp.geraet.get('meldungen', []);
  // Nachrichten, die länger als 6 Stunden offline lagen, wären nur noch verwirrend.
  const frisch = alle.filter(m => jetzt - m.zeit < 6 * 3600e3);
  if (!frisch.length) { if (alle.length) sp.geraet.set('meldungen', null); return; }
  if (document.visibilityState !== 'hidden' && !frisch.some(m => m.dringend || jetzt - m.zeit >= SAMMELN)) return;
  await bearbeite('meldungen.json', d => {
    const da = new Set((d.liste ?? []).map(m => m.id)), neu = frisch.filter(m => !da.has(m.id));
    return neu.length ? JSON.stringify({ liste: [...(d.liste ?? []), ...neu].slice(-40) }, null, 1) : null;
  });
  const weg = new Set(alle.map(m => m.id)), rest = sp.geraet.get('meldungen', []).filter(m => !weg.has(m.id));
  sp.geraet.set('meldungen', rest.length ? rest : null);
}

/* ---------- Mitteilungen auf diesem Gerät ---------- */
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
export const pushMoeglich = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const pushAn = async () => pushMoeglich() && Notification.permission === 'granted' && Boolean(await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription());
// Steht schon alles richtig da, wird nichts geschrieben.
const abos = aendern => bearbeite('abos.json', d => { const alt = d.liste ?? [], neu = aendern(alt); return JSON.stringify(neu) === JSON.stringify(alt) ? null : JSON.stringify({ liste: neu }, null, 1); });
export async function pushEin() {
  if (!pushMoeglich()) throw new Error('Auf dem iPhone geht das nur, wenn Kasama auf dem Home-Bildschirm liegt und von dort geöffnet wird.');
  if (await Notification.requestPermission() !== 'granted') throw new Error('Mitteilungen sind für Kasama ausgeschaltet. Du kannst sie in den Einstellungen des Handys erlauben.');
  const reg = await navigator.serviceWorker.ready;
  const abo = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(VAPID_PUBLIC) });
  await merkeAbo(abo.toJSON());
  setzePush('an'); probe();
}
export const merkeAbo = abo => abos(l => { const neu = { wer: sp.geraet.get('ich'), abo }, i = l.findIndex(x => x.abo.endpoint === abo.endpoint); return i < 0 ? [...l, neu] : l.with(i, neu); });
// Eine Nachricht an die eigene Person, damit man sieht, dass es klappt.
export const probe = () => melde({ titel: 'Mitteilungen sind an', text: 'So sieht es aus, wenn etwas Neues ansteht.', tag: 'probe', tab: 'heute', dringend: true, an: sp.geraet.get('ich') });
const setzePush = p => { if (zustand.push === p) return; zustand.push = p; dispatchEvent(new Event('mitteilungen')); };
/* Beim Öffnen: Ist dieses Handy wirklich angemeldet? Fehlt es in der Liste, trägt es sich wieder ein. */
export async function pushPruefen() {
  const an = await pushAn().catch(() => false);
  setzePush(!pushMoeglich() ? 'geht nicht' : an ? 'an' : 'aus');
  if (an) await pushZuordnen().catch(() => {});
}
export async function pushAus() {
  const abo = await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription();
  if (!abo) return;
  if (schluessel) await abos(l => l.filter(x => x.abo.endpoint !== abo.endpoint));
  await abo.unsubscribe(); setzePush('aus');
}
/* Handy hat den Besitzer gewechselt: Mitteilungen müssen an die richtige Person gehen. */
export async function pushZuordnen() {
  if (!schluessel || !await pushAn()) return;
  await merkeAbo((await (await navigator.serviceWorker.getRegistration()).pushManager.getSubscription()).toJSON());
}

export function starten() {
  if (!eingerichtet) return;
  let t; sp.beiAenderung(eigen => { if (eigen) { clearTimeout(t); t = setTimeout(abgleichen, 700); } });
  addEventListener('online', abgleichen);
  // Beim Weglegen geht noch raus, was wartet. Beim Öffnen kommt das Neueste.
  document.addEventListener('visibilitychange', abgleichen);
  setInterval(() => document.visibilityState === 'visible' && abgleichen(), 20000);
  navigator.serviceWorker?.addEventListener('message', e => e.data === 'neu' && abgleichen());
  abgleichen(); pushPruefen();
}
