// Morgens eine Zusammenfassung: Was ist heute dran, was wird leer?
// Gibt absichtlich nichts Persönliches aus, denn die Protokolle bei GitHub sind öffentlich.
import { plusTage, vorkommen, vorratStatus } from '../js/logik.js';
import { PRODUKTE } from '../js/daten.js';
import { pathToFileURL } from 'node:url';

export function zusammenfassung(zeilen, heute) {
  const art = a => zeilen.filter(e => e.art === a && !e.geloescht).map(e => ({ ...e.daten, id: e.id }));
  const da = new Set(zeilen.map(e => e.id)), teile = [];
  const kind = zeilen.find(e => e.id === 'einst-familie')?.daten?.k || 'Kind';
  for (const [tag, wort] of [[heute, 'Heute'], [plusTage(heute, 1), 'Morgen']])
    for (const t of art('termin').filter(t => (tag === heute || t.kind) && vorkommen(t, tag, tag).length))
      teile.push(`${wort}${t.zeit ? ` ${t.zeit}` : ''}: ${t.titel}${t.kind ? ` (${kind})` : ''}${t.mitbringen ? `, mitbringen: ${t.mitbringen}` : ''}`);
  const offen = art('artikel').filter(a => !a.erledigt), kaufen = offen.filter(a => a.wann && a.wann <= heute).map(a => a.name);
  if (kaufen.length) teile.push(`Heute kaufen: ${kaufen.join(', ')}`);
  for (const a of art('aufgabe').filter(a => !a.erledigt && a.wann && a.wann <= heute)) teile.push(`Erledigen: ${a.titel}`);
  const kaeufe = art('kauf');
  // Nur an dem Tag melden, an dem etwas neu knapp wird, und noch einmal, wenn es leer sein müsste.
  const leer = [...PRODUKTE.filter(p => !da.has(p.id)), ...art('produkt')].filter(p => !offen.some(a => a.produkt === p.id)).filter(p => {
    const s = vorratStatus(p, kaeufe, heute); if (!s?.bald) return false;
    return s.rest === 0 || !vorratStatus(p, kaeufe, plusTage(heute, -1))?.bald;
  }).map(p => p.name);
  if (leer.length) teile.push(`Wird bald leer: ${leer.join(', ')}`);
  return teile;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { SUPABASE_URL: url, SUPABASE_GEHEIM: key, ERINNERUNG_GEHEIM: geheim } = process.env;
  if (!url || !key || !geheim) { console.log('Erinnerungen sind noch nicht eingerichtet.'); process.exit(0); }
  const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
  const zeilen = [];
  for (let ab = 0; ;) {
    const r = await fetch(`${url}/rest/v1/eintraege?select=id,art,daten,geloescht,stand&stand=gt.${ab}&order=stand.asc&limit=1000`, { headers: { apikey: key, ...(key.startsWith('eyJ') && { authorization: `Bearer ${key}` }) } });
    if (!r.ok) throw new Error(`Datenbank antwortet mit ${r.status}`);
    const d = await r.json(); zeilen.push(...d); if (d.length < 1000) break; ab = d.at(-1).stand;
  }
  const teile = zusammenfassung(zeilen, heute);
  if (teile.length) {
    const r = await fetch(`${url}/functions/v1/push`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-erinnerung': geheim }, body: JSON.stringify({ titel: 'Das steht an', text: teile.join('\n'), tag: 'morgen', tab: 'heute' }) });
    if (!r.ok) throw new Error(`Push antwortet mit ${r.status}`);
  }
  console.log('Fertig.');
}
