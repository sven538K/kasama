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
  // Die Probe geht nur an die Person, die sie ausgelöst hat.
  for (const m of neu.filter(m => m.an)) raus.push({ von: null, an: m.an, nachricht: { titel: kurz(m.titel, 100), text: kurz(m.text, 300), tag: kurz(m.tag, 120), tab: kurz(m.tab, 20), dringend: false } });
  // Fünfmal "hat etwas hinzugefügt" ist eine Nachricht. Mit gruppe ersetzt sie auf dem Handy auch die vorige.
  const fuerAndere = neu.filter(m => !m.an).filter((m, i, alle) => !m.gruppe || alle.findIndex(x => x.von === m.von && x.gruppe === m.gruppe && x.titel === m.titel) === i);
  for (const von of new Set(fuerAndere.map(m => m.von))) {
    const m = fuerAndere.filter(x => x.von === von), dringend = neu.some(x => !x.an && x.von === von && x.dringend === true);
    raus.push({ von, nachricht: m.length === 1
      ? { titel: kurz(m[0].titel, 100), text: kurz(m[0].text, 300), tag: kurz(m[0].gruppe ?? m[0].tag, 120), tab: kurz(m[0].tab, 20), dringend }
      : { titel: dringend ? `Heute noch und mehr: ${m.length} Einträge` : `${m.length} neue Einträge`, text: kurz([...m].sort((a, b) => !!b.dringend - !!a.dringend).map(x => x.gruppe ? `${x.titel}: ${x.text}` : x.titel).join('\n'), 600), tag: kurz(m[0].id, 120), tab: kurz(m[0].tab, 20), dringend } });
  }
  return raus;
}
/* an: nur an diese Person. Sonst an alle außer von, bei von = null an alle. */
export async function verschicke(von, nachricht, an = null) {
  const { default: webpush } = await import('web-push');
  webpush.setVapidDetails('https://sven538k.github.io/kasama/', VAPID_PUBLIC, process.env.VAPID_PRIVATE);
  const abos = lies('abos.json').filter(a => an ? a.wer === an : a.wer !== von);
  let ok = 0, weg = 0, fehler = 0;
  await Promise.all(abos.map(a => webpush.sendNotification(a.abo, JSON.stringify(nachricht), { TTL: nachricht.dringend ? 6 * 3600 : 24 * 3600, urgency: nachricht.dringend ? 'high' : 'normal' })
    .then(() => ok++, e => { if ([404, 410].includes(e.statusCode)) weg++; else { fehler++; console.error('Versand fehlgeschlagen', e.statusCode ?? e.code ?? e.name); } })));
  console.log(`${ok} zugestellt, ${weg} nicht mehr angemeldet, ${fehler} Fehler`);
  if (fehler && !ok) process.exitCode = 1;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const liste = pakete(lies(process.argv[2]), lies('meldungen.json'));
  if (!liste.length) console.log('Nichts Neues.');
  for (const p of liste) await verschicke(p.von, p.nachricht, p.an);
}
