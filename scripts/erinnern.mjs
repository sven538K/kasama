// Morgens eine Zusammenfassung: Was ist heute dran, was wird leer?
// Läuft im privaten Repository, siehe speicher/erinnern.yml. Gibt trotzdem nichts Persönliches aus.
import { plusTage, vorkommen, vorratStatus } from '../js/logik.js';
import { PRODUKTE } from '../js/daten.js';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { verschicke } from './senden.mjs';

export function zusammenfassung(zeilen, heute) {
  const art = a => zeilen.filter(e => e.art === a && !e.geloescht).map(e => ({ ...e.daten, id: e.id }));
  const da = new Set(zeilen.map(e => e.id)), teile = [];
  const kind = zeilen.find(e => e.id === 'einst-familie')?.daten?.k || 'Kind';
  for (const [tag, wort] of [[heute, 'Heute'], [plusTage(heute, 1), 'Morgen']])
    // Bei mehreren Tagen zählt nur der erste, sonst käme jeden Morgen dasselbe.
    for (const t of [...art('termin'), ...art('plan')].filter(t => (tag === heute || t.kind) && vorkommen(t, tag, tag).length))
      teile.push(`${wort}${t.zeit ? ` ${t.zeit}` : ''}: ${t.titel}${t.kind ? ` (${kind})` : ''}${t.mitbringen ? `, mitbringen: ${t.mitbringen}` : ''}${t.text ? `, ${t.text.replace(/\s+/g, ' ').slice(0, 100)}` : ''}`);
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
  const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
  const teile = zusammenfassung(JSON.parse(readFileSync('data.json', 'utf8')).eintraege, heute);
  if (teile.length) await verschicke(null, { titel: 'Das steht an', text: teile.join('\n'), tag: 'morgen', tab: 'heute' });
  console.log(teile.length ? 'Fertig.' : 'Heute steht nichts an.');
}
