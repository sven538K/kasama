import * as sp from './speicher.js';
import * as l from './logik.js';
import { esc, heute, tagName, datumLang, datumKurz, wannText, ich, name, familie, punkt, icon, wahl, leer, haken, aktion, zettel, hinweis, fotoReihe, fotoFeld, fotoText, fotosAus } from './ui.js';
import { offeneArtikel, artikelZeile, baldLeer, leerKarten } from './einkauf.js';
import { verwerfe } from './fotos.js';
import { melde, zustand } from './abgleich.js';

let zeichne = () => {}, vergangen = false;
export const verbinde = f => { zeichne = f; };
const KIND_ART = { kita: 'Kita/Schule', arzt: 'Arzt', sport: 'Sport', fest: 'Geburtstag', spiel: 'Verabredung', sonst: 'Sonstiges' };

/* ---------- Pläne ----------
   Früher gab es Termine und Pläne getrennt. Alte Einträge behalten ihre Art (quelle), neue sind immer "termin". */
const eintraege = () => ['termin', 'plan'].flatMap(quelle => sp.alle(quelle).map(t => ({ ...t, quelle })));
const nachZeit = (a, b) => a.tag.localeCompare(b.tag) || (a.zeit || '').localeCompare(b.zeit || '');
// Jeder Tag einzeln, für die Woche.
const zwischen = (von, bis) => eintraege().flatMap(t => l.tageVon(t, von, bis).map(d => ({ ...t, ...d, zeit: d.tag === d.erster ? t.zeit : '' }))).sort(nachZeit);
// Jeder Eintrag einmal, beim nächsten Mal, für die Übersicht.
const kommend = (filter = () => true) => { const h = heute(); return eintraege().filter(t => t.datum && filter(t)).flatMap(t => {
  const d = l.tageVon(t, h, l.plusTage(t.datum > h ? t.datum : h, 370))[0];
  return d ? [{ ...t, ...d, zeit: d.tag === d.erster ? t.zeit : '', einmal: true }] : [];
}).sort(nachZeit); };

// Ohne Angabe: Was noch aus dem früheren Tab "Termine" stammt (kennt kein "bis"), ist ein Termin, alles andere Freizeit.
const sorteVon = (t, quelle) => t.sorte || (quelle === 'termin' && !('bis' in t) ? 'termin' : 'freizeit');
const OFT = { woche: 'jede Woche', jahr: 'jedes Jahr' };
const zeile = t => {
  const klein = [t.letzter > t.tag && `bis ${tagName(t.letzter)}, ${datumLang(t.letzter)}`, t.einmal && OFT[t.wiederholung], t.ort, t.mitbringen && `mitbringen: ${t.mitbringen}`, t.text].filter(Boolean);
  // Sind alle dabei, sagen die Punkte nichts aus.
  const wer = t.wer?.length < 3 ? t.wer : [];
  return `<li class="karte ${t.kind ? 'von-kind' : `ist-${sorteVon(t, t.quelle)}`}" data-wisch="${esc(t.id)}" data-wisch-art="${t.quelle}"><button class="termin" data-a="eintrag-auf" data-id="${esc(t.id)}" data-quelle="${t.quelle}">${t.zeit ? `<span class="zeit">${esc(t.zeit)}</span>` : ''}<span class="was"><b>${esc(t.titel)}</b>${klein.map(x => `<small>${esc(x)}</small>`).join('')}</span>${wer.map(punkt).join('')}</button>${fotoReihe(t.fotos)}</li>`;
};
const nachTagen = liste => { const h = heute(); return [...Map.groupBy(liste, t => t.tag)].map(([tag, ts]) => `<section class="tag"><h2>${tag === h ? 'Heute' : tag === l.plusTage(h, 1) ? 'Morgen' : tagName(tag)} <small>${datumLang(tag)}${Math.abs(l.tageBis(h, tag)) > 180 ? ` ${tag.slice(0, 4)}` : ''}</small></h2><ul>${ts.map(zeile).join('')}</ul></section>`).join(''); };

export const planen = () => {
  const h = heute(), t = kommend(), ideen = eintraege().filter(x => !x.datum);
  const alt = eintraege().filter(x => x.datum && !x.wiederholung && (x.bis || x.datum) < h && x.datum >= l.plusTage(h, -365)).map(x => ({ ...x, tag: x.datum, letzter: x.bis || x.datum })).sort((a, b) => nachZeit(b, a));
  return `<h1>Pläne</h1><button class="knopf stark" data-a="eintrag-neu">${icon('plus')}Etwas eintragen</button>
    ${t.length ? nachTagen(t) : leer('Noch nichts geplant.')}
    ${ideen.length ? `<section class="tag"><h2>Ideen für irgendwann</h2><ul>${ideen.map(zeile).join('')}</ul></section>` : ''}
    ${alt.length ? `<button class="knopf vergangenes" data-a="vergangenes" aria-expanded="${vergangen}">${vergangen ? 'Vergangenes ausblenden' : 'Vergangenes ansehen'}</button>${vergangen ? nachTagen(alt) : ''}` : ''}`;
};
aktion('vergangenes', () => { vergangen = !vergangen; zeichne(); });

export const kind = () => {
  const t = kommend(x => x.kind);
  return `<h1>${esc(name('k'))}</h1><p class="einleitung">Alles, was für ${esc(name('k'))} ansteht. Es erscheint auch bei den Plänen.</p>
    <div class="chips">${Object.entries(KIND_ART).map(([k, n]) => `<button class="chip" data-a="kind-neu" data-id="${k}">${n}</button>`).join('')}</div>
    ${t.length ? nachTagen(t) : leer('Noch nichts geplant. Such oben aus, was ansteht.')}
    <section class="sammlung"><h2>Zettelsammlung</h2><p>Elternbriefe, Mitbringlisten und alles ohne festen Tag.</p><button class="knopf" data-a="zettel-auf" data-id="">${icon('kamera')}Zettel ablegen</button>
    <ul>${sp.alle('zettel').sort((a, b) => b.datum.localeCompare(a.datum)).map(x => `<li data-wisch="${esc(x.id)}" data-wisch-art="zettel"><button class="posten-name" data-a="zettel-auf" data-id="${x.id}">${esc(x.titel)} <small>${datumKurz(x.datum)}</small></button>${x.text ? `<p>${esc(x.text)}</p>` : ''}${fotoReihe(x.fotos)}</li>`).join('')}</ul></section>`;
};

// Löschen per Wisch oder im Fenster, immer mit "Rückgängig".
const WEG = { termin: 'Gelöscht', plan: 'Gelöscht', zettel: 'Zettel gelöscht', aufgabe: 'Aufgabe gelöscht' };
export function eintragWeg(art, id) {
  const alt = sp.loesche(art, id); if (!alt) return;
  verwerfe(alt.fotos);
  hinweis(alt.wiederholung ? 'Mit allen Wiederholungen gelöscht' : WEG[art], () => sp.setze(art, alt));
}
const spanne = w => `${tagName(w.datum)}, ${datumLang(w.datum)}${w.zeit ? ` um ${w.zeit}` : ''}${w.bis ? ` bis ${tagName(w.bis)}, ${datumLang(w.bis)}` : ''}`;

function eintragZettel(t = {}, kindArt = null, quelle = 'termin') {
  const istKind = Boolean(t.kind || kindArt);
  const wer = t.wer || (istKind ? ['k'] : t.id ? [] : ['a', 'b', 'k']);
  zettel({
    titel: t.id ? (t.datum ? 'Plan' : 'Idee') : istKind ? `${KIND_ART[kindArt]}: ${name('k')}` : 'Neuer Plan', loeschen: Boolean(t.id),
    inhalt: `${istKind ? '' : wahl('sorte', [['freizeit', 'Freizeit', 'ist-freizeit'], ['termin', 'Termin', 'ist-termin']], t.id ? sorteVon(t, quelle) : 'freizeit').replace('role="radiogroup"', 'role="radiogroup" aria-label="Termin oder Freizeit"').replace('class="wahl"', 'class="wahl sorte"')}<input class="was-feld" name="titel" aria-label="Was?" placeholder="${istKind ? 'Was steht an?' : 'Was habt ihr vor?'}" required maxlength="120" ${t.id ? '' : 'autofocus'} value="${esc(t.titel || '')}">
      <div class="zwei"><label class="feld"><span>${istKind ? 'Tag' : 'Tag, falls fest'}</span><input type="date" name="datum" ${istKind ? 'required' : ''} value="${esc(t.datum || (istKind ? heute() : ''))}"></label><label class="feld"><span>Bis, bei mehreren Tagen</span><input type="date" name="bis" value="${esc(t.bis || '')}"></label></div>
      <div class="zwei"><label class="feld"><span>Uhrzeit</span><input type="time" name="zeit" value="${esc(t.zeit || '')}"></label><label class="feld"><span>Ort</span><input name="ort" maxlength="80" value="${esc(t.ort || '')}"></label></div>
      <div class="gruppe" role="group"><span class="legende">Wer?</span><div class="wahl">${['a', 'b', 'k'].map(p => `<label class="wer-${p}"><input type="checkbox" name="wer[]" value="${p}" ${wer.includes(p) ? 'checked' : ''}><span>${esc(name(p))}</span></label>`).join('')}</div></div>
      ${istKind ? `<label class="feld"><span>Mitbringen</span><input name="mitbringen" maxlength="120" placeholder="z. B. Geschenk, Sportbeutel" value="${esc(t.mitbringen || '')}"></label>${fotoFeld(t.fotos)}`
        : `<label class="feld"><span>Notizen</span><textarea name="text" rows="1" maxlength="1000" placeholder="z. B. Badesachen und Kuchen mitbringen">${esc(t.text || '')}</textarea></label>`}
      <div class="gruppe" role="group"><span class="legende">Wiederholen</span>${wahl('wiederholung', [['', 'Einmalig'], ['woche', 'Jede Woche'], ['jahr', 'Jedes Jahr']], t.wiederholung || '')}</div>`,
    // Bis, Uhrzeit und Wiederholen ergeben erst mit einem Tag Sinn.
    geaendert: f => { if (istKind) fotoText(f); for (const x of [f.elements.bis, f.elements.zeit, ...f.elements.wiederholung]) x.disabled = !f.elements.datum.value; },
    speichern: async (w, weg) => {
      if (weg) { eintragWeg(quelle, t.id); return; }
      if (w.bis && w.bis < w.datum) throw new Error('„Bis“ liegt vor dem ersten Tag.');
      if (w.bis && l.tageBis(w.datum, w.bis) > 366) throw new Error('„Bis“ liegt mehr als ein Jahr später.');
      if (w.bis === w.datum) w.bis = '';
      const fotos = istKind ? await fotosAus(w, t.fotos) : t.fotos || [];
      const id = sp.setze(quelle, { ...t, fotos, titel: w.titel, datum: w.datum || null, bis: w.bis || '', zeit: w.zeit || '', wer: w['wer[]'] || [], ort: w.ort, text: w.text ?? t.text ?? '', mitbringen: w.mitbringen ?? t.mitbringen ?? '', wiederholung: w.wiederholung || '', kind: istKind, sorte: w.sorte || null, art: t.art || kindArt || null, von: t.von || ich() });
      hinweis(!w.datum ? 'Bei den Ideen abgelegt' : t.id ? 'Geändert' : 'Eingetragen');
      melde({ titel: t.id ? `Geändert: ${w.titel}` : istKind ? `Für ${name('k')}: ${w.titel}` : `${name(ich())}: ${w.titel}`, text: w.datum ? spanne(w) : 'Idee ohne festen Tag', dringend: w.datum === heute(), tag: id, tab: istKind ? 'kind' : 'planen' });
    } });
}
aktion('eintrag-neu', () => eintragZettel());
aktion('kind-neu', el => eintragZettel({}, el.dataset.id));
aktion('eintrag-auf', el => { const q = el.dataset.quelle, t = sp.hol(q, el.dataset.id); if (t) eintragZettel(t, null, q); });

aktion('zettel-auf', el => {
  const x = sp.hol('zettel', el.dataset.id);
  zettel({ titel: x ? 'Zettel' : `Zettel für ${name('k')}`, loeschen: Boolean(x), geaendert: fotoText,
    inhalt: `${fotoFeld(x?.fotos)}<label class="feld"><span>Worum geht's?</span><input name="titel" required maxlength="80" placeholder="z. B. Mitbringliste Sommerfest" value="${esc(x?.titel || '')}"></label><label class="feld"><span>Notiz</span><input name="text" maxlength="200" placeholder="z. B. Wir bringen Obst mit" value="${esc(x?.text || '')}"></label>`,
    speichern: async (w, weg) => {
      if (weg) { eintragWeg('zettel', x.id); return; }
      const fotos = await fotosAus(w, x?.fotos), id = sp.setze('zettel', { von: ich(), datum: heute(), ...x, titel: w.titel, text: w.text, fotos });
      hinweis('Zettel abgelegt');
      if (!x) melde({ titel: `Neuer Zettel für ${name('k')}`, text: w.titel, tag: id, tab: 'kind' });
    } });
});

/* ---------- Aufgaben ---------- */
const sortiert = a => [...a].sort((x, y) => l.dringlichkeit(x, heute()) - l.dringlichkeit(y, heute()) || (x.wann || '9').localeCompare(y.wann || '9'));
const aufgabeZeile = a => { const d = l.dringlichkeit(a, heute()); return `<li class="posten ${a.erledigt ? 'fertig' : ''}" data-wisch="${esc(a.id)}" data-wisch-art="aufgabe">${haken('aufgabe-ab', a.id, Boolean(a.erledigt), `${a.titel} erledigt`)}<div class="posten-text"><button class="posten-name" data-a="aufgabe-auf" data-id="${a.id}"><span class="strich">${esc(a.titel)}</span></button>${a.erledigt ? '' : `<div class="klein">${a.wann ? `<span class="${d <= 1 ? 'eilig' : ''}">${wannText(a.wann)}</span>` : ''}${a.wichtig ? '<span class="eilig">wichtig</span>' : ''}</div>`}</div>${a.wer ? punkt(a.wer) : ''}</li>`; };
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
      if (weg) { eintragWeg('aufgabe', a.id); return; }
      const id = sp.setze('aufgabe', { erledigt: null, von: ich(), ...a, titel: w.titel, wer: w.wer || null, wann: w.wann || null, wichtig: Boolean(w.wichtig) });
      if (!a || a.wer !== (w.wer || null)) melde({ titel: `Aufgabe: ${w.titel}`, text: [w.wer ? `für ${name(w.wer)}` : '', w.wann ? `bis ${wannText(w.wann)}` : ''].filter(Boolean).join(', '), dringend: w.wann === heute(), tag: id, tab: 'aufgaben' });
    } });
});

/* ---------- Woche (Startseite, Adresse bleibt #heute) ---------- */
export const start = () => {
  // Heute und die sechs Tage danach, damit auch am Samstag noch eine ganze Woche zu sehen ist.
  const h = heute(), ende = l.plusTage(h, 6);
  const t = zwischen(h, ende);
  const eilig = offeneArtikel().filter(a => l.dringlichkeit(a, h) <= 1).sort(l.nachDringlichkeit(h));
  const tun = sortiert(sp.alle('aufgabe').filter(a => !a.erledigt && l.dringlichkeit(a, h) <= 2 && (!a.wer || a.wer === ich())));
  const bald = baldLeer(), rest = offeneArtikel().length - eilig.length;
  // Ohne Mitteilungen bekommt niemand etwas mit. Darum steht das ganz oben, bis es an ist oder jemand ablehnt.
  const push = zustand.verbunden && zustand.push === 'aus' && !sp.geraet.get('push-nicht');
  return `<h1>Woche <small>${datumLang(h)} bis ${datumLang(ende)}</small></h1>
    ${push ? `<section class="klebezettel"><h2>Mitteilungen einschalten?</h2><p>Dann meldet sich Kasama, wenn ${esc(name(ich() === 'a' ? 'b' : 'a'))} etwas einträgt, morgens mit dem, was heute ansteht, und abends mit dem für morgen.</p><div class="paar"><button class="knopf stark" data-a="push-ein">Einschalten</button><button class="knopf still" data-a="push-nicht">Nicht jetzt</button></div></section>` : ''}
    ${eilig.length ? `<section><h2>Bitte mitbringen</h2><ul>${eilig.map(a => artikelZeile(a)).join('')}</ul></section>` : ''}
    ${t[0]?.tag === h ? '' : `<section class="tag"><h2>Heute <small>${datumLang(h)}</small></h2><p>${t.length ? 'Nichts geplant.' : 'Die ganze Woche ist noch frei.'}</p></section>`}${nachTagen(t)}
    ${tun.length ? `<section><h2>Für dich zu tun</h2><ul>${tun.map(aufgabeZeile).join('')}</ul></section>` : ''}
    ${bald.length ? `<section class="klebezettel"><h2>Wird bald leer</h2><ul>${leerKarten(bald)}</ul></section>` : ''}
    <section><h2>Einkauf</h2><p>${rest > 0 ? `${rest === 1 ? 'Eine Sache' : `${rest} Sachen`} ${eilig.length ? 'außerdem ' : ''}auf der Liste.` : eilig.length ? 'Sonst nichts auf der Liste.' : 'Die Liste ist leer.'}</p><button class="knopf" data-a="tab" data-id="einkauf">Zur Einkaufsliste</button></section>`;
};
