// Reine Rechenlogik ohne Browser. Wird von App, Tests und Erinnerungs-Skript benutzt.
const TAG = 86400000;
const z = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
const utc = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
export const plusTage = (s, n) => new Date(utc(s) + n * TAG).toISOString().slice(0, 10);
export const tageBis = (von, bis) => Math.round((utc(bis) - utc(von)) / TAG);
export const wochentag = s => new Date(utc(s)).getUTCDay();
export const montag = s => plusTage(s, -((wochentag(s) + 6) % 7));
export const naechsterSamstag = s => plusTage(s, (6 - wochentag(s) + 7) % 7);

export const slug = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFD').replace(/[\u0300-\u036f\u00ad]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ---------- Termine ---------- */
export function vorkommen(termin, von, bis) {
  const tage = [];
  const { datum, wiederholung } = termin;
  if (!datum || datum > bis) return tage;
  if (!wiederholung) return datum >= von ? [datum] : [];
  if (wiederholung === 'woche') {
    let t = datum < von ? plusTage(datum, Math.ceil(tageBis(datum, von) / 7) * 7) : datum;
    for (; t <= bis; t = plusTage(t, 7)) tage.push(t);
  } else if (wiederholung === 'jahr') {
    for (let j = +von.slice(0, 4); j <= +bis.slice(0, 4); j++) {
      let t = j + datum.slice(4);
      if (datum.endsWith('02-29') && new Date(Date.UTC(j, 1, 29)).getUTCMonth() !== 1) t = `${j}-02-28`;
      if (t >= von && t <= bis && t >= datum) tage.push(t);
    }
  }
  return tage;
}

/* ---------- Vorrat: lernen, wann etwas leer wird ---------- */
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function intervall(produkt, kaeufe) {
  const tage = [...new Set(kaeufe.filter(k => k.produkt === produkt.id).map(k => k.datum))].sort();
  const luecken = tage.slice(1).map((t, i) => tageBis(tage[i], t));
  const letzter = tage.at(-1) || null;
  // Ab zwei Abständen zählt das Gelernte, vorher das selbst Eingetragene.
  if (luecken.length >= 2) return { tage: Math.round(median(luecken.slice(-5))), quelle: 'gelernt', letzter, anzahl: tage.length };
  if (produkt.intervall) return { tage: produkt.intervall, quelle: 'eingetragen', letzter, anzahl: tage.length };
  if (luecken.length === 1) return { tage: luecken[0], quelle: 'geschätzt', letzter, anzahl: tage.length };
  return { tage: null, quelle: null, letzter, anzahl: tage.length };
}

export function vorratStatus(produkt, kaeufe, heute) {
  const i = intervall(produkt, kaeufe);
  const beobachtet = produkt.vorrat ?? (i.quelle === 'gelernt' && i.tage >= 14);
  if (!beobachtet) return null;
  if (!i.tage || !i.letzter) return { ...i, rest: null, anteil: null, bald: false };
  const leerAm = plusTage(i.letzter, i.tage);
  const rest = tageBis(heute, leerAm);
  const vorwarnung = Math.min(10, Math.max(3, Math.round(i.tage * 0.15)));
  const pausiert = produkt.pauseBis && produkt.pauseBis > heute && produkt.pauseBis > i.letzter;
  return { ...i, leerAm, rest, anteil: Math.max(0, Math.min(1, rest / i.tage)), bald: rest <= vorwarnung && !pausiert };
}

/* ---------- Schnellknöpfe: häufig und kürzlich gekauft zuerst ---------- */
export function schnellwahl(produkte, kaeufe, heute, anzahl = 14) {
  const punkte = new Map();
  for (const k of kaeufe) {
    const alter = Math.max(0, tageBis(k.datum, heute));
    punkte.set(k.produkt, (punkte.get(k.produkt) || 0) + Math.pow(0.5, alter / 45));
  }
  return produkte
    .map((p, i) => ({ p, n: (punkte.get(p.id) || 0) + (p.start ? 0.1 - i / 1000 : 0) }))
    .filter(x => x.n > 0.01).sort((a, b) => b.n - a.n).slice(0, anzahl).map(x => x.p);
}

/* ---------- Dringlichkeit ---------- */
export function dringlichkeit(a, heute) {
  const tage = a.wann ? tageBis(heute, a.wann) : null;
  if (tage !== null && tage <= 0) return 0;
  if (tage === 1) return 1;
  if (a.wichtig) return 2;
  if (tage !== null && tage <= 7) return 3;
  return 4;
}
export const STUFEN = ['Heute noch', 'Bis morgen', 'Wichtig', 'Diese Woche', 'Hat Zeit'];
export const nachDringlichkeit = heute => (a, b) =>
  dringlichkeit(a, heute) - dringlichkeit(b, heute) || (a.wann || '9').localeCompare(b.wann || '9') || a.name.localeCompare(b.name, 'de');

/* ---------- Touren: möglichst viel an möglichst wenigen Orten ---------- */
const fuehrt = (laden, kat) => !kat || kat === 'sonstiges' || laden.sortiment.includes(kat);

export function planeTouren(artikel, laeden, orte, angebotLaden = () => []) {
  const ziele = orte.map(o => ({ id: o.id, name: o.name, reihe: o.reihe ?? 50, laeden: laeden.filter(l => l.orte.includes(o.id)) })).filter(z => z.laeden.length);
  for (const l of laeden) if (!l.orte.some(id => orte.some(o => o.id === id))) ziele.push({ id: l.id, name: l.name, reihe: 90, laeden: [l] });
  let offen = [...artikel];
  const touren = [];
  const passt = (z, a) => a.laden ? z.laeden.some(l => l.id === a.laden) : z.laeden.some(l => fuehrt(l, a.kat));
  while (offen.length) {
    const wahl = ziele.map(z => ({ z, dabei: offen.filter(a => passt(z, a)) }))
      .filter(x => x.dabei.length)
      // Bei Gleichstand gewinnt der Ort mit mehr passenden Angeboten, dann der nähere.
      .map(x => ({ ...x, deals: x.dabei.filter(a => !a.laden && angebotLaden(a).some(id => x.z.laeden.some(l => l.id === id))).length }))
      .sort((a, b) => b.dabei.length - a.dabei.length || b.deals - a.deals || a.z.reihe - b.z.reihe)[0];
    if (!wahl) break;
    const jeLaden = new Map();
    const lege = (l, a) => jeLaden.set(l.id, [...(jeLaden.get(l.id) || []), a]);
    for (const a of wahl.dabei.filter(a => a.laden)) lege(wahl.z.laeden.find(l => l.id === a.laden), a);
    for (const a of wahl.dabei.filter(a => !a.laden)) {
      const moeglich = wahl.z.laeden.filter(l => fuehrt(l, a.kat));
      const deal = angebotLaden(a).map(id => moeglich.find(l => l.id === id)).find(Boolean);
      lege(deal || moeglich.find(l => jeLaden.has(l.id)) || moeglich[0], a);
    }
    touren.push({ id: wahl.z.id, name: wahl.z.name, anzahl: wahl.dabei.length,
      laeden: wahl.z.laeden.filter(l => jeLaden.has(l.id)).map(l => ({ laden: l, artikel: jeLaden.get(l.id) })) });
    offen = offen.filter(a => !wahl.dabei.includes(a));
  }
  return { touren, rest: offen };
}

/* ---------- Angebote ---------- */
const FALLEN = { reis: /preis|kreis|milchreis|reiswaffel/, eier: /(fr|g|l|f|dr)eier|likoer/, butter: /erdnussbutter|peanut|buttermilch|kraeuterbutter/, tomaten: /automat/,
  milch: /kokosmilch|sonnenmilch|koerpermilch|buttermilch|muellermilch|schokolade|duese|kaffee/, brot: /knaeckebrot/ };
const stamm = w => w.length > 4 ? w.replace(/(en|n|s)$/, '') : w;

export function passtZuAngebot(name, angebot) {
  const limo = LIMOS.find(l => l.nur.test(slug(name)));
  const titel = slug(`${angebot.marke || ''} ${angebot.titel}`);
  if (limo) return limo.muster.test(titel);
  const woerter = titel.split('-').map(stamm);
  const falle = FALLEN[slug(name)];
  // Deutsche Komposita: "Speisezwiebeln" endet auf "Zwiebeln", "Reisewaschmittel" passt dagegen nicht zu "Reis".
  return slug(name).split('-').filter(w => w.length > 2).map(stamm)
    .every((w, _, alle) => alle.length && woerter.some(t => (t === w || (w.length > 3 && t.endsWith(w)))))
    && slug(name).length > 2 && !falle?.test(titel);
}
const gilt = (a, heute) => (!a.bis || a.bis >= heute) && (!a.von || a.von <= plusTage(heute, 7));
export const angeboteFuer = (name, angebote, heute) => angebote
  .filter(a => a.preis && gilt(a, heute) && passtZuAngebot(name, a))
  .sort((a, b) => (a.von > heute) - (b.von > heute) || (a.liter ?? a.preis) - (b.liter ?? b.preis));

export const LIMOS = [
  { id: 'cola', name: 'Coca-Cola', nur: /^(coca-)?cola(-(zero|light))?$/, muster: /coca-cola/, farbe: '#F7B3AE' },
  { id: 'fanta', name: 'Fanta', nur: /^fanta$/, muster: /(^|-)fanta(-|$)/, farbe: '#FFC98F' },
  { id: 'mezzo', name: 'Mezzo Mix', nur: /^mezzo(-?mix)?$/, muster: /mezzo-?mix/, farbe: '#F6D77A' },
  { id: 'sprite', name: 'Sprite', nur: /^sprite$/, muster: /(^|-)sprite(-|$)/, farbe: '#B9E3B0' },
  { id: 'pepsi', name: 'Pepsi', nur: /^pepsi(-(max|zero))?$/, muster: /(^|-)pepsi(-|$)/, farbe: '#ABCDF3' },
];
export function limoVergleich(angebote, heute) {
  return LIMOS.map(l => ({ ...l, angebote: angebote
    .filter(a => a.liter && gilt(a, heute) && l.muster.test(slug(`${a.marke || ''} ${a.titel}`)))
    .sort((a, b) => (a.von > heute) - (b.von > heute) || a.liter - b.liter) }));
}
