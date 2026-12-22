// Morgens: Was ist heute dran, was wird leer? Abends: Was steht morgen an?
// Läuft im privaten Repository, siehe speicher/erinnern.yml. Gibt trotzdem nichts Persönliches aus.
import { plusTage, vorkommen, vorratStatus } from '../js/logik.js';
import { PRODUKTE } from '../js/daten.js';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { verschicke } from './senden.mjs';

const zeile = (t, kind) => `${t.titel}${t.kind ? ` (${kind})` : ''}${t.mitbringen ? `, mitbringen: ${t.mitbringen}` : ''}${t.text ? `, ${t.text.replace(/\s+/g, ' ').slice(0, 100)}` : ''}`;
export function vorschau(zeilen, heute) {
  const art = a => zeilen.filter(e => e.art === a && !e.geloescht).map(e => e.daten), morgen = plusTage(heute, 1);
  const kind = zeilen.find(e => e.id === 'einst-familie')?.daten?.k || 'Kind';
  return [...[...art('termin'), ...art('plan')].filter(t => vorkommen(t, morgen, morgen).length).sort((a, b) => (a.zeit || '').localeCompare(b.zeit || '')).map(t => `${t.zeit ? `${t.zeit} ` : ''}${zeile(t, kind)}`),
    ...art('aufgabe').filter(a => !a.erledigt && a.wann === morgen).map(a => `Erledigen: ${a.titel}`)];
}

export function zusammenfassung(zeilen, heute) {
  const art = a => zeilen.filter(e => e.art === a && !e.geloescht).map(e => ({ ...e.daten, id: e.id }));
  const da = new Set(zeilen.map(e => e.id)), teile = [];
  const kind = zeilen.find(e => e.id === 'einst-familie')?.daten?.k || 'Kind';
  for (const [tag, wort] of [[heute, 'Heute'], [plusTage(heute, 1), 'Morgen']])
    // Bei mehreren Tagen zählt nur der erste, sonst käme jeden Morgen dasselbe.
    for (const t of [...art('termin'), ...art('plan')].filter(t => (tag === heute || t.kind) && vorkommen(t, tag, tag).length))
      teile.push(`${wort}${t.zeit ? ` ${t.zeit}` : ''}: ${zeile(t, kind)}`);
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
  // GitHub startet manchmal verspätet, darum entscheidet die Uhrzeit und nicht der Plan.
  const abend = +new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: 'numeric', hourCycle: 'h23' }).format(new Date()).replace(/\D/g, '') >= 13;
  const teile = (abend ? vorschau : zusammenfassung)(JSON.parse(readFileSync('data.json', 'utf8')).eintraege, heute);
  if (teile.length) await verschicke(null, { titel: abend ? 'Morgen steht an' : 'Das steht an', text: teile.join('\n'), tag: abend ? 'abend' : 'morgen', tab: 'heute' });
  console.log(teile.length ? 'Fertig.' : 'Es steht nichts an.');
}
