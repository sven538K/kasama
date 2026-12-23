// Fotos liegen in IndexedDB auf dem Gerät und, falls eingerichtet, im privaten GitHub-Repository.
// Beim Verkleinern wird das Bild neu geschrieben. Dabei fallen Standortdaten der Kamera weg.
import { geraet, alle, neueId } from './speicher.js';

let db;
const auf = () => db ??= new Promise((ja, nein) => { const r = indexedDB.open('dreierlei-fotos', 1); r.onupgradeneeded = () => r.result.createObjectStore('fotos', { keyPath: 'id' }); r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); });
const tu = async (modus, f) => { const s = (await auf()).transaction('fotos', modus).objectStore('fotos'); return new Promise((ja, nein) => { const r = f(s); r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); }); };

async function verkleinere(datei) {
  const bild = await createImageBitmap(datei, { imageOrientation: 'from-image' }).catch(() => { throw new Error('Dieses Bild lässt sich nicht öffnen.'); });
  const f = Math.min(1, 1800 / Math.max(bild.width, bild.height)), c = document.createElement('canvas');
  c.width = Math.round(bild.width * f); c.height = Math.round(bild.height * f);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bild, 0, 0, c.width, c.height); bild.close();
  return new Promise((ja, nein) => c.toBlob(b => b ? ja(b) : nein(new Error('Dieses Bild lässt sich nicht speichern.')), 'image/jpeg', 0.8));
}
export async function speichere(dateien) {
  const bilder = [];
  for (const d of dateien) bilder.push({ id: neueId(), bytes: await verkleinere(d), gesendet: false });
  for (const b of bilder) await tu('readwrite', s => s.put(b));
  return bilder.map(b => b.id);
}
let laden = async () => null; // wird von abgleich.js gesetzt
export const ferne = f => { laden = f; };
export async function hole(id) {
  const da = await tu('readonly', s => s.get(id));
  if (da?.bytes) return da.bytes;
  const b = await laden(id); if (b) await tu('readwrite', s => s.put({ id, bytes: b, gesendet: true }));
  return b;
}
export const ungesendet = async () => (await tu('readonly', s => s.getAll())).filter(f => f.bytes && !f.gesendet);
export const istGesendet = f => tu('readwrite', s => s.put({ ...f, gesendet: true }));

/* Löschen erst, wenn "Rückgängig" vorbei ist und nichts mehr auf das Foto zeigt. */
let gehalten = false; export const halte = an => { gehalten = an; };
export const verwerfe = ids => ids?.length && geraet.set('fotos-weg', [...geraet.get('fotos-weg', []), ...ids.map(id => ({ id, zeit: Date.now() }))]);
export async function raeumeAuf(fern) {
  const liste = geraet.get('fotos-weg', []); if (!liste.length || gehalten) return;
  const benutzt = new Set([...alle('termin'), ...alle('zettel')].flatMap(t => t.fotos || [])), bleibt = [];
  for (const f of liste) {
    if (benutzt.has(f.id)) continue;
    if (Date.now() - f.zeit < 15000) { bleibt.push(f); continue; }
    try { await fern?.(f.id); await tu('readwrite', s => s.delete(f.id)); } catch { bleibt.push(f); }
  }
  geraet.set('fotos-weg', bleibt.length ? bleibt : null);
}

const urls = new Map();
export async function url(id) { if (!urls.has(id)) { const b = await hole(id); if (!b) return null; urls.set(id, URL.createObjectURL(b)); } return urls.get(id); }
/* Füllt alle <img data-foto="…">, sobald sie auf der Seite stehen. */
export const fuelle = wurzel => wurzel.querySelectorAll('img[data-foto]:not([src])').forEach(async b => { const u = await url(b.dataset.foto).catch(() => null); if (u) b.src = u; else b.closest('button')?.classList.add('fehlt'); });
