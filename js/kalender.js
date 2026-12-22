import * as sp from './speicher.js';
import * as l from './logik.js';
import { esc, heute, tagName, datumLang, datumKurz, wannText, ich, name, familie, punkt, icon, wahl, leer, haken, aktion, zettel, hinweis, fotoReihe, fotoFeld, fotoText, fotosAus } from './ui.js';
import { offeneArtikel, artikelZeile, baldLeer, leerKarten } from './einkauf.js';
import { verwerfe } from './fotos.js';
import { melde } from './abgleich.js';

let zeichne = () => {}, woche = 0;
export const verbinde = f => { zeichne = f; };
const KIND_ART = { kita: 'Kita/Schule', arzt: 'Arzt', sport: 'Sport', fest: 'Geburtstag', spiel: 'Verabredung', sonst: 'Sonstiges' };

const zwischen = (von, bis, filter = () => true) => sp.alle('termin').filter(filter)
  .flatMap(t => l.vorkommen(t, von, bis).map(tag => ({ ...t, tag })))
  .sort((a, b) => a.tag.localeCompare(b.tag) || (a.zeit || '').localeCompare(b.zeit || ''));

const terminZeile = t => `<li><button class="termin ${t.kind ? 'von-kind' : ''}" data-a="termin-auf" data-id="${t.id}"><span class="zeit">${t.zeit || 'ganztags'}</span><span class="was"><b>${esc(t.titel)}</b>${[t.ort, t.mitbringen && `mitbringen: ${t.mitbringen}`].filter(Boolean).map(x => `<small>${esc(x)}</small>`).join('')}</span>${(t.wer || []).map(punkt).join('')}</button>${fotoReihe(t.fotos)}</li>`;
const nachTagen = liste => [...Map.groupBy(liste, t => t.tag)].map(([tag, ts]) => `<section class="tag"><h2>${tag === heute() ? 'Heute' : tag === l.plusTage(heute(), 1) ? 'Morgen' : tagName(tag)} <small>${datumLang(tag)}</small></h2><ul>${ts.map(x => x.plan ? planZeile(x) : terminZeile(x)).join('')}</ul></section>`).join('');

export const termine = () => {
  const t = zwischen(heute(), l.plusTage(heute(), 90));
  return `<h1>Termine</h1><button class="knopf stark" data-a="termin-neu">${icon('plus')}Termin eintragen</button>${t.length ? nachTagen(t) : leer('Noch nichts eingetragen für die nächsten drei Monate.')}`;
};
export const kind = () => {
  const t = zwischen(heute(), l.plusTage(heute(), 120), x => x.kind);
  return `<h1>${esc(name('k'))}</h1><p class="einleitung">Alles, was für ${esc(name('k'))} ansteht. Es erscheint auch bei den Terminen.</p>
    <div class="chips">${Object.entries(KIND_ART).map(([k, n]) => `<button class="chip" data-a="kind-neu" data-id="${k}">${n}</button>`).join('')}</div>
    ${t.length ? nachTagen(t) : leer('Noch nichts geplant. Such oben aus, was ansteht.')}
    <section class="sammlung"><h2>Zettelsammlung</h2><p>Elternbriefe, Mitbringlisten und alles ohne festen Tag.</p><button class="knopf" data-a="zettel-auf" data-id="">${icon('kamera')}Zettel ablegen</button>
    <ul>${sp.alle('zettel').sort((a, b) => b.datum.localeCompare(a.datum)).map(x => `<li><button class="posten-name" data-a="zettel-auf" data-id="${x.id}">${esc(x.titel)} <small>${datumKurz(x.datum)}</small></button>${x.text ? `<p>${esc(x.text)}</p>` : ''}${fotoReihe(x.fotos)}</li>`).join('')}</ul></section>`;
};

function terminZettel(t = {}, kindArt = null) {
  const istKind = Boolean(t.kind || kindArt);
  const wer = t.wer || (istKind ? ['k'] : ['a', 'b', 'k']);
  zettel({
    titel: t.id ? 'Termin' : istKind ? `${KIND_ART[kindArt]}: ${name('k')}` : 'Neuer Termin', loeschen: Boolean(t.id),
    inhalt: `<label class="feld"><span>Was?</span><input name="titel" required maxlength="80" ${t.id ? '' : 'autofocus'} value="${esc(t.titel || '')}"></label>
      <div class="zwei"><label class="feld"><span>Tag</span><input type="date" name="datum" required value="${t.datum || heute()}"></label><label class="feld"><span>Uhrzeit</span><input type="time" name="zeit" value="${esc(t.zeit || '')}"></label></div>
      <div class="gruppe" role="group"><span class="legende">Wer?</span><div class="wahl">${['a', 'b', 'k'].map(p => `<label class="wer-${p}"><input type="checkbox" name="wer[]" value="${p}" ${wer.includes(p) ? 'checked' : ''}><span>${esc(name(p))}</span></label>`).join('')}</div></div>
      <label class="feld"><span>Ort</span><input name="ort" maxlength="80" value="${esc(t.ort || '')}"></label>
      ${istKind ? `<label class="feld"><span>Mitbringen</span><input name="mitbringen" maxlength="120" placeholder="z. B. Geschenk, Sportbeutel" value="${esc(t.mitbringen || '')}"></label>${fotoFeld(t.fotos)}` : ''}
      <div class="gruppe" role="group"><span class="legende">Wiederholen</span>${wahl('wiederholung', [['', 'Einmalig'], ['woche', 'Jede Woche'], ['jahr', 'Jedes Jahr']], t.wiederholung || '')}</div>`,
    geaendert: istKind ? fotoText : null,
    speichern: async (w, weg) => {
      if (weg) { sp.loesche('termin', t.id); verwerfe(t.fotos); hinweis('Termin gelöscht', () => sp.setze('termin', t)); return; }
      const { tag, ...alt } = t, fotos = istKind ? await fotosAus(w, t.fotos) : [];
      const id = sp.setze('termin', { ...alt, fotos, titel: w.titel, datum: w.datum, zeit: w.zeit, wer: w['wer[]'] || [], ort: w.ort, mitbringen: w.mitbringen || '', wiederholung: w.wiederholung || '', kind: istKind, art: t.art || kindArt || null, von: t.von || ich() });
      hinweis(t.id ? 'Termin geändert' : 'Termin eingetragen');
      melde({ titel: t.id ? `Geändert: ${w.titel}` : istKind ? `Für ${name('k')}: ${w.titel}` : `${name(ich())}: ${w.titel}`, text: `${tagName(w.datum)}, ${datumLang(w.datum)}${w.zeit ? ` um ${w.zeit}` : ''}`, dringend: w.datum === heute(), tag: id, tab: istKind ? 'kind' : 'termine' });
    } });
}
aktion('termin-neu', () => terminZettel());
aktion('kind-neu', el => terminZettel({}, el.dataset.id));
aktion('termin-auf', el => { const t = sp.hol('termin', el.dataset.id); if (t) terminZettel(t); });

aktion('zettel-auf', el => {
  const x = sp.hol('zettel', el.dataset.id);
  zettel({ titel: x ? 'Zettel' : `Zettel für ${name('k')}`, loeschen: Boolean(x), geaendert: fotoText,
    inhalt: `${fotoFeld(x?.fotos)}<label class="feld"><span>Worum geht's?</span><input name="titel" required maxlength="80" placeholder="z. B. Mitbringliste Sommerfest" value="${esc(x?.titel || '')}"></label><label class="feld"><span>Notiz</span><input name="text" maxlength="200" placeholder="z. B. Wir bringen Obst mit" value="${esc(x?.text || '')}"></label>`,
    speichern: async (w, weg) => {
      if (weg) { sp.loesche('zettel', x.id); verwerfe(x.fotos); hinweis('Zettel gelöscht', () => sp.setze('zettel', x)); return; }
      const fotos = await fotosAus(w, x?.fotos), id = sp.setze('zettel', { von: ich(), datum: heute(), ...x, titel: w.titel, text: w.text, fotos });
      hinweis('Zettel abgelegt');
      if (!x) melde({ titel: `Neuer Zettel für ${name('k')}`, text: w.titel, tag: id, tab: 'kind' });
    } });
});

/* ---------- Aufgaben ---------- */
const sortiert = a => [...a].sort((x, y) => l.dringlichkeit(x, heute()) - l.dringlichkeit(y, heute()) || (x.wann || '9').localeCompare(y.wann || '9'));
const aufgabeZeile = a => { const d = l.dringlichkeit(a, heute()); return `<li class="posten ${a.erledigt ? 'fertig' : ''}">${haken('aufgabe-ab', a.id, Boolean(a.erledigt), `${a.titel} erledigt`)}<div class="posten-text"><button class="posten-name" data-a="aufgabe-auf" data-id="${a.id}"><span class="strich">${esc(a.titel)}</span></button>${a.erledigt ? '' : `<div class="klein">${a.wann ? `<span class="${d <= 1 ? 'eilig' : ''}">${wannText(a.wann)}</span>` : ''}${a.wichtig ? '<span class="eilig">wichtig</span>' : ''}</div>`}</div>${a.wer ? punkt(a.wer) : ''}</li>`; };
export const aufgaben = () => {
  const alle = sp.alle('aufgabe'), offen = sortiert(alle.filter(a => !a.erledigt)), fertig = alle.filter(a => a.erledigt && a.erledigt >= l.plusTage(heute(), -7));
  return `<h1>Aufgaben</h1><button class="knopf stark" data-a="aufgabe-auf" data-id="">${icon('plus')}Aufgabe aufschreiben</button>
    ${offen.length ? l.STUFEN.map((t, i) => { const g = offen.filter(a => l.dringlichkeit(a, heute()) === i); return g.length ? `<section class="stufe stufe-${i}"><h2>${t}</h2><ul>${g.map(aufgabeZeile).join('')}</ul></section>` : ''; }).join('') : leer('Alles erledigt.')}
    ${fertig.length ? `<section class="erledigt"><h2>Diese Woche geschafft</h2><ul>${fertig.map(aufgabeZeile).join('')}</ul></section>` : ''}`;
};
aktion('aufgabe-ab', el => { const a = sp.hol('aufgabe', el.dataset.id); if (a) sp.aendere('aufgabe', a.id, { erledigt: a.erledigt ? null : heute() }); });
aktion('aufgabe-auf', el => {
  const a = sp.hol('aufgabe', el.dataset.id);
  zettel({ titel: a ? 'Aufgabe' : 'Neue Aufgabe', loeschen: Boolean(a),
    inhalt: `<label class="feld"><span>Was ist zu tun?</span><input name="titel" required maxlength="120" ${a ? '' : 'autofocus'} value="${esc(a?.titel || '')}"></label>
      <div class="gruppe" role="group"><span class="legende">Wer macht's?</span>${wahl('wer', [['', 'Egal'], ['a', name('a'), 'wer-a'], ['b', name('b'), 'wer-b']], a?.wer || '')}</div>
      <label class="feld"><span>Bis wann?</span><input type="date" name="wann" value="${a?.wann || ''}"></label>
      <label class="schalter"><input type="checkbox" name="wichtig" value="1" ${a?.wichtig ? 'checked' : ''}><span>Wichtig, nach oben damit</span></label>`,
    speichern: (w, weg) => {
      if (weg) { sp.loesche('aufgabe', a.id); hinweis('Aufgabe gelöscht', () => sp.setze('aufgabe', a)); return; }
      const id = sp.setze('aufgabe', { erledigt: null, von: ich(), ...a, titel: w.titel, wer: w.wer || null, wann: w.wann || null, wichtig: Boolean(w.wichtig) });
      if (!a || a.wer !== (w.wer || null)) melde({ titel: `Aufgabe: ${w.titel}`, text: [w.wer ? `für ${name(w.wer)}` : '', w.wann ? `bis ${wannText(w.wann)}` : ''].filter(Boolean).join(', '), dringend: w.wann === heute(), tag: id, tab: 'aufgaben' });
    } });
});

/* ---------- Tage und Wochenenden planen ---------- */
const nachZeit = (a, b) => (a.zeit || '').localeCompare(b.zeit || '');
const planZeile = x => `<li><button class="planzettel" data-a="plan-auf" data-id="${x.id}">${x.zeit ? `<span class="planzeit">${esc(x.zeit)}</span>` : ''}<span class="was"><b>${esc(x.titel)}</b>${x.text ? `<small>${esc(x.text)}</small>` : ''}</span></button></li>`;
export const planen = () => {
  const start = l.plusTage(l.montag(heute()), woche * 7), tage = Array.from({ length: 7 }, (_, i) => l.plusTage(start, i));
  const t = zwischen(start, tage[6]), p = sp.alle('plan'), ideen = p.filter(x => !x.datum);
  const tag = d => `<section class="plantag ${d === heute() ? 'ist-heute' : ''}"><header><h3>${tagName(d)} <small>${datumKurz(d)}</small></h3><button class="rund" data-a="plan-auf" data-id="" data-tag="${d}" aria-label="Etwas für ${tagName(d)} planen">${icon('plus')}</button></header>
    <ul>${[...t.filter(x => x.tag === d), ...p.filter(x => x.datum === d)].sort(nachZeit).map(x => x.tag ? terminZeile(x) : planZeile(x)).join('')}</ul></section>`;
  return `<h1>Planen</h1><div class="wochenwahl"><button class="rund" data-a="woche" data-id="-1" aria-label="Woche davor">${icon('links')}</button><b>${woche === 0 ? 'Diese Woche' : woche === 1 ? 'Nächste Woche' : `${datumKurz(start)} bis ${datumKurz(tage[6])}`}</b><button class="rund" data-a="woche" data-id="1" aria-label="Woche danach">${icon('rechts')}</button></div>
    <div class="wochenende"><h2>Wochenende</h2><div>${tage.slice(5).map(tag).join('')}</div></div>
    <section class="ideen"><h2>Ideen für irgendwann</h2><div class="chips">${ideen.map(x => `<button class="planzettel" data-a="plan-auf" data-id="${x.id}">${esc(x.titel)}${x.text ? icon('notiz') : ''}</button>`).join('')}<button class="chip" data-a="plan-auf" data-id="" data-tag="">${icon('plus')}Idee</button></div></section>
    <div class="werktage">${tage.slice(0, 5).map(tag).join('')}</div>`;
};
aktion('woche', el => { woche += +el.dataset.id; zeichne(); });
aktion('plan-auf', el => {
  const x = sp.hol('plan', el.dataset.id), d = x ? x.datum : el.dataset.tag;
  zettel({ titel: x ? 'Plan' : d ? `${tagName(d)}, ${datumLang(d)}` : 'Neue Idee', loeschen: Boolean(x),
    inhalt: `<label class="feld"><span>Was habt ihr vor?</span><input name="titel" required maxlength="120" ${x ? '' : 'autofocus'} value="${esc(x?.titel || '')}"></label><div class="zwei"><label class="feld"><span>Tag, falls fest</span><input type="date" name="datum" value="${d || ''}"></label><label class="feld"><span>Uhrzeit</span><input type="time" name="zeit" value="${esc(x?.zeit || '')}"></label></div>
      <label class="feld"><span>Notizen</span><textarea name="text" rows="4" maxlength="1000" placeholder="z. B. Badesachen und Kuchen mitbringen">${esc(x?.text || '')}</textarea></label>`,
    // Eine Uhrzeit ergibt erst mit einem Tag Sinn.
    geaendert: f => { f.elements.zeit.disabled = !f.elements.datum.value; },
    speichern: (w, weg) => {
      if (weg) { sp.loesche('plan', x.id); hinweis('Gelöscht', () => sp.setze('plan', x)); return; }
      const id = sp.setze('plan', { von: ich(), ...x, titel: w.titel, datum: w.datum || null, zeit: w.zeit || '', text: w.text });
      if (!x) melde({ titel: `${name(ich())}: ${w.titel}`, text: w.datum ? `${tagName(w.datum)}, ${datumLang(w.datum)}${w.zeit ? ` um ${w.zeit}` : ''}` : 'Neue Idee', tag: id, tab: 'planen' });
    } });
});

/* ---------- Startseite ---------- */
export const start = () => {
  const h = heute(), morgen = l.plusTage(h, 1);
  const t = [...zwischen(h, morgen), ...sp.alle('plan').filter(x => x.datum === h || x.datum === morgen).map(x => ({ ...x, tag: x.datum, plan: true }))]
    .sort((a, b) => a.tag.localeCompare(b.tag) || nachZeit(a, b));
  const eilig = offeneArtikel().filter(a => l.dringlichkeit(a, h) <= 1).sort(l.nachDringlichkeit(h));
  const tun = sortiert(sp.alle('aufgabe').filter(a => !a.erledigt && l.dringlichkeit(a, h) <= 2 && (!a.wer || a.wer === ich())));
  const bald = baldLeer(), rest = offeneArtikel().length - eilig.length;
  const sa = l.wochentag(h) === 0 ? h : l.naechsterSamstag(h), we = [...new Set([sa, l.wochentag(h) === 0 ? h : l.plusTage(sa, 1)])];
  const alleVor = [...zwischen(we[0], we.at(-1)).map(x => ({ d: x.tag, zeit: x.zeit, t: x.titel })), ...sp.alle('plan').filter(x => we.includes(x.datum)).map(x => ({ d: x.datum, zeit: x.zeit, t: x.titel }))].sort((a, b) => a.d.localeCompare(b.d) || nachZeit(a, b));
  // Heute und morgen stehen schon oben, das Wochenende wiederholt sie nicht.
  const vor = alleVor.filter(x => x.d > morgen);
  return `<h1>${tagName(h)} <small>${datumLang(h)}</small></h1>
    ${eilig.length ? `<section><h2>Bitte mitbringen</h2><ul>${eilig.map(a => artikelZeile(a)).join('')}</ul></section>` : ''}
    ${t.length ? nachTagen(t) : `<section><h2>Heute und morgen</h2><p>Nichts geplant.</p></section>`}
    ${tun.length ? `<section><h2>Für dich zu tun</h2><ul>${tun.map(aufgabeZeile).join('')}</ul></section>` : ''}
    ${bald.length ? `<section class="klebezettel"><h2>Wird bald leer</h2><ul>${leerKarten(bald)}</ul></section>` : ''}
    <section><h2>Einkauf</h2><p>${rest > 0 ? `${rest === 1 ? 'Eine Sache' : `${rest} Sachen`} ${eilig.length ? 'außerdem ' : ''}auf der Liste.` : eilig.length ? 'Sonst nichts auf der Liste.' : 'Die Liste ist leer.'}</p><button class="knopf" data-a="tab" data-id="einkauf">Zur Einkaufsliste</button></section>
    ${alleVor.length && !vor.length ? '' : `<section><h2>Am Wochenende</h2>${vor.length ? `<ul class="vorschau">${vor.map(x => `<li>${tagName(x.d)}${x.zeit ? `, ${esc(x.zeit)}` : ''}: ${esc(x.t)}</li>`).join('')}</ul>` : '<p>Noch frei.</p>'}<button class="knopf" data-a="tab" data-id="planen">Wochenende planen</button></section>`}`;
};
