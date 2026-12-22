import * as sp from './speicher.js';
import * as l from './logik.js';
import { KATEGORIEN } from './daten.js';
import { esc, heute, datumKurz, wannText, euro, dauer, ich, name, punkt, icon, wahl, leer, haken, aktion, zettel, hinweis } from './ui.js';
import { melde } from './abgleich.js';

let ansicht = 'liste', sortierung = sp.geraet.get('sortierung', 'tour'), suche = '';
let prospekte = { angebote: [], quellen: {}, stand: null };
export const ladeAngebote = async () => { try { prospekte = await (await fetch('data/angebote.json')).json(); } catch { /* offline ohne Zwischenspeicher */ } };

const laeden = () => sp.alle('laden');
const orte = () => sp.alle('ort').sort((a, b) => (a.reihe ?? 50) - (b.reihe ?? 50));
const ladenName = id => id ? sp.hol('laden', id)?.name || 'Laden' : 'Egal wo';
const kaeufe = () => sp.alle('kauf');
export const offeneArtikel = () => sp.alle('artikel').filter(a => !a.erledigt);
const alleAngebote = () => [...prospekte.angebote, ...sp.alle('preis').map(p => ({ ...p, selbst: true }))];
let merk = new Map(), merkFuer = null;
function angebote(n) {
  const alle = alleAngebote(), k = heute() + alle.length + prospekte.stand;
  if (k !== merkFuer) { merk = new Map(); merkFuer = k; }
  if (!merk.has(n)) merk.set(n, l.angeboteFuer(n, alle, heute()));
  return merk.get(n);
}
const jetzt = a => a.filter(x => !x.von || x.von <= heute());
export const baldLeer = () => {
  const k = kaeufe(), drauf = new Set(offeneArtikel().map(a => a.produkt));
  return sp.alle('produkt').map(p => ({ p, s: l.vorratStatus(p, k, heute()) })).filter(x => x.s?.bald && !drauf.has(x.p.id)).sort((a, b) => a.s.rest - b.s.rest);
};
const leerText = r => r > 1 ? `reicht noch etwa ${r} Tage` : r === 1 ? 'morgen vermutlich leer' : r === 0 ? 'heute vermutlich leer' : 'vermutlich schon leer';
const plan = art => l.planeTouren(art, laeden(), orte(), a => jetzt(angebote(a.name)).map(x => x.laden));

/* ---------- Bausteine ---------- */
const deal = (a, nurLaden = null) => {
  const alle = angebote(a.name); if (!alle.length) return '';
  const b = (nurLaden && jetzt(alle).find(x => x.laden === nurLaden)) || alle[0];
  const spaeter = b.von > heute();
  return `<button class="marker ${spaeter ? 'spaeter' : ''}" data-a="angebote-zu" data-id="${esc(a.name)}">${esc(ladenName(b.laden))} ${euro(b.preis)}${spaeter ? ` ab ${datumKurz(b.von)}` : ''}</button>`;
};
export function artikelZeile(a, { laden = true, imLaden = null } = {}) {
  const d = l.dringlichkeit(a, heute());
  return `<li class="posten ${a.erledigt ? 'fertig' : ''}">${haken('artikel-ab', a.id, Boolean(a.erledigt), `${a.name} gekauft`)}
    <div class="posten-text"><button class="posten-name" data-a="artikel-auf" data-id="${a.id}"><span class="strich">${esc(a.name)}</span>${a.menge ? ` <small>${esc(a.menge)}</small>` : ''}</button>
    ${a.erledigt ? '' : `<div class="klein">${a.wann ? `<span class="${d <= 1 ? 'eilig' : ''}">${wannText(a.wann)}</span>` : ''}${a.wichtig ? '<span class="eilig">wichtig</span>' : ''}${laden ? `<span>${esc(ladenName(a.laden))}</span>` : a.laden ? '' : '<span>egal wo</span>'}${deal(a, imLaden)}</div>`}</div>${punkt(a.von)}</li>`;
}
export const leerKarten = liste => liste.map(({ p, s }) => `<li class="leerbald"><div><b>${esc(p.name)}</b><span>${leerText(s.rest)}, ihr kauft alle ${dauer(s.tage)}</span></div>
  <div class="paar"><button class="knopf" data-a="neu" data-id="${esc(p.id)}">Auf die Liste</button><button class="knopf still" data-a="reicht-noch" data-id="${esc(p.id)}">Reicht noch</button></div></li>`).join('');

/* ---------- Ansichten ---------- */
function knoepfe() {
  const q = l.slug(suche), drauf = new Set(offeneArtikel().map(a => a.produkt)), alle = sp.alle('produkt');
  const treffer = q ? alle.filter(p => l.slug(p.name).includes(q)).slice(0, 12) : l.schnellwahl(alle, kaeufe(), heute(), 40).filter(p => !drauf.has(p.id)).slice(0, drauf.size ? 9 : 14);
  const genau = alle.some(p => l.slug(p.name) === q);
  return `${q && !genau ? `<button class="chip neu" data-a="neu-name">${icon('plus')}${esc(suche)}</button>` : ''}${treffer.map(p => `<button class="chip ${drauf.has(p.id) ? 'drauf' : ''} ${jetzt(angebote(p.name)).length ? 'im-angebot' : ''}" data-a="neu" data-id="${esc(p.id)}">${esc(p.name)}${drauf.has(p.id) ? '<span class="nur-lesen">, steht schon drauf</span>' : ''}</button>`).join('')}`;
}
export const knoepfeNeu = () => { const k = document.getElementById('knoepfe'); if (k) k.innerHTML = knoepfe(); };
export const sucheSetzen = s => { suche = s; knoepfeNeu(); };

function liste() {
  const offen = offeneArtikel(), bald = baldLeer();
  const fertig = sp.alle('artikel').filter(a => a.erledigt === heute());
  let koerper;
  if (!offen.length) koerper = leer('Die Liste ist leer. Tipp oben an, was ihr braucht.');
  else if (sortierung === 'tour') {
    const { touren, rest } = plan(offen);
    koerper = touren.map((t, i) => `<section class="tour"><header><h2>${icon('ort')}${esc(t.name)}</h2><p>${t.laeden.length > 1 ? `${t.anzahl} Sachen in ${t.laeden.length} Läden, eine Fahrt` : t.anzahl === 1 ? '1 Sache' : `${t.anzahl} Sachen`}</p></header>
      ${t.laeden.map(x => `<h3>${esc(x.laden.name)}</h3><ul>${x.artikel.sort(l.nachDringlichkeit(heute())).map(a => artikelZeile(a, { laden: false, imLaden: x.laden.id })).join('')}</ul>`).join('')}</section>`).join('')
      + (rest.length ? `<section class="tour"><header><h2>Ohne passenden Laden</h2></header><ul>${rest.map(a => artikelZeile(a)).join('')}</ul></section>` : '');
  } else {
    const s = [...offen].sort(l.nachDringlichkeit(heute()));
    koerper = l.STUFEN.map((t, i) => { const g = s.filter(a => l.dringlichkeit(a, heute()) === i); return g.length ? `<section class="stufe stufe-${i}"><h2>${t}</h2><ul>${g.map(a => artikelZeile(a)).join('')}</ul></section>` : ''; }).join('');
  }
  return `<div class="schreibzeile"><input id="suche" type="search" enterkeyhint="done" autocomplete="off" placeholder="Was fehlt?" aria-label="Produkt suchen oder neu aufschreiben" value="${esc(suche)}"></div>
    <div class="chips" id="knoepfe">${knoepfe()}</div>
    ${bald.length ? `<section class="klebezettel"><h2>Wird bald leer</h2><ul>${leerKarten(bald)}</ul></section>` : ''}
    ${offen.length ? `<div class="umschalter" role="group" aria-label="Liste ordnen"><button data-a="sortieren" data-id="tour" aria-pressed="${sortierung === 'tour'}">Nach Tour</button><button data-a="sortieren" data-id="prio" aria-pressed="${sortierung === 'prio'}">Nach Dringlichkeit</button></div>` : ''}
    ${koerper}${fertig.length ? `<section class="erledigt"><h2>Heute gekauft</h2><ul>${fertig.map(a => artikelZeile(a)).join('')}</ul></section>` : ''}`;
}

const angebotZeile = a => `<li class="angebot"><div><b>${esc([a.marke, a.titel].filter(Boolean).join(' '))}</b><span>${esc([a.menge, a.liter ? euro(a.liter) + ' je Liter' : ''].filter(Boolean).join(', '))}</span></div>
  <div class="preis"><mark class="${a.von > heute() ? 'spaeter' : ''}">${euro(a.preis)}</mark>${a.vorher ? `<s>${euro(a.vorher)}</s>` : ''}<span>${esc(ladenName(a.laden))}${a.app ? ', nur mit App' : ''}</span><span>${a.von > heute() ? `ab ${datumKurz(a.von)}` : a.bis ? `bis ${datumKurz(a.bis)}` : ''}</span></div>
  ${a.selbst ? `<button class="rund" data-a="preis-weg" data-id="${a.id}" aria-label="Preis löschen">${icon('zu')}</button>` : ''}</li>`;

export function colaKarte(kurz = false) {
  const v = l.limoVergleich(alleAngebote(), heute()), da = v.filter(x => x.angebote.length);
  const max = Math.max(1, ...da.map(x => x.angebote[0].liter));
  const min = Math.min(...da.filter(x => !(x.angebote[0].von > heute())).map(x => x.angebote[0].liter));
  if (kurz && !da.length) return '';
  return `<section class="cola"><header><h2>Cola & Co. am günstigsten</h2><p>Preis je Liter</p></header><ul>${v.map(x => {
    const a = x.angebote[0];
    if (!a) return kurz ? '' : `<li class="ohne"><b>${x.name}</b><span>gerade kein Angebot gefunden</span></li>`;
    return `<li><button data-a="limo" data-id="${x.id}"><b>${x.name}</b><i style="--b:${Math.round(a.liter / max * 100)}%;--f:${x.farbe}"></i><span class="wo">${a.liter === min ? `<mark>${euro(a.liter)}</mark>` : euro(a.liter)} <strong>${esc(ladenName(a.laden))}</strong></span><small>${esc(a.menge || '')} für ${euro(a.preis)}, ${a.von > heute() ? `ab ${datumKurz(a.von)}` : a.bis ? `bis ${datumKurz(a.bis)}` : ''}${a.app ? ', nur mit App' : ''}</small></button></li>`;
  }).join('')}</ul>${kurz ? '' : `<button class="knopf" data-a="preis-neu">${icon('stift')}Gesehenen Preis eintragen</button>`}</section>`;
}
function angebotSeite() {
  const drauf = offeneArtikel().map(a => ({ a, t: angebote(a.name) })).filter(x => x.t.length && !l.LIMOS.some(m => m.nur.test(l.slug(x.a.name))));
  const gewohnt = l.schnellwahl(sp.alle('produkt'), kaeufe(), heute(), 40).filter(p => !offeneArtikel().some(a => a.produkt === p.id) && angebote(p.name).length && p.id !== 'p-cola');
  const q = prospekte.quellen, auto = laeden().filter(x => q[x.id]?.ok), hand = laeden().filter(x => /^https:\/\//.test(x.prospekt || '') && !q[x.id]?.ok);
  return `${colaKarte()}
    ${drauf.length ? `<section><h2>Steht auf eurer Liste</h2>${drauf.map(x => `<h3>${esc(x.a.name)}</h3><ul>${x.t.slice(0, 4).map(angebotZeile).join('')}</ul>`).join('')}</section>` : ''}
    ${gewohnt.length ? `<section><h2>Kauft ihr sonst auch</h2>${gewohnt.map(p => `<h3>${esc(p.name)} <button class="textknopf" data-a="neu" data-id="${esc(p.id)}">Auf die Liste</button></h3><ul>${angebote(p.name).slice(0, 3).map(angebotZeile).join('')}</ul>`).join('')}</section>` : ''}
    <section class="quellen"><h2>Prospekte</h2><p>Automatisch abgeglichen: ${auto.map(x => `${esc(x.name)} (${q[x.id].anzahl})`).join(', ') || 'noch nichts'}. ${prospekte.stand ? `Stand ${datumKurz(prospekte.stand)}` : ''}</p>
    <p>Bei Lidl fehlen die Lebensmittel, weil sie im Prospekt nur als Bild stehen. Diese Prospekte schaust du selbst durch:</p>
    <p class="chips">${[...laeden().filter(x => x.id === 'laden-lidl'), ...hand.filter(x => x.id !== 'laden-lidl')].map(x => `<a class="chip" href="${esc(x.prospekt)}" target="_blank" rel="noopener noreferrer">${esc(x.name)}${icon('extern')}</a>`).join('')}</p></section>`;
}

function vorratSeite() {
  const k = kaeufe(), alle = sp.alle('produkt').map(p => ({ p, s: l.vorratStatus(p, k, heute()) })).filter(x => x.s)
    .sort((a, b) => (a.s.rest ?? 999) - (b.s.rest ?? 999));
  return `<p class="einleitung">Sachen, die ihr täglich benutzt, aber selten kauft. Nach drei Käufen kennt die App euren Abstand.</p>
    <ul class="vorraete">${alle.map(({ p, s }) => `<li><button data-a="vorrat-auf" data-id="${esc(p.id)}"><b>${esc(p.name)} ${p.menge ? `<small>${esc(p.menge)}</small>` : ''}</b>
      <i class="${s.bald ? 'knapp' : ''}" style="--b:${Math.round((s.anteil ?? 0) * 100)}%"></i>
      <span>${s.rest === null ? (s.letzter ? 'Wie lange hält das? Tippen und eintragen' : 'Wann zuletzt gekauft? Tippen und eintragen') : `${leerText(s.rest)}, alle ${dauer(s.tage)} (${s.quelle})`}</span></button></li>`).join('')}</ul>
    <button class="knopf" data-a="vorrat-auf" data-id="">${icon('plus')}Vorrat anlegen</button>`;
}

function ladenSeite() {
  const alle = laeden();
  const gruppe = (titel, id, ls) => `<section class="ort"><header><h2>${icon('ort')}${esc(titel)}</h2>${id ? `<button class="textknopf" data-a="ort-auf" data-id="${esc(id)}">Umbenennen</button>` : ''}</header><p class="chips">${ls.map(x => `<button class="chip" data-a="laden-auf" data-id="${esc(x.id)}">${esc(x.name)}</button>`).join('') || 'Noch kein Laden hier.'}</p></section>`;
  const ohne = alle.filter(x => !x.orte.some(o => sp.hol('ort', o)));
  return `<p class="einleitung">Läden am selben Ort landen in einer Tour.</p>${orte().map(o => gruppe(o.name, o.id, alle.filter(x => x.orte.includes(o.id)))).join('')}${ohne.length ? gruppe('Einzeln', '', ohne) : ''}
    <div class="paar"><button class="knopf" data-a="laden-auf" data-id="">${icon('plus')}Laden</button><button class="knopf" data-a="ort-auf" data-id="">${icon('plus')}Ort</button></div>`;
}

const SEITEN = { liste: ['Liste', liste], angebote: ['Angebote', angebotSeite], vorrat: ['Vorrat', vorratSeite], laeden: ['Läden', ladenSeite] };
export const einkauf = () => `<h1>Einkauf</h1><div class="unterreiter" role="group" aria-label="Einkauf">${Object.entries(SEITEN).map(([k, [t]]) => `<button data-a="ansicht" data-id="${k}" aria-pressed="${k === ansicht}">${t}</button>`).join('')}</div>${SEITEN[ansicht][1]()}`;

/* ---------- Aktionen ---------- */
let zeichne = () => {};
export const verbinde = f => { zeichne = f; };
aktion('ansicht', el => { ansicht = el.dataset.id; zeichne(); });
aktion('sortieren', el => { sortierung = el.dataset.id; sp.geraet.set('sortierung', sortierung); zeichne(); });

const ladenWahl = p => {
  // Zuerst eure Stammläden (passende vorn), der Rest liegt hinter "Weitere".
  const passt = x => x.sortiment.includes(p.kat), haupt = laeden().filter(x => x.haupt);
  const vorn = laeden().filter(x => x.haupt || x.id === p.laden || (passt(x) && !haupt.some(passt))).sort((x, y) => passt(y) - passt(x));
  const mehr = laeden().filter(x => !vorn.includes(x));
  return wahl('laden', [['', 'Egal wo'], ...vorn.map(x => [x.id, x.name]), ...mehr.map(x => [x.id, x.name, 'mehr'])], p.laden || '')
    .replace(/<\/div>$/, mehr.length ? '<button type="button" class="textknopf" data-a="mehr-laeden">Weitere</button></div>' : '</div>');
};
aktion('mehr-laeden', el => { el.closest('.wahl').classList.add('alle'); el.remove(); });
function tourHinweis(p, laden) {
  const andere = offeneArtikel().filter(a => a.produkt !== p.id);
  if (!andere.length) return '';
  const { touren } = plan([...andere, { name: p.name, kat: p.kat, laden: laden || null, probe: true }]);
  const t = touren.find(t => t.laeden.some(x => x.artikel.some(a => a.probe)));
  if (!t || t.anzahl < 2) return '';
  const mit = t.laeden.flatMap(x => x.artikel.filter(a => !a.probe).map(a => `${a.name} (${x.laden.name})`));
  return `${icon('ort')}<span>Passt zu ${esc(t.name)}: dort holt ihr auch ${esc(mit.slice(0, 3).join(', '))}${mit.length > 3 ? ` und ${mit.length - 3} mehr` : ''}.</span>`;
}

function artikelZettel(p, a = null) {
  const h = heute(), sa = l.naechsterSamstag(h), fest = [h, l.plusTage(h, 1), sa];
  const wann = a?.wann || '', eigen = wann && !fest.includes(wann);
  const tage = [['', 'Hat Zeit'], [h, 'Heute'], [l.plusTage(h, 1), 'Morgen']];
  if (!tage.some(t => t[0] === sa)) tage.push([sa, 'Samstag']);
  tage.push(['datum', 'Anderer Tag']);
  zettel({
    titel: p.name || 'Aufschreiben', knopf: a ? 'Speichern' : 'Auf die Liste', loeschen: Boolean(a),
    inhalt: `<div class="gruppe" role="group"><span class="legende">Wo?</span>${ladenWahl({ ...p, laden: a ? a.laden : p.laden })}</div><p class="tipp" id="tourtipp"></p>
      <div class="gruppe" role="group"><span class="legende">Bis wann?</span>${wahl('wann', tage, eigen ? 'datum' : wann)}<input type="date" name="datum" aria-label="Datum" value="${eigen ? wann : ''}" min="${h}"></div>
      <div class="zwei"><label class="feld"><span>Menge</span><input name="menge" maxlength="40" placeholder="z. B. 2 kg" value="${esc(a?.menge ?? p.menge ?? '')}"></label>
      <label class="feld"><span>Sorte</span><select name="kat">${Object.entries(KATEGORIEN).map(([k, t]) => `<option value="${k}" ${k === p.kat ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <label class="schalter"><input type="checkbox" name="wichtig" value="1" ${a?.wichtig ? 'checked' : ''}><span>Wichtig, nach oben damit</span></label>`,
    geaendert: f => {
      f.elements.datum.hidden = f.elements.wann.value !== 'datum'; f.elements.datum.required = !f.elements.datum.hidden;
      f.querySelector('#tourtipp').innerHTML = tourHinweis({ ...p, kat: f.elements.kat.value }, f.elements.laden.value);
    },
    speichern: (w, weg) => {
      if (weg) { const alt = sp.loesche('artikel', a.id); hinweis(`${a.name} ist von der Liste`, () => sp.setze('artikel', alt)); return; }
      const bis = w.wann === 'datum' ? w.datum : w.wann, laden = w.laden || null;
      // Neues Produkt bei dm gewählt, Sorte aber nicht angepasst? Dann zählt, was der Laden führt.
      const im = laden && sp.hol('laden', laden)?.sortiment;
      if (im?.length && !sp.hol('produkt', p.id) && w.kat === p.kat && !im.includes(w.kat)) w.kat = im[0];
      const { id, ...rest } = sp.hol('produkt', p.id) || p;
      sp.setze('produkt', { ...rest, laden, kat: w.kat, menge: w.menge }, p.id);
      // Gleiches Produkt doppelt? Dann den vorhandenen Eintrag anpassen.
      const da = a || offeneArtikel().find(x => x.produkt === p.id);
      const neu = { ...da, produkt: p.id, name: p.name, kat: w.kat, laden, menge: w.menge, wann: bis || null, wichtig: Boolean(w.wichtig), von: da?.von || ich(), erledigt: null };
      const aid = sp.setze('artikel', neu, da?.id);
      suche = ''; zeichne();
      hinweis(da ? `${p.name} geändert` : `${p.name} steht auf der Liste`);
      const eilig = bis && bis <= h;
      if (!da || neu.wann !== da.wann || neu.laden !== da.laden || neu.wichtig !== da.wichtig) melde({
        titel: eilig ? `Heute noch: ${p.name}` : `${name(ich())}: ${p.name}`,
        text: [w.menge, laden ? ladenName(laden) : 'egal wo', bis && !eilig ? `bis ${wannText(bis)}` : '', w.wichtig ? 'wichtig' : ''].filter(Boolean).join(', '),
        dringend: Boolean(eilig), tag: aid, tab: 'einkauf' });
    },
  });
}
aktion('neu', el => { const p = sp.hol('produkt', el.dataset.id); if (p) artikelZettel(p, offeneArtikel().find(a => a.produkt === p.id) || null); });
export function neuAusSuche() {
  const n = suche.trim().slice(0, 60); if (!n) return;
  const id = 'p-' + (l.slug(n) || sp.neueId()), da = sp.hol('produkt', id);
  const limo = l.LIMOS.some(m => m.nur.test(l.slug(n)));
  artikelZettel(da || { id, name: n[0].toUpperCase() + n.slice(1), kat: limo ? 'getraenke' : 'lebensmittel', laden: null });
}
aktion('neu-name', neuAusSuche);
aktion('artikel-auf', el => { const a = sp.hol('artikel', el.dataset.id); if (a) artikelZettel(sp.hol('produkt', a.produkt) || { id: a.produkt, name: a.name, kat: a.kat }, a); });
aktion('artikel-ab', el => {
  const a = sp.hol('artikel', el.dataset.id); if (!a) return;
  const kid = 'kauf-' + a.id;
  if (a.erledigt) { sp.loesche('kauf', kid); sp.aendere('artikel', a.id, { erledigt: null }); return; }
  sp.setze('kauf', { produkt: a.produkt, datum: heute(), menge: a.menge || '' }, kid);
  sp.aendere('artikel', a.id, { erledigt: heute() });
  hinweis(`${a.name} gekauft`, () => { sp.loesche('kauf', kid); sp.aendere('artikel', a.id, { erledigt: null }); });
});
aktion('reicht-noch', el => { sp.aendere('produkt', el.dataset.id, { pauseBis: l.plusTage(heute(), 7) }); hinweis('Alles klar, ich frage in einer Woche wieder'); });

aktion('angebote-zu', el => zettel({ titel: `${el.dataset.id} im Angebot`, knopf: '', inhalt: `<ul>${angebote(el.dataset.id).slice(0, 10).map(angebotZeile).join('')}</ul>` }));
aktion('limo', el => { const x = l.limoVergleich(alleAngebote(), heute()).find(v => v.id === el.dataset.id);
  zettel({ titel: x.name, knopf: 'Auf die Liste', inhalt: `<ul>${x.angebote.slice(0, 10).map(angebotZeile).join('')}</ul>`, speichern: () => {
    const id = 'p-' + l.slug(x.id === 'cola' ? 'cola' : x.name); const p = sp.hol('produkt', id) || { id, name: x.name, kat: 'getraenke' };
    artikelZettel({ ...p, laden: x.angebote[0].laden }, offeneArtikel().find(a => a.produkt === id) || null); return false; } }); });
aktion('preis-neu', () => zettel({
  titel: 'Preis eintragen',
  inhalt: `<label class="feld"><span>Was?</span><input name="titel" list="limos" required maxlength="60" autofocus><datalist id="limos">${l.LIMOS.map(x => `<option value="${x.name}">`).join('')}</datalist></label>
    <div class="gruppe" role="group"><span class="legende">Wo?</span>${wahl('laden', laeden().filter(x => x.sortiment.includes('getraenke')).map(x => [x.id, x.name]), 'laden-lidl')}</div>
    <div class="zwei"><label class="feld"><span>Preis in €</span><input name="preis" inputmode="decimal" required placeholder="0,99"></label><label class="feld"><span>Liter zusammen</span><input name="menge" inputmode="decimal" placeholder="1,5"></label></div>
    <label class="feld"><span>Gilt bis</span><input type="date" name="bis" required min="${heute()}" value="${l.naechsterSamstag(heute())}"></label>`,
  speichern: w => {
    const zahl = s => parseFloat(s.replace(',', '.')), preis = zahl(w.preis), liter = zahl(w.menge || '');
    if (!(preis > 0)) throw new Error('Der Preis braucht eine Zahl, zum Beispiel 0,99.');
    if (l.LIMOS.some(m => m.nur.test(l.slug(w.titel))) && !(liter > 0)) throw new Error('Für den Vergleich fehlt noch die Literzahl.');
    sp.setze('preis', { titel: l.LIMOS.find(m => m.nur.test(l.slug(w.titel)))?.name || w.titel, laden: w.laden, preis, menge: liter > 0 ? `${w.menge} l` : '', liter: liter > 0 ? Math.round(preis / liter * 100) / 100 : null, von: null, bis: w.bis });
    hinweis('Preis eingetragen');
  } }));
aktion('preis-weg', el => { const alt = sp.loesche('preis', el.dataset.id); el.closest('li').remove(); if (alt) hinweis('Preis gelöscht', () => sp.setze('preis', alt)); });

aktion('vorrat-auf', el => {
  const p = sp.hol('produkt', el.dataset.id), k = p ? kaeufe().filter(x => x.produkt === p.id).sort((a, b) => b.datum.localeCompare(a.datum)) : [];
  const t = p?.intervall, [zahl, einheit] = !t ? ['', 'w'] : t % 30 === 0 ? [t / 30, 'm'] : t % 7 === 0 ? [t / 7, 'w'] : [t, 't'];
  zettel({
    titel: p ? p.name : 'Vorrat anlegen', loeschen: false,
    inhalt: `${p ? '' : '<label class="feld"><span>Was?</span><input name="name" required maxlength="60" autofocus placeholder="z. B. Spülmittel"></label>'}
      <label class="feld"><span>Übliche Menge</span><input name="menge" maxlength="40" placeholder="z. B. 18 kg" value="${esc(p?.menge || '')}"></label>
      <div class="gruppe" role="group"><span class="legende">Hält ungefähr</span><div class="zwei"><input name="zahl" type="number" min="1" max="365" inputmode="numeric" aria-label="Anzahl" value="${zahl}"><select name="einheit" aria-label="Einheit">${[['t', 'Tage'], ['w', 'Wochen'], ['m', 'Monate']].map(([v, n]) => `<option value="${v}" ${v === einheit ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
      <label class="feld"><span>Gekauft am</span><input type="date" name="gekauft" max="${heute()}"></label>
      <p class="tipp">Weißt du noch ältere Käufe? Trag sie nacheinander ein, dann lernt die App schneller.</p>
      ${k.length ? `<div class="gruppe" role="group"><span class="legende">Bisherige Käufe</span><ul class="kaeufe">${k.slice(0, 12).map(x => `<li>${datumKurz(x.datum)}${x.datum.slice(0, 4)}<button type="button" class="rund" data-a="kauf-weg" data-id="${x.id}" aria-label="Kauf vom ${datumKurz(x.datum)} löschen">${icon('zu')}</button></li>`).join('')}</ul></div>` : ''}
      ${p ? '<label class="schalter"><input type="checkbox" name="aus" value="1"><span>Nicht mehr im Blick behalten</span></label>' : ''}`,
    speichern: w => {
      const id = p?.id || 'p-' + l.slug(w.name), basis = sp.hol('produkt', id) || { name: w.name, kat: 'haushalt', laden: null };
      const tage = w.zahl ? Math.round(+w.zahl * { t: 1, w: 7, m: 30 }[w.einheit]) : null;
      sp.setze('produkt', { ...basis, menge: w.menge, intervall: tage, vorrat: !w.aus, pauseBis: null }, id);
      if (w.gekauft) sp.setze('kauf', { produkt: id, datum: w.gekauft, menge: w.menge }, `kauf-${id}-${w.gekauft}`);
      hinweis('Gespeichert');
    } });
});
aktion('kauf-weg', el => { sp.loesche('kauf', el.dataset.id); el.closest('li').remove(); });

const haeken = (feld, opt, an) => `<div class="wahl">${opt.map(([v, t]) => `<label><input type="checkbox" name="${feld}" value="${esc(v)}" ${an.includes(v) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;
aktion('laden-auf', el => {
  const x = sp.hol('laden', el.dataset.id);
  zettel({ titel: x?.name || 'Neuer Laden', loeschen: Boolean(x),
    inhalt: `<label class="feld"><span>Name</span><input name="name" required maxlength="40" value="${esc(x?.name || '')}"></label>
      <div class="gruppe" role="group"><span class="legende">Wo ist der?</span>${haeken('orte[]', orte().map(o => [o.id, o.name]), x?.orte || [])}</div>
      <div class="gruppe" role="group"><span class="legende">Was gibt es da?</span>${haeken('sortiment[]', Object.entries(KATEGORIEN).filter(([k]) => k !== 'sonstiges'), x?.sortiment || ['lebensmittel'])}</div>`,
    speichern: (w, weg) => {
      if (weg) { sp.loesche('laden', x.id); hinweis(`${x.name} gelöscht`, () => sp.setze('laden', x)); return; }
      sp.setze('laden', { prospekt: '', ...x, name: w.name, orte: w['orte[]'] || [], sortiment: w['sortiment[]'] || [], haupt: x?.haupt ?? true }, x?.id);
    } });
});
aktion('ort-auf', el => {
  const o = sp.hol('ort', el.dataset.id);
  zettel({ titel: o?.name || 'Neuer Ort', loeschen: Boolean(o), inhalt: `<label class="feld"><span>Name</span><input name="name" required maxlength="40" autofocus value="${esc(o?.name || '')}"></label>`,
    speichern: (w, weg) => { if (weg) { sp.loesche('ort', o.id); hinweis(`${o.name} gelöscht`, () => sp.setze('ort', o)); return; } sp.setze('ort', { reihe: 40, ...o, name: w.name }, o?.id); } });
});
