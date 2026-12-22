// Holt die Wochenangebote von öffentlich lesbaren Angebotsseiten nach data/angebote.json.
// Läuft jeden Sonntag und Montag über GitHub Actions (.github/workflows/seite.yml).
// Rewe, Edeka, Netto und Go Asia blocken automatische Abrufe, das wird hier bewusst nicht umgangen.
import { readFile, writeFile } from 'node:fs/promises';

const ZIEL = new URL('../data/angebote.json', import.meta.url);
const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
const tag = sek => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date(sek * 1000));

const hole = async url => {
  const r = await fetch(url, { headers: { 'user-agent': 'Kasama/1.0 (private Einkaufsliste)', 'accept-language': 'de' }, signal: AbortSignal.timeout(40000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
};
const ENT = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', shy: '' };
const text = (s, max = 90) => String(s ?? '').replace(/&(\w+);/g, (m, e) => ENT[e] ?? m).replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const zahl = s => { const n = parseFloat(String(s ?? '').replace(',', '.')); return n > 0 && n < 10000 ? Math.round(n * 100) / 100 : null; };

async function aldi() {
  const html = await hole('https://www.aldi-nord.de/angebote.html');
  let api = JSON.parse(html.match(/__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)[1]).props.pageProps.apiData;
  if (typeof api === 'string') api = JSON.parse(api);
  const karte = Object.assign({}, ...api.filter(([n]) => n === 'OFFER_GET').map(([, v]) => v.res?.algoliaDataMap || {}));
  return Object.values(karte).flatMap(p => (p.promotionPrices?.length ? p.promotionPrices : [p.currentPrice]).filter(Boolean).map(c => ({
    laden: 'laden-aldi', marke: text(p.brandName, 40), titel: text(p.name), menge: text(p.salesUnit, 40),
    preis: zahl(c.priceValue), vorher: zahl(c.strikePrice?.strikePriceValue),
    liter: zahl(c.basePrice?.find(b => /^(l|liter)\b/i.test(b.basePriceScale || ''))?.basePriceValue),
    von: c.validFromLocalDate || (c.validFrom ? tag(c.validFrom) : null), bis: c.validUntilLocalDate || (c.validUntil ? tag(c.validUntil) : null),
  })));
}

async function penny() {
  const html = await hole('https://www.penny.de/angebote');
  const raus = new Map();
  for (const [, roh] of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) {
    let g; try { g = JSON.parse(roh)['@graph'] || []; } catch { continue; }
    for (const liste of g) for (const { item: p } of liste.itemListElement || []) {
      const o = p?.offers; if (!o) continue;
      raus.set(p['@id'], { laden: 'laden-penny', marke: '', titel: text(p.name), menge: text((p.description || '').replace(/\s*\(.*/, ''), 40),
        preis: zahl(o.price), vorher: null, liter: zahl((p.description || '').match(/\b1 l = ([\d.,]+)/)?.[1]),
        von: o.validFrom || null, bis: o.validThrough || null, app: /app/i.test(o.description || '') || undefined });
    }
  }
  return [...raus.values()];
}

async function lidl() {
  const html = await hole('https://www.lidl.de/c/online-prospekte/s10005610');
  const namen = [...new Set([...html.matchAll(/\/l\/prospekte\/(aktionsprospekt-[a-z0-9-]+)\//g)].map(m => m[1]))].slice(0, 4);
  const raus = [];
  for (const n of namen) {
    const f = JSON.parse(await hole(`https://endpoints.leaflets.schwarz/v4/flyer?flyer_identifier=${n}&region_id=0&region_code=0`)).flyer;
    for (const p of Object.values(f.products || {})) {
      // Der Prospekt liefert fast nur Haushaltsware mit Preis; Möbel und Geräte stören hier nur.
      if (!/lebensmittel|bier|wein|getr|drogerie|baby|kind/i.test(p.wonCategoryPrimary || '')) continue;
      const l = text(`${p.title} ${p.description}`, 600).match(/1\s?l\s?=\s?([\d.,]+)/i);
      raus.push({ laden: 'laden-lidl', marke: '', titel: text(p.title), menge: '', preis: zahl(p.price), vorher: null, liter: zahl(l?.[1]), von: f.offerStartDate, bis: f.offerEndDate });
    }
  }
  return raus;
}

const alt = await readFile(ZIEL, 'utf8').then(JSON.parse).catch(() => ({ angebote: [], quellen: {} }));
const angebote = [], quellen = {};
for (const [id, fn] of Object.entries({ 'laden-aldi': aldi, 'laden-penny': penny, 'laden-lidl': lidl })) {
  try {
    const neu = (await fn()).filter(a => a.preis && a.titel && (!a.bis || a.bis >= heute));
    if (!neu.length) throw new Error('keine Angebote gefunden');
    angebote.push(...neu);
    quellen[id] = { ok: true, stand: heute, anzahl: neu.length };
  } catch (e) {
    // Ein Laden darf ausfallen, ohne dass die noch gültigen Angebote verschwinden.
    angebote.push(...alt.angebote.filter(a => a.laden === id && (!a.bis || a.bis >= heute)));
    quellen[id] = { ok: false, stand: alt.quellen?.[id]?.stand || null, anzahl: 0 };
    console.error(`${id}: ${e.message}`);
  }
}
const einmalig = [...new Map(angebote.map(a => [[a.laden, a.marke, a.titel, a.menge, a.preis, a.von].join('|'), a])).values()];
await writeFile(ZIEL, JSON.stringify({ stand: heute, quellen, angebote: einmalig }, null, 0).replaceAll('},{', '},\n{') + '\n');
console.log(einmalig.length, 'Angebote', JSON.stringify(quellen));
if (Object.values(quellen).every(q => !q.ok)) process.exit(1);
