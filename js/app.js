import * as sp from './speicher.js';
import * as einkauf from './einkauf.js';
import * as kal from './kalender.js';
import * as einst from './einstellungen.js';
import { starten, zustand } from './abgleich.js';
import { aktionen, aktion, hinweis, esc, name, icon, heute, zettelStarten, werte } from './ui.js';
import { fuelle, raeumeAuf } from './fotos.js';
import { dringlichkeit } from './logik.js';
import { wischen } from './wischen.js';
import { updatesStarten } from './update.js';
import { packenStarten } from './packen.js';

const TABS = {
  heute: ['Woche', kal.start], einkauf: ['Einkauf', einkauf.einkauf], planen: ['Pläne', kal.planen],
  kind: [null, kal.kind], aufgaben: ['Aufgaben', kal.aufgaben],
};
const blatt = document.getElementById('blatt'), register = document.getElementById('register');
// Ältere Mitteilungen zeigen noch auf #termine.
const ausHash = () => { const h = location.hash.slice(1).replace(/^termine$/, 'planen'); return Object.hasOwn(TABS, h) ? h : 'heute'; };
let tab = ausHash();

/* Papierstück über den gewählten Reiter legen. Beim ersten Mal und beim Drehen des Handys ohne Bewegung. */
let registerStand = '';
const lasche = document.querySelector('#lasche');
function legeLasche(gleiten) {
  const r = register.querySelector('[aria-current]'); if (!r) return;
  const oben = r.getBoundingClientRect().top - register.getBoundingClientRect().top;
  lasche.classList.toggle('gleitet', gleiten && lasche.style.getPropertyValue('--h') !== '');
  lasche.style.setProperty('--y', `${oben}px`); lasche.style.setProperty('--h', `${r.offsetHeight}px`);
}
new ResizeObserver(() => legeLasche(false)).observe(register);

function zeichne() {
  document.body.classList.toggle('neu-hier', einst.brauchtEinrichtung());
  document.body.classList.toggle('rechts', sp.geraet.get('seite') === 'rechts');
  document.body.dataset.tab = tab;
  if (einst.brauchtEinrichtung()) { if (!blatt.querySelector('form')?.contains(document.activeElement)) blatt.innerHTML = einst.willkommen(); register.innerHTML = registerStand = ''; return; }
  const eilig = einkauf.offeneArtikel().filter(a => dringlichkeit(a, heute()) === 0).length;
  const reiter = Object.entries(TABS).map(([k, [t]]) => `<a href="#${k}" class="reiter r-${k}"><span>${esc(t || name('k'))}</span>${k === 'einkauf' && eilig ? `<b aria-label="${eilig} heute nötig">${eilig}</b>` : ''}</a>`).join('') + `<button class="reiter mini" data-a="einstellungen" aria-label="Einstellungen">${icon('zahnrad')}</button>`;
  // Nur neu bauen, wenn sich etwas geändert hat. So kann der Wechsel weich laufen.
  if (reiter !== registerStand) register.innerHTML = registerStand = reiter;
  for (const r of register.children) r.classList.contains(`r-${tab}`) ? r.setAttribute('aria-current', 'page') : r.removeAttribute('aria-current');
  legeLasche(true);
  blatt.innerHTML = `<div class="seite">${TABS[tab][1]()}</div>`;
  fuelle(blatt);
}
const wechsle = () => { const neu = ausHash(); if (neu !== tab) { tab = neu; zeichne(); blatt.scrollTop = 0; blatt.focus({ preventScroll: true }); } };
[einkauf, kal, einst].forEach(m => m.verbinde(zeichne));
// Textgröße aus den iPhone-Einstellungen übernehmen (Standard dort: 17). Kleiner als normal geht nicht, sonst zoomt Safari in jedes Eingabefeld.
function textgroesse() {
  if (!CSS.supports('-webkit-touch-callout', 'none')) return;
  const p = document.createElement('span'); p.style.font = '-apple-system-body'; p.style.position = 'absolute'; document.body.append(p);
  const f = Math.min(2, Math.max(1, parseFloat(getComputedStyle(p).fontSize) / 17 || 1)); p.remove();
  document.documentElement.style.fontSize = f === 1 ? '' : `${f * 100}%`; document.documentElement.classList.toggle('gross', f >= 1.3);
}
textgroesse(); document.addEventListener('visibilitychange', () => { if (!document.hidden) textgroesse(); });
wischen(blatt, (id, art) => art ? kal.eintragWeg(art, id) : einkauf.artikelWeg(id));
packenStarten();
aktion('tab', el => { location.hash = el.dataset.id; });

addEventListener('hashchange', wechsle);
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  aktionen[el.dataset.a]?.(el, e);
});
blatt.addEventListener('submit', async e => {
  const art = e.target.dataset.f; if (!art) return; e.preventDefault();
  const fehler = e.target.querySelector('.fehler'), k = e.submitter; k.disabled = true; k.focus(); document.activeElement.blur();
  try { await einst.formulare[art](werte(e.target)); } catch (x) { if (fehler) { fehler.textContent = x.message; fehler.hidden = false; } }
  k.disabled = false;
});
let tagJetzt = heute();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && tagJetzt !== heute()) { tagJetzt = heute(); zeichne(); } });

let gewarnt = false;
addEventListener('abgleich', () => { if (zustand.abgelehnt && !gewarnt) { gewarnt = true; hinweis('Euer Schlüssel ist abgelaufen. Trag in den Einstellungen einen neuen ein.', null, 12000); } });
sp.beiAenderung(zeichne); addEventListener('mitteilungen', zeichne);
zettelStarten(); zeichne(); starten();
// Einmal je Handy, und erst wenn die App wirklich zu sehen ist.
function umzugMelden() {
  if (document.hidden || einst.brauchtEinrichtung() || sp.geraet.get('umzug')) return;
  sp.geraet.set('umzug', true); hinweis('Umzug war erfolgreich', null, 8000);
}
umzugMelden(); document.addEventListener('visibilitychange', umzugMelden);
import('./abgleich.js').then(a => { if (!a.eingerichtet) raeumeAuf().catch(() => {}); });
navigator.storage?.persist?.();
updatesStarten();
