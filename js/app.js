import * as sp from './speicher.js';
import * as einkauf from './einkauf.js';
import * as kal from './kalender.js';
import * as einst from './einstellungen.js';
import { starten, zustand } from './abgleich.js';
import { aktionen, aktion, hinweis, esc, name, icon, heute, zettelStarten, werte } from './ui.js';
import { fuelle, raeumeAuf } from './fotos.js';
import { dringlichkeit } from './logik.js';

const TABS = {
  heute: ['Heute', kal.start], einkauf: ['Einkauf', einkauf.einkauf], termine: ['Termine', kal.termine],
  kind: [null, kal.kind], aufgaben: ['Aufgaben', kal.aufgaben], planen: ['Planen', kal.planen],
};
const blatt = document.getElementById('blatt'), register = document.getElementById('register');
const ausHash = () => TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'heute';
let tab = ausHash();

function zeichne() {
  document.body.classList.toggle('neu-hier', einst.brauchtEinrichtung());
  document.body.dataset.tab = tab;
  if (einst.brauchtEinrichtung()) { if (!blatt.querySelector('form')?.contains(document.activeElement)) blatt.innerHTML = einst.willkommen(); register.innerHTML = ''; return; }
  const eilig = einkauf.offeneArtikel().filter(a => dringlichkeit(a, heute()) === 0).length;
  register.innerHTML = Object.entries(TABS).map(([k, [t]]) => `<a href="#${k}" class="reiter r-${k}" ${k === tab ? 'aria-current="page"' : ''}><span>${esc(t || name('k'))}</span>${k === 'einkauf' && eilig ? `<b aria-label="${eilig} heute nötig">${eilig}</b>` : ''}</a>`).join('');
  const tippt = document.activeElement?.id === 'suche', stelle = tippt ? document.activeElement.selectionStart : 0;
  blatt.innerHTML = `<button class="rund einst" data-a="einstellungen" aria-label="Einstellungen">${icon('zahnrad')}</button>${TABS[tab][1]()}`;
  fuelle(blatt);
  if (tippt) { const s = document.getElementById('suche'); s?.focus(); s?.setSelectionRange(stelle, stelle); }
}
const wechsle = () => { const neu = ausHash(); if (neu !== tab) { tab = neu; einkauf.sucheSetzen(''); zeichne(); blatt.scrollTop = 0; blatt.focus({ preventScroll: true }); } };
[einkauf, kal, einst].forEach(m => m.verbinde(zeichne));
aktion('tab', el => { location.hash = el.dataset.id; });

addEventListener('hashchange', wechsle);
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  aktionen[el.dataset.a]?.(el, e);
});
blatt.addEventListener('input', e => { if (e.target.id === 'suche') einkauf.sucheSetzen(e.target.value); });
blatt.addEventListener('keydown', e => { if (e.target.id === 'suche' && e.key === 'Enter') { e.preventDefault(); einkauf.neuAusSuche(); } });
blatt.addEventListener('submit', async e => {
  const art = e.target.dataset.f; if (!art) return; e.preventDefault();
  const fehler = e.target.querySelector('.fehler'), k = e.submitter; k.disabled = true; k.focus(); document.activeElement.blur();
  try { await einst.formulare[art](werte(e.target)); } catch (x) { if (fehler) { fehler.textContent = x.message; fehler.hidden = false; } }
  k.disabled = false;
});
let tagJetzt = heute();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && tagJetzt !== heute()) { tagJetzt = heute(); einkauf.ladeAngebote().then(zeichne); } });

let gewarnt = false;
addEventListener('abgleich', () => { if (zustand.abgelehnt && !gewarnt) { gewarnt = true; hinweis('Euer Schlüssel ist abgelaufen. Trag in den Einstellungen einen neuen ein.', null, 12000); } });
sp.beiAenderung(zeichne);
zettelStarten(); zeichne(); starten();
import('./abgleich.js').then(a => { if (!a.eingerichtet) raeumeAuf().catch(() => {}); });
einkauf.ladeAngebote().then(zeichne);
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
