// Lokaler Speicher: funktioniert immer, auch ohne Netz. abgleich.js bringt die Daten zum zweiten Handy.
import { LAEDEN, ORTE, PRODUKTE } from './daten.js';
const ORT = 'dreierlei-v1' /* alter Arbeitstitel, bleibt wegen vorhandener Daten */;
const START = { laden: LAEDEN, ort: ORTE, produkt: PRODUKTE };
// 'preis' gibt es nicht mehr, alte Einträge im Speicher dürfen den Abgleich aber nicht stören.
export const ARTEN = ['artikel', 'produkt', 'kauf', 'laden', 'ort', 'preis', 'termin', 'aufgabe', 'plan', 'zettel', 'einst'];

const lies = (k, sonst) => { try { return JSON.parse(localStorage.getItem(k)) ?? sonst; } catch { return sonst; } };
const eintraege = new Map(Object.entries(lies(ORT, {})));
export const offen = new Set(lies(ORT + '-offen', []));
export const geraet = {
  get: (k, sonst = null) => lies(`${ORT}-g-${k}`, sonst),
  set: (k, v) => v === null ? localStorage.removeItem(`${ORT}-g-${k}`) : localStorage.setItem(`${ORT}-g-${k}`, JSON.stringify(v)),
};
const hoerer = new Set();
export const beiAenderung = f => hoerer.add(f);

function sichere(melden = true, eigen = true) {
  try {
    localStorage.setItem(ORT, JSON.stringify(Object.fromEntries(eintraege)));
    localStorage.setItem(ORT + '-offen', JSON.stringify([...offen]));
  } catch { alert('Der Speicher auf diesem Gerät ist voll. Der letzte Eintrag ist nicht gesichert.'); }
  if (melden) hoerer.forEach(f => f(eigen));
}
export const neueId = () => crypto.randomUUID();

export function alle(art) {
  const raus = [];
  for (const s of START[art] || []) if (!eintraege.has(s.id)) raus.push(s);
  for (const e of eintraege.values()) if (e.art === art && !e.geloescht) raus.push({ ...e.daten, id: e.id });
  return raus;
}
export const hol = (art, id) => {
  const e = eintraege.get(id);
  if (e) return e.geloescht || e.art !== art ? null : { ...e.daten, id };
  return (START[art] || []).find(s => s.id === id) || null;
};
// Wer eine Änderung schon gesehen hat und dann selbst ändert, gewinnt immer, auch wenn eine Handy-Uhr falsch geht.
const zeit = id => Math.max(Date.now(), (eintraege.get(id)?.geaendert || 0) + 1);
export function setze(art, daten, id = daten.id || neueId()) {
  const { id: _, ...rest } = daten;
  eintraege.set(id, { id, art, daten: rest, geaendert: zeit(id), geloescht: false });
  offen.add(id); sichere();
  return id;
}
export const aendere = (art, id, neu) => { const alt = hol(art, id); if (alt) setze(art, { ...alt, ...neu }, id); };
export function loesche(art, id) {
  const alt = hol(art, id); if (!alt) return null;
  eintraege.set(id, { id, art, daten: {}, geaendert: zeit(id), geloescht: true });
  offen.add(id); sichere();
  return alt;
}

/* Für den Abgleich */
export const roh = id => eintraege.get(id);
export function uebernimm(liste) {
  let neu = 0;
  for (const e of liste) {
    if (!ARTEN.includes(e.art) || typeof e.daten !== 'object') continue;
    const hier = eintraege.get(e.id);
    if (hier && hier.geaendert >= e.geaendert) continue;
    eintraege.set(e.id, { id: e.id, art: e.art, daten: e.daten, geaendert: e.geaendert, geloescht: e.geloescht });
    offen.delete(e.id); neu++;
  }
  if (neu) sichere(true, false);
}
export function erzwinge(e) { eintraege.set(e.id, e); offen.delete(e.id); sichere(true, false); }
export function alleOffen() { for (const id of eintraege.keys()) offen.add(id); sichere(false); }
export function gesendet(liste) {
  for (const e of liste) if (eintraege.get(e.id)?.geaendert === e.geaendert) offen.delete(e.id);
  sichere(false);
}
export const ausfuhr = () => JSON.stringify({ app: 'kasama', eintraege: [...eintraege.values()] });
export function einfuhr(text) {
  const d = JSON.parse(text);
  if (!['kasama', 'dreierlei'].includes(d.app) || !Array.isArray(d.eintraege)) throw new Error('Das ist keine Kasama-Sicherung.');
  uebernimm(d.eintraege);
  d.eintraege.forEach(e => eintraege.has(e.id) && offen.add(e.id)); sichere();
}
// Zweiter Tab im selben Browser
addEventListener('storage', e => {
  if (e.key !== ORT || !e.newValue) return;
  for (const [k, v] of Object.entries(JSON.parse(e.newValue))) eintraege.set(k, v);
  hoerer.forEach(f => f(false));
});
