import * as sp from './speicher.js';
import * as l from './logik.js';
import { KATEGORIEN, REGALE, PRODUKTE } from './daten.js';
import { esc, heute, datumKurz, wannText, euro, dauer, ich, name, punkt, icon, wahl, leer, haken, aktion, zettel, hinweis } from './ui.js';
import { melde, vergiss } from './abgleich.js';

let ansicht = 'liste', sortierung = sp.geraet.get('sortierung', 'tour');

const laeden = () => sp.alle('laden');
const orte = () => sp.alle('ort').sort((a, b) => (a.reihe ?? 50) - (b.reihe ?? 50));
const ladenName = id => id ? sp.hol('laden', id)?.name || 'Laden' : 'Egal wo';
const kaeufe = () => sp.alle('kauf');
export const offeneArtikel = () => sp.alle('artikel').filter(a => !a.erledigt);
const preise = () => sp.alle('preis').filter(p => !p.bis || p.bis >= heute());
const angebote = n => l.angeboteFuer(n, preise(), heute());
export const baldLeer = () => {
  const k = kaeufe(), drauf = new Set(offeneArtikel().map(a => a.produkt));
  return sp.alle('produkt').map(p => ({ p, s: l.vorratStatus(p, k, heute()) })).filter(x => x.s?.bald && !drauf.has(x.p.id)).sort((a, b) => a.s.rest - b.s.rest);
};
const leerText = r => r > 1 ? `reicht noch etwa ${r} Tage` : r === 1 ? 'morgen vermutlich leer' : r === 0 ? 'heute vermutlich leer' : 'vermutlich schon leer';
const plan = art => l.planeTouren(art, laeden(), orte(), a => angebote(a.name).map(x => x.laden));

/* ---------- Bausteine ---------- */
const deal = (a, nurLaden = null) => {
  const alle = angebote(a.name); if (!alle.length) return '';
  const b = alle.find(x => x.laden === nurLaden) || alle[0];
  return `<button class="marker" data-a="angebote-zu" data-id="${esc(a.name)}">${esc(ladenName(b.laden))} ${euro(b.preis)}</button>`;
};
export function artikelZeile(a, { laden = true, imLaden = null, egal = true } = {}) {
  const d = l.dringlichkeit(a, heute());
  return `<li class="posten ${a.erledigt ? 'fertig' : ''}" data-wisch="${esc(a.id)}">${haken('artikel-ab', a.id, Boolean(a.erledigt), `${a.name} gekauft`)}
    <div class="posten-text"><button class="posten-name" data-a="artikel-auf" data-id="${a.id}"><span class="strich">${esc(a.name)}</span>${a.marke || a.menge ? ` <small>${esc([a.marke, a.menge].filter(Boolean).join(', '))}</small>` : ''}</button>
    ${a.erledigt ? '' : `<div class="klein">${a.wann ? `<span class="${d <= 1 ? 'eilig' : ''}">${wannText(a.wann)}</span>` : ''}${a.wichtig ? '<span class="eilig">wichtig</span>' : ''}${a.laden ? (laden ? `<span>${esc(ladenName(a.laden))}</span>` : '') : egal ? '<span>egal wo</span>' : ''}${deal(a, imLaden)}</div>`}</div>${punkt(a.von)}</li>`;
}
export const leerKarten = liste => liste.map(({ p, s }) => `<li class="leerbald"><div><b>${esc(p.name)}</b><span>${leerText(s.rest)}, ihr kauft alle ${dauer(s.tage)}</span></div>
  <div class="paar"><button class="knopf" data-a="neu" data-id="${esc(p.id)}">Auf die Liste</button><button class="knopf still" data-a="reicht-noch" data-id="${esc(p.id)}">Reicht noch</button></div></li>`).join('');

/* ---------- Ansichten ---------- */
// Einen Ort zeigen wir nur, wenn etwas wirklich von dort kommen muss. Alles andere bleibt "egal wo".
const markt = new Set(['lebensmittel', 'getraenke', 'haushalt', 'drogerie', 'sonstiges']);
const mussHin = a => Boolean(a.laden) || (a.kat && !markt.has(a.kat));
function touren(art) {
  const p = plan(art), istFest = t => t.laeden.some(x => x.artikel.some(mussHin));
  return { fest: p.touren.filter(istFest), egal: p.touren.filter(t => !istFest(t)).flatMap(t => t.laeden.flatMap(x => x.artikel)), rest: p.rest };
}
function liste() {
  const offen = offeneArtikel(), bald = baldLeer();
  const fertig = sp.alle('artikel').filter(a => a.erledigt === heute());
  const { fest, egal, rest } = touren(offen), stufen = new Set(offen.map(a => l.dringlichkeit(a, heute())));
  // Umschalten lohnt nur, wenn beide Ansichten wirklich etwas anderes zeigen.
  const beides = offen.length > 1 && fest.length > 0 && stufen.size > 1, nachTour = beides ? sortierung === 'tour' : fest.length > 0 || stufen.size < 2;
  const zeilen = (as, o) => `<ul>${as.sort(l.nachDringlichkeit(heute())).map(a => artikelZeile(a, o)).join('')}</ul>`;
  let koerper = '';
  if (!offen.length) koerper = fertig.length ? '' : leer('Die Liste ist leer.');
  else if (nachTour) {
    koerper = (egal.length ? `<section>${fest.length || rest.length ? '<h2>Egal wo</h2>' : ''}${zeilen(egal, { laden: false, egal: false })}</section>` : '')
      + fest.map(t => `<section class="tour"><header><h2>${icon('ort')}${esc(t.name)}</h2>${t.laeden.length > 1 ? `<p>${t.anzahl} Sachen in ${t.laeden.length} Läden, eine Fahrt</p>` : ''}</header>
      ${t.laeden.map(x => `<h3>${esc(x.laden.name)}</h3>${zeilen(x.artikel, { laden: false, imLaden: x.laden.id })}`).join('')}</section>`).join('')
      + (rest.length ? `<section class="tour"><header><h2>Ohne passenden Laden</h2></header>${zeilen(rest)}</section>` : '');
  } else koerper = l.STUFEN.map((t, i) => { const g = offen.filter(a => l.dringlichkeit(a, heute()) === i); return g.length ? `<section class="stufe stufe-${i}"><h2>${t}</h2>${zeilen(g, { egal: false })}</section>` : ''; }).join('');
  return `<button class="knopf stark dazu" data-a="auswahl">${icon('plus')}Hinzufügen</button>
    ${beides ? `<div class="umschalter" role="group" aria-label="Liste ordnen"><button data-a="sortieren" data-id="tour" aria-pressed="${nachTour}">Nach Laden</button><button data-a="sortieren" data-id="prio" aria-pressed="${!nachTour}">Nach Dringlichkeit</button></div>` : ''}
    ${koerper}${bald.length ? `<section class="klebezettel"><h2>Wird bald leer</h2><ul>${leerKarten(bald)}</ul></section>` : ''}${fertig.length ? `<section class="erledigt"><h2>Heute gekauft</h2><ul>${fertig.map(a => artikelZeile(a)).join('')}</ul></section>` : ''}`;
}

const preisZeile = a => `<li class="angebot"><div><b>${esc(a.titel)}</b><span>${esc([a.menge, a.liter ? euro(a.liter) + ' je Liter' : ''].filter(Boolean).join(', '))}</span></div>
  <div class="preis"><mark>${euro(a.preis)}</mark><span>${esc(ladenName(a.laden))}</span><span>${a.bis ? `bis ${datumKurz(a.bis)}` : ''}</span></div>
  <button class="rund" data-a="preis-weg" data-id="${a.id}" aria-label="Preis löschen">${icon('zu')}</button></li>`;
let limoAuf = false;
document.addEventListener('toggle', e => { if (e.target.id === 'limo') limoAuf = e.target.open; }, true);
/* Erscheint erst, wenn es etwas zu vergleichen gibt. */
function limoKarte() {
  const da = l.limoVergleich(preise(), heute()).filter(x => x.angebote.length);
  if (da.reduce((n, x) => n + x.angebote.length, 0) < 2) return '';
  const alle = da.map(x => x.angebote[0].liter), max = Math.max(...alle), min = Math.min(...alle);
  return `<section><details class="limo" id="limo" ${limoAuf ? 'open' : ''}><summary>Softdrinks im Preisvergleich</summary><p>Preis je Liter</p><ul>${da.map(x => {
    const a = x.angebote[0];
    return `<li><button data-a="limo" data-id="${x.id}"><b>${x.name}</b><i style="--b:${Math.round(a.liter / max * 100)}%;--f:${x.farbe}"></i><span class="wo">${a.liter === min ? `<mark>${euro(a.liter)}</mark>` : euro(a.liter)} <strong>${esc(ladenName(a.laden))}</strong></span><small>${esc(a.menge || '')} für ${euro(a.preis)}${a.bis ? `, bis ${datumKurz(a.bis)}` : ''}</small></button></li>`;
  }).join('')}</ul></details></section>`;
}
function preisSeite() {
  const alle = preise().sort((a, b) => a.titel.localeCompare(b.titel, 'de') || a.preis - b.preis), links = laeden().filter(x => /^https:\/\//.test(x.prospekt || ''));
  return `<p class="einleitung">Tragt gute Preise ein, die ihr im Laden oder Prospekt seht. Sie stehen dann neben dem Artikel auf der Liste.</p>
    ${alle.length ? `<ul>${alle.map(preisZeile).join('')}</ul>` : ''}
    <button class="knopf" data-a="preis-neu">${icon('stift')}Preis eintragen</button>
    ${limoKarte()}
    <section class="quellen"><h2>Prospekte ansehen</h2><p class="chips">${links.map(x => `<a class="chip" href="${esc(x.prospekt)}" target="_blank" rel="noopener noreferrer">${esc(x.name)}</a>`).join('')}</p></section>`;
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

const SEITEN = { liste: ['Liste', liste], preise: ['Preise', preisSeite], vorrat: ['Vorrat', vorratSeite], laeden: ['Läden', ladenSeite] };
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
aktion('mehr-laeden', el => { el.closest('.wahl').querySelectorAll('[hidden]').forEach(x => { x.hidden = false; }); el.remove(); });
function tourHinweis(p, laden) {
  const andere = offeneArtikel().filter(a => a.produkt !== p.id);
  if (!andere.length) return '';
  const { fest } = touren([...andere, { name: p.name, kat: p.kat, laden: laden || null, probe: true }]);
  const t = fest.find(t => t.laeden.some(x => x.artikel.some(a => a.probe)));
  if (!t || t.anzahl < 2) return '';
  const mit = t.laeden.flatMap(x => x.artikel.filter(a => !a.probe).map(a => `${a.name} (${x.laden.name})`));
  return `${icon('ort')}<span>Passt zu ${esc(t.name)}: dort holt ihr auch ${esc(mit.slice(0, 2).join(', '))}${mit.length > 2 ? ` und ${mit.length - 2} mehr` : ''}.</span>`;
}

export function artikelWeg(id) {
  const alt = sp.loesche('artikel', id); vergiss(id);
  if (alt) hinweis(`${alt.name} ist von der Liste`, () => sp.setze('artikel', alt));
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
      <div class="zwei"><label class="feld"><span>Marke</span><input name="marke" list="marken" maxlength="40" autocomplete="off" placeholder="Egal" value="${esc(a?.marke ?? p.marke ?? '')}"><datalist id="marken">${(p.marken || []).map(m => `<option value="${esc(m)}">`).join('')}</datalist></label>
      <label class="feld"><span>Menge</span><input name="menge" maxlength="40" placeholder="z. B. 2 kg" value="${esc(a?.menge ?? p.menge ?? '')}"></label></div>
      <div class="zwei"><label class="feld"><span>Gehört zu</span><select name="gruppe">${gruppenWahl(regal(p))}</select></label><label class="schalter"><input type="checkbox" name="wichtig" value="1" ${a?.wichtig ? 'checked' : ''}><span>Wichtig</span></label></div>`,
    geaendert: f => {
      f.elements.datum.hidden = f.elements.wann.value !== 'datum'; f.elements.datum.required = !f.elements.datum.hidden;
      f.querySelector('#tourtipp').innerHTML = tourHinweis({ ...p, kat: katVon(p, f.elements.gruppe.value) }, f.elements.laden.value);
    },
    speichern: (w, weg) => {
      if (weg) { artikelWeg(a.id); return; }
      const bis = w.wann === 'datum' ? w.datum : w.wann, laden = w.laden || null;
      // Neues Produkt bei dm gewählt, Sorte aber nicht angepasst? Dann zählt, was der Laden führt.
      w.kat = katVon(p, w.gruppe);
      const im = laden && sp.hol('laden', laden)?.sortiment;
      if (im?.length && !sp.hol('produkt', p.id) && w.kat === p.kat && !im.includes(w.kat)) w.kat = im[0];
      const { id, ...rest } = sp.hol('produkt', p.id) || p;
      // Laden und Marke gelten auch beim nächsten Mal, die Menge nur für diesen Einkauf. Frühere Marken kommen als Vorschlag.
      const marke = w.marke.trim(), marken = [...new Set([marke, ...(rest.marken || [])])].filter(Boolean).slice(0, 8);
      sp.setze('produkt', { ...rest, laden, kat: w.kat, marke, marken, ...(w.gruppe === regal(p) ? {} : { regal: w.gruppe }) }, p.id);
      // Gleiches Produkt doppelt? Dann den vorhandenen Eintrag anpassen.
      const da = a || offeneArtikel().find(x => x.produkt === p.id);
      const neu = { ...da, produkt: p.id, name: p.name, kat: w.kat, laden, marke, menge: w.menge, wann: bis || null, wichtig: Boolean(w.wichtig), von: da?.von || ich(), erledigt: null };
      const aid = sp.setze('artikel', neu, da?.id);
      hinweis(da ? `${p.name} geändert` : `${p.name} steht auf der Liste`);
      const eilig = bis && bis <= h;
      if (!da || neu.wann !== da.wann || neu.laden !== da.laden || neu.wichtig !== da.wichtig || marke !== (da.marke || '')) melde({
        titel: eilig ? `Heute noch: ${p.name}` : `${name(ich())}: ${p.name}`,
        text: [marke, w.menge, laden ? ladenName(laden) : 'egal wo', bis && !eilig ? `bis ${wannText(bis)}` : '', w.wichtig ? 'wichtig' : ''].filter(Boolean).join(', '),
        dringend: Boolean(eilig), tag: aid, tab: 'einkauf' });
    },
  });
}

/* ---------- Schnell hinzufügen: ein Tipp, fertig ---------- */
// Laden und Marke kommen vom letzten Mal, die Menge nur bei Vorräten mit üblicher Menge. Genaueres trägt man bei Bedarf in der Liste nach.
function schnellDazu(p) {
  const da = offeneArtikel().find(a => a.produkt === p.id); if (da) return da.id;
  const id = sp.setze('artikel', { produkt: p.id, name: p.name, kat: p.kat, laden: p.laden || null, marke: p.marke || '', menge: p.menge || '', wann: null, wichtig: false, von: ich(), erledigt: null });
  melde({ titel: `${name(ich())}: ${p.name}`, text: [p.marke, p.menge, p.laden ? ladenName(p.laden) : 'egal wo'].filter(Boolean).join(', '), dringend: false, tag: id, tab: 'einkauf' });
  return id;
}
aktion('neu', el => { const p = sp.hol('produkt', el.dataset.id); if (!p) return; const id = schnellDazu(p); hinweis(`${p.name} steht auf der Liste`, () => { sp.loesche('artikel', id); vergiss(id); }); });

const regalVon = new Map(PRODUKTE.map(p => [p.id, p.regal]));
const reihe = new Map(PRODUKTE.map((p, i) => [p.id, i]));
const sortiertNachRegal = ps => ps.sort((a, b) => (reihe.get(a.id) ?? 999) - (reihe.get(b.id) ?? 999));
// Gruppen der Auswahl: die Regale und alles, was es nicht im Supermarkt gibt.
const GRUPPEN = { ...REGALE, ...Object.fromEntries(Object.entries(KATEGORIEN).filter(([k]) => k !== 'lebensmittel' && !REGALE[k])) };
const regal = p => p.regal || regalVon.get(p.id) || (GRUPPEN[p.kat] ? p.kat : 'eigene');
// Aus der Gruppe folgt, welche Läden passen. Unveränderte Gruppe lässt die Angabe, wie sie ist.
const katVon = (p, g) => g === regal(p) ? p.kat : KATEGORIEN[g] ? g : 'lebensmittel';
const gruppenWahl = an => Object.entries({ eigene: 'Eigene', ...GRUPPEN }).map(([k, t]) => `<option value="${k}" ${k === an ? 'selected' : ''}>${t}</option>`).join('');
function ordneEin(p, g) {
  const kat = katVon(p, g); sp.aendere('produkt', p.id, { regal: g, kat });
  offeneArtikel().filter(a => a.produkt === p.id).forEach(a => sp.aendere('artikel', a.id, { kat }));
}
aktion('auswahl', () => {
  let suche = '', neu = new Set(), frisch = null, ordnen = false; const filter = new Set();
  const entfernt = new Map(); // Versehentlich abgewählt? Nochmal tippen holt den Eintrag samt Angaben zurück.
  const chip = (p, drauf) => `<button type="button" class="chip" data-p="${esc(p.id)}" aria-pressed="${drauf.has(p.id)}">${esc(p.name)}</button>`;
  const treffer = q => sp.alle('produkt').filter(p => l.slug(p.name).includes(q) || p.marken?.some(m => l.slug(m).includes(q)))
    .sort((a, b) => l.slug(b.name).startsWith(q) - l.slug(a.name).startsWith(q)).slice(0, 24);
  const inhalt = () => {
    const alle = sortiertNachRegal(sp.alle('produkt')), drauf = new Set(offeneArtikel().map(a => a.produkt)), q = l.slug(suche);
    const chips = ps => `<div class="chips">${ps.map(p => chip(p, drauf)).join('')}</div>`;
    if (suche.trim()) return `<div class="chips">${treffer(q).map(p => chip(p, drauf)).join('')}${alle.some(p => l.slug(p.name) === q) ? '' : `<button type="button" class="chip neu" data-neu>${esc(suche.trim())} neu anlegen</button>`}</div>`;
    const zeile = p => `<label class="einordnen"><b>${esc(p.name)}</b><select data-g="${esc(p.id)}" aria-label="${esc(p.name)} gehört zu">${gruppenWahl(regal(p)).replace('>Eigene<', '>Wozu gehört das?<')}</select></label>`;
    const f = frisch && sp.hol('produkt', frisch);
    return (f ? zeile(f) : '') + faecher(alle).filter(([k]) => !filter.size || filter.has(k)).map(([k, t, ps]) => k === 'eigene'
      ? `<section><div class="eigenkopf"><h3>${t}</h3><button type="button" class="textknopf" data-ordnen>${ordnen ? 'Fertig sortiert' : 'Einsortieren'}</button></div>${ordnen ? ps.map(zeile).join('') : chips(ps)}</section>`
      : `<section><h3>${t}</h3>${chips(ps)}</section>`).join('');
  };
  // Nur Gruppen, in denen etwas liegt. "Kauft ihr oft" erst, wenn es sich lohnt.
  const faecher = alle => {
    const gekauft = new Set(kaeufe().map(k => k.produkt)), oft = l.schnellwahl(alle.filter(p => gekauft.has(p.id)), kaeufe(), heute(), 12);
    return [['oft', 'Kauft ihr oft', oft.length > 3 ? oft : []], ['eigene', 'Eigene', alle.filter(p => regal(p) === 'eigene')], ...Object.entries(GRUPPEN).map(([k, t]) => [k, t, alle.filter(p => regal(p) === k)])]
      .filter(x => x[2].length);
  };
  const kreuze = () => faecher(sortiertNachRegal(sp.alle('produkt'))).map(([k, t]) => `<label class="schalter"><input type="checkbox" value="${k}" ${filter.has(k) ? 'checked' : ''}><span>${t}</span></label>`).join('');
  zettel({ titel: 'Was braucht ihr?', knopf: 'Fertig', speichern: () => {},
    inhalt: `<div class="auswahl"><div class="suchzeile"><input type="search" id="suche" enterkeyhint="done" autocomplete="off" placeholder="Suchen oder neu aufschreiben" aria-label="Suchen oder neu aufschreiben" maxlength="60"><button type="button" class="filterknopf" aria-label="Filter" aria-expanded="false" aria-controls="filter">${icon('filter')}<b hidden></b></button>
      <div class="filter" id="filter" role="group" aria-label="Nur zeigen" hidden><div id="kreuze">${kreuze()}</div><button type="button" class="knopf still" data-alles disabled>Alles zeigen</button></div></div><div id="regale">${inhalt()}</div></div>` });
  const d = document.getElementById('zettel'), feld = d.querySelector('#suche'), regale = d.querySelector('#regale'), fertig = d.querySelector('button[value=ok]');
  const auf = d.querySelector('.filterknopf'), liste = d.querySelector('#filter'), zahl = auf.querySelector('b');
  const klappe = an => { liste.hidden = !an; auf.setAttribute('aria-expanded', an); };
  auf.addEventListener('click', () => klappe(liste.hidden));
  liste.addEventListener('click', e => { if (e.target.closest('[data-alles]')) { liste.querySelectorAll('input').forEach(x => { x.checked = false; }); filtern(); klappe(false); } });
  liste.addEventListener('change', () => filtern());
  // Tippen daneben schließt nur die Filter und wählt nicht aus Versehen etwas aus.
  d.querySelector('form').addEventListener('click', e => { if (!liste.hidden && !e.target.closest('.filter, .filterknopf, [data-a=zettel-zu], footer')) { e.preventDefault(); e.stopPropagation(); klappe(false); } }, true);
  const filtern = () => {
    filter.clear(); liste.querySelectorAll(':checked').forEach(x => filter.add(x.value));
    zahl.hidden = !filter.size; zahl.textContent = filter.size; liste.querySelector('[data-alles]').disabled = !filter.size;
    auf.setAttribute('aria-label', filter.size ? `Filter, ${filter.size} aktiv` : 'Filter');
    leeren(); d.querySelector('.zettel-inhalt').scrollTop = 0;
  };
  const zeig = () => {
    const drauf = new Set(offeneArtikel().map(a => a.produkt));
    regale.querySelectorAll('[data-p]').forEach(k => k.setAttribute('aria-pressed', drauf.has(k.dataset.p)));
    const n = [...neu].filter(id => drauf.has(id)).length; fertig.textContent = n ? `Fertig, ${n} neu` : 'Fertig';
  };
  const dazu = p => {
    const alt = entfernt.get(p.id);
    if (alt) { sp.setze('artikel', alt); entfernt.delete(p.id); } else { schnellDazu(p); neu.add(p.id); }
  };
  const leeren = () => { feld.value = suche = ''; regale.innerHTML = inhalt(); };
  // Nach dem Anlegen oder Einsortieren können Gruppen dazukommen oder leer werden.
  const neuZeigen = () => {
    const da = new Set(faecher(sp.alle('produkt')).map(x => x[0]));
    d.querySelector('#kreuze').innerHTML = kreuze(); [...filter].filter(k => !da.has(k)).forEach(k => filter.delete(k)); filtern(); zeig();
  };
  regale.addEventListener('change', e => {
    const p = sp.hol('produkt', e.target.dataset.g); if (!p) return;
    ordneEin(p, e.target.value); if (frisch === p.id) frisch = null;
    if (!sp.alle('produkt').some(x => regal(x) === 'eigene')) ordnen = false;
    const oben = d.querySelector('.zettel-inhalt').scrollTop; neuZeigen(); d.querySelector('.zettel-inhalt').scrollTop = oben;
  });
  const anlegen = () => {
    const n = suche.trim(), q = l.slug(n); if (!n) return;
    const ts = treffer(q), da = ts.find(p => l.slug(p.name) === q) || (ts.length === 1 ? ts[0] : null);
    let p = da;
    if (!p) {
      const limo = l.LIMOS.some(m => m.nur.test(q)), id = 'p-' + (q || sp.neueId());
      sp.setze('produkt', { name: n[0].toUpperCase() + n.slice(1), kat: limo ? 'getraenke' : 'lebensmittel', laden: null }, id); p = sp.hol('produkt', id);
    }
    if (!offeneArtikel().some(a => a.produkt === p.id)) dazu(p);
    frisch = regal(p) === 'eigene' ? p.id : null;
    neuZeigen();
  };
  feld.addEventListener('input', () => { suche = feld.value; regale.innerHTML = inhalt(); d.querySelector('.zettel-inhalt').scrollTop = 0; });
  feld.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); anlegen(); } });
  regale.addEventListener('click', e => {
    if (e.target.closest('[data-neu]')) { anlegen(); return; }
    if (e.target.closest('[data-ordnen]')) { ordnen = !ordnen; frisch = null; regale.innerHTML = inhalt(); return; }
    const p = sp.hol('produkt', e.target.closest('[data-p]')?.dataset.p); if (!p) return;
    const drauf = offeneArtikel().filter(a => a.produkt === p.id);
    if (drauf.length) drauf.forEach(a => { if (!neu.has(p.id)) entfernt.set(p.id, a); sp.loesche('artikel', a.id); vergiss(a.id); }); else dazu(p);
    if (suche) leeren();
    zeig();
  });
});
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

aktion('angebote-zu', el => zettel({ titel: `Preise für ${el.dataset.id}`, knopf: '', inhalt: `<ul>${angebote(el.dataset.id).slice(0, 10).map(preisZeile).join('')}</ul>` }));
aktion('limo', el => { const x = l.limoVergleich(preise(), heute()).find(v => v.id === el.dataset.id);
  zettel({ titel: x.name, knopf: 'Auf die Liste', inhalt: `<ul>${x.angebote.slice(0, 10).map(preisZeile).join('')}</ul>`, speichern: () => {
    const id = 'p-' + l.slug(x.id === 'cola' ? 'cola' : x.name); const p = sp.hol('produkt', id) || { id, name: x.name, kat: 'getraenke' };
    artikelZettel({ ...p, laden: x.angebote[0].laden }, offeneArtikel().find(a => a.produkt === id) || null); return false; } }); });
aktion('preis-neu', () => zettel({
  titel: 'Preis eintragen',
  inhalt: `<label class="feld"><span>Was?</span><input name="titel" list="waren" required maxlength="60" autofocus><datalist id="waren">${[...new Set([...sp.alle('produkt').map(x => x.name), ...l.LIMOS.map(x => x.name)])].map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
    <div class="gruppe" role="group"><span class="legende">Wo?</span>${wahl('laden', laeden().filter(x => x.haupt || x.sortiment.includes('getraenke')).map(x => [x.id, x.name]), 'laden-lidl')}</div>
    <div class="zwei"><label class="feld"><span>Preis in €</span><input name="preis" inputmode="decimal" required placeholder="0,99"></label><label class="feld"><span>Liter, bei Getränken</span><input name="menge" inputmode="decimal" placeholder="1,5"></label></div>
    <label class="feld"><span>Gilt bis</span><input type="date" name="bis" required min="${heute()}" value="${l.naechsterSamstag(heute())}"></label>`,
  speichern: w => {
    const zahl = s => parseFloat(s.replace(',', '.')), preis = zahl(w.preis), liter = zahl(w.menge || '');
    if (!(preis > 0)) throw new Error('Der Preis braucht eine Zahl, zum Beispiel 0,99.');
    if (l.LIMOS.some(m => m.nur.test(l.slug(w.titel))) && !(liter > 0)) throw new Error('Für den Vergleich fehlt noch die Literzahl.');
    sp.setze('preis', { titel: l.LIMOS.find(m => m.nur.test(l.slug(w.titel)))?.name || w.titel, laden: w.laden, preis, menge: liter > 0 ? `${w.menge} l` : '', liter: liter > 0 ? Math.round(preis / liter * 100) / 100 : null, von: null, bis: w.bis });
    hinweis('Preis eingetragen');
  } }));
aktion('preis-weg', el => { const alt = sp.loesche('preis', el.dataset.id); el.closest('li').remove(); if (alt) hinweis('Preis gelöscht', () => sp.setze('preis', alt)); });

// Ein Kauf je Zeile, Tag und Menge direkt änderbar. Ohne name-Attribut, weil jede Änderung sofort gespeichert wird.
const kaufZeile = x => `<li data-kauf="${esc(x.id)}"><input type="date" data-k="datum" max="${heute()}" value="${esc(x.datum)}" aria-label="Gekauft am"><input data-k="menge" maxlength="40" placeholder="Menge" value="${esc(x.menge || '')}" aria-label="Menge"><button type="button" class="rund" data-a="kauf-weg" data-id="${esc(x.id)}" aria-label="Kauf löschen">${icon('zu')}</button></li>`;
aktion('kauf-dazu', el => {
  const menge = el.form.elements.menge.value.trim(), id = sp.setze('kauf', { produkt: el.dataset.id, datum: heute(), menge });
  const ul = el.closest('.gruppe').querySelector('.kaeufe'); ul.insertAdjacentHTML('afterbegin', kaufZeile(sp.hol('kauf', id)));
});
document.addEventListener('change', e => {
  const k = e.target.dataset?.k, li = k && e.target.closest('[data-kauf]'); if (!li) return;
  const alt = sp.hol('kauf', li.dataset.kauf), wert = e.target.value.trim(); if (!alt) return;
  if (k === 'datum' && (!wert || wert > heute())) { e.target.value = alt.datum; return; }
  sp.aendere('kauf', alt.id, { [k]: wert });
});
aktion('vorrat-auf', el => {
  const p = sp.hol('produkt', el.dataset.id), k = p ? kaeufe().filter(x => x.produkt === p.id).sort((a, b) => b.datum.localeCompare(a.datum)) : [];
  const t = p?.intervall, [zahl, einheit] = !t ? ['', 'w'] : t % 30 === 0 ? [t / 30, 'm'] : t % 7 === 0 ? [t / 7, 'w'] : [t, 't'];
  zettel({
    titel: p ? p.name : 'Vorrat anlegen', loeschen: false,
    inhalt: `${p ? '' : '<label class="feld"><span>Was?</span><input name="name" required maxlength="60" autofocus placeholder="z. B. Spülmittel"></label>'}
      <label class="feld"><span>Übliche Menge</span><input name="menge" maxlength="40" placeholder="z. B. 18 kg" value="${esc(p?.menge || '')}"></label>
      <div class="gruppe" role="group"><span class="legende">Hält ungefähr</span><div class="zwei"><input name="zahl" type="number" min="1" max="365" inputmode="numeric" aria-label="Anzahl" value="${zahl}"><select name="einheit" aria-label="Einheit">${[['t', 'Tage'], ['w', 'Wochen'], ['m', 'Monate']].map(([v, n]) => `<option value="${v}" ${v === einheit ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
      ${p ? `<div class="gruppe" role="group"><div class="kaufkopf"><span class="legende">Käufe</span><button type="button" class="rund" data-a="kauf-dazu" data-id="${esc(p.id)}" aria-label="Weiteren Kauf eintragen">${icon('plus')}</button></div><ul class="kaeufe">${k.slice(0, 12).map(kaufZeile).join('')}</ul></div>`
        : `<label class="feld"><span>Gekauft am</span><input type="date" name="gekauft" max="${heute()}"></label>`}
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
