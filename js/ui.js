import * as sp from './speicher.js';
import * as fotos from './fotos.js';
import { iso, tageBis, wochentag } from './logik.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const heute = () => iso(new Date());
const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const tagName = s => TAGE[wochentag(s)];
export const datumLang = s => `${+s.slice(8)}. ${MON[+s.slice(5, 7) - 1]}`;
export const datumKurz = s => `${+s.slice(8)}.${+s.slice(5, 7)}.`;
export function wannText(s) {
  const n = tageBis(heute(), s);
  if (n < -1) return `seit ${datumKurz(s)} überfällig`;
  return n === -1 ? 'seit gestern' : n === 0 ? 'heute' : n === 1 ? 'morgen' : n < 7 ? tagName(s) : `${tagName(s).slice(0, 2)}, ${datumKurz(s)}`;
}
export const dauer = t => t >= 56 ? `${Math.round(t / 30.4)} Monate` : t >= 21 ? `${Math.round(t / 7)} Wochen` : t === 1 ? '1 Tag' : `${t} Tage`;

/* ---------- Familie ---------- */
export const familie = () => sp.hol('einst', 'einst-familie') || { a: '', b: '', k: '' };
export const ich = () => sp.geraet.get('ich');
export const name = p => familie()[p] || { a: 'Person 1', b: 'Person 2', k: 'Kind' }[p] || '';
export const punkt = p => p ? `<span class="wer wer-${esc(p)}" title="${esc(name(p))}">${esc(name(p).slice(0, 1).toUpperCase())}</span>` : '';

/* ---------- Bausteine ---------- */
const I = {
  notiz: '<path d="M5 7h14M5 12h14M5 17h8"/>', filter: '<path d="M4 6h16M7 12h10M10 18h4"/>', plus: '<path d="M12 5v14M5 12h14"/>', zu: '<path d="M6 6l12 12M18 6L6 18"/>', zahnrad: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>',
  links: '<path d="M14 6l-6 6 6 6"/>', rechts: '<path d="M10 6l6 6-6 6"/>', stift: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>', extern: '<path d="M14 5h5v5M19 5l-8 8M11 6H5v13h13v-6"/>', kamera: '<path d="M4 8h4l1.5-2.5h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.4"/>', ort: '<path d="M12 21s6-6 6-11a6 6 0 10-12 0c0 5 6 11 6 11z"/><circle cx="12" cy="10" r="2"/>',
};
export const icon = n => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
export const wahl = (feld, optionen, wert) => `<div class="wahl" role="radiogroup">${optionen.map(([v, t, k = '']) =>
  `<label ${k === 'mehr' ? 'hidden' : `class="${k}"`}><input type="radio" name="${feld}" value="${esc(v)}" ${String(wert ?? '') === String(v) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;
export const leer = (text, knopf = '') => `<div class="leer"><p>${text}</p>${knopf}</div>`;
export const haken = (aktion, id, an, text) => `<button class="haken" role="checkbox" aria-checked="${an}" data-a="${aktion}" data-id="${esc(id)}" aria-label="${esc(text)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l5 5L20 6"/></svg></button>`;

/* ---------- Fotos ---------- */
export const fotoReihe = ids => ids?.length ? `<div class="fotos">${ids.map((id, i) => `<button type="button" data-a="foto-gross" data-id="${esc(id)}" data-alle="${esc(ids.join(','))}" aria-label="Foto ${i + 1} groß ansehen"><img data-foto="${esc(id)}" alt=""></button>`).join('')}</div>` : '';
export const fotoFeld = (ids = []) => `<div class="gruppe fotofeld" role="group"><span class="legende">Fotos</span><div class="fotos">${ids.map(id => `<span><button type="button" data-a="foto-gross" data-id="${esc(id)}" data-alle="${esc(ids.join(','))}" aria-label="Foto groß ansehen"><img data-foto="${esc(id)}" alt=""></button><label><input type="checkbox" name="fotoweg[]" value="${esc(id)}"> entfernen</label></span>`).join('')}</div>
  <label class="knopf">${icon('kamera')}<span class="fototext">Foto aufnehmen oder wählen</span><input class="nur-lesen" type="file" name="fotos[]" accept="image/*" multiple></label></div>`;
export const fotoText = f => { const n = f.elements['fotos[]']?.files.length; f.querySelector('.fototext').textContent = n ? `${n} ${n === 1 ? 'Foto' : 'Fotos'} ausgewählt` : 'Foto aufnehmen oder wählen'; };
// Speichert neue Fotos und liefert die vollständige Liste zurück.
export async function fotosAus(w, alt = []) {
  const weg = w['fotoweg[]'] || [], neu = (w['fotos[]'] || []).filter(d => d instanceof File && d.size);
  const ids = [...alt.filter(id => !weg.includes(id)), ...await fotos.speichere(neu)];
  fotos.verwerfe(weg);
  return ids;
}

/* ---------- Aktionen ---------- */
export const aktionen = {};
export const aktion = (n, f) => { aktionen[n] = f; };

const z = () => document.getElementById('zettel');
let beimSpeichern = null, beimAendern = null;
export function zettel({ titel, inhalt, knopf = 'Speichern', loeschen = false, speichern, geaendert }) {
  beimSpeichern = speichern; beimAendern = geaendert || null;
  z().innerHTML = `<form><header><h2 id="zettel-titel" tabindex="-1">${esc(titel)}</h2><button type="button" class="rund" data-a="zettel-zu" aria-label="Schließen">${icon('zu')}</button></header>
    <div class="zettel-inhalt">${inhalt}</div><p class="fehler" role="alert" hidden></p>
    <footer>${loeschen ? '<button type="submit" value="loeschen" class="knopf still" formnovalidate>Löschen</button>' : ''}${knopf ? `<button type="submit" value="ok" class="knopf stark">${esc(knopf)}</button>` : ''}</footer></form>`;
  z().querySelectorAll('.gruppe').forEach(g => g.setAttribute('aria-label', g.querySelector('.legende').textContent));
  if (!z().open) z().showModal();
  z().scrollTop = 0; fotos.fuelle(z());
  const f = z().querySelector('form'); beimAendern?.(f);
  (z().querySelector('[autofocus]') || z().querySelector('#zettel-titel')).focus();
}
export const zettelZu = () => z().close();
aktion('zettel-zu', zettelZu);
export const werte = f => Object.fromEntries([...new Set([...new FormData(f).keys()])].map(k => { const a = new FormData(f).getAll(k); return [k, k.endsWith('[]') ? a : String(a[0]).trim()]; }));
export function zettelStarten() {
  const d = z();
  d.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, fehler = f.querySelector('.fehler'), knopf = e.submitter;
    if (knopf) knopf.disabled = true;
    try { if (await beimSpeichern?.(werte(f), knopf?.value === 'loeschen') !== false) zettelZu(); }
    catch (x) { fehler.textContent = x.message; fehler.hidden = false; }
    if (knopf) knopf.disabled = false;
  });
  d.addEventListener('input', e => { const f = e.target.closest('form'); if (f) beimAendern?.(f); });
  d.addEventListener('click', e => { if (e.target === d) zettelZu(); });
}

aktion('foto-gross', async el => {
  const ids = el.dataset.alle.split(','), d = document.getElementById('bild'); let i = ids.indexOf(el.dataset.id);
  const zeig = async () => {
    const u = await fotos.url(ids[i]).catch(() => null);
    d.innerHTML = `<button class="rund" data-a="bild-zu" aria-label="Schließen">${icon('zu')}</button>${u ? `<div><img src="${u}" alt="Foto ${i + 1} von ${ids.length}"></div>` : '<p>Das Foto ist noch nicht auf diesem Handy. Mit Netz lädt es nach.</p>'}${ids.length > 1 ? `<nav><button class="rund" data-b="-1" aria-label="Foto davor">${icon('links')}</button><span>${i + 1} von ${ids.length}</span><button class="rund" data-b="1" aria-label="Foto danach">${icon('rechts')}</button></nav>` : ''}`;
    // Antippen vergrößert, damit man auch Kleingedrucktes lesen kann.
    d.querySelector('img')?.addEventListener('click', e => e.target.classList.toggle('nah'));
    d.querySelectorAll('[data-b]').forEach(b => b.addEventListener('click', () => { i = (i + +b.dataset.b + ids.length) % ids.length; zeig(); }));
  };
  await zeig(); d.showModal();
});
aktion('bild-zu', () => document.getElementById('bild').close());

let uhr, rueck = null;
// Mit "Rückgängig" bleibt der Hinweis stehen, bis woanders getippt wird. Reine Meldungen gehen von selbst.
export function hinweis(text, zurueck = null, dauer = 3000) {
  const h = document.getElementById('hinweis'); rueck = zurueck; fotos.halte(Boolean(zurueck)); clearTimeout(uhr);
  h.innerHTML = `<span>${esc(text)}</span>${zurueck ? '<button data-a="zurueck">Rückgängig</button>' : ''}`;
  h.classList.add('da'); if (!zurueck) uhr = setTimeout(() => h.classList.remove('da'), dauer);
}
addEventListener('click', e => { if (!rueck || e.target.closest?.('#hinweis')) return; rueck = null; fotos.halte(false); document.getElementById('hinweis').classList.remove('da'); }, true);
aktion('zurueck', () => { rueck?.(); rueck = null; fotos.halte(false); document.getElementById('hinweis').classList.remove('da'); });
