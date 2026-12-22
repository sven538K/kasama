// Schickt neue Nachrichten aus meldungen.json an das andere Handy.
// Läuft im privaten Repository, siehe speicher/mitteilungen.yml. Gibt nichts Persönliches aus.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { VAPID_PUBLIC } from '../js/config.js';

const lies = f => { try { return JSON.parse(readFileSync(f, 'utf8')).liste ?? []; } catch { return []; } };
const kurz = (s, n) => String(s ?? '').slice(0, n);

/* Welche Nachricht geht an wen? Mehrere auf einmal werden zu einer zusammengefasst. */
export function pakete(vorher, jetzt) {
  const alt = new Set(vorher.map(m => m.id)), neu = jetzt.filter(m => !alt.has(m.id)), raus = [];
  for (const von of new Set(neu.map(m => m.von))) {
    const m = neu.filter(x => x.von === von), dringend = m.some(x => x.dringend === true);
    raus.push({ von, nachricht: m.length === 1
      ? { titel: kurz(m[0].titel, 100), text: kurz(m[0].text, 300), tag: kurz(m[0].tag, 120), tab: kurz(m[0].tab, 20), dringend }
      : { titel: dringend ? `Heute noch und mehr: ${m.length} Einträge` : `${m.length} neue Einträge`, text: kurz([...m].sort((a, b) => !!b.dringend - !!a.dringend).map(x => x.titel).join('\n'), 600), tag: kurz(m[0].id, 120), tab: kurz(m[0].tab, 20), dringend } });
  }
  return raus;
}
/* von = null: an alle */
export async function verschicke(von, nachricht) {
  const { default: webpush } = await import('web-push');
  webpush.setVapidDetails('https://sven538k.github.io/kasama/', VAPID_PUBLIC, process.env.VAPID_PRIVATE);
  const abos = lies('abos.json').filter(a => a.wer !== von);
  let ok = 0, weg = 0, fehler = 0;
  await Promise.all(abos.map(a => webpush.sendNotification(a.abo, JSON.stringify(nachricht), { TTL: nachricht.dringend ? 6 * 3600 : 24 * 3600, urgency: nachricht.dringend ? 'high' : 'normal' })
    .then(() => ok++, e => { if ([404, 410].includes(e.statusCode)) weg++; else { fehler++; console.error('Versand fehlgeschlagen', e.statusCode ?? e.code ?? e.name); } })));
  console.log(`${ok} zugestellt, ${weg} nicht mehr angemeldet, ${fehler} Fehler`);
  if (fehler && !ok) process.exitCode = 1;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const liste = pakete(lies(process.argv[2]), lies('meldungen.json'));
  if (!liste.length) console.log('Nichts Neues.');
  for (const p of liste) await verschicke(p.von, p.nachricht);
}
