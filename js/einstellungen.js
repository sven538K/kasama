import * as sp from './speicher.js';
import * as ab from './abgleich.js';
import { esc, familie, ich, name, wahl, icon, aktion, zettel, zettelZu, hinweis } from './ui.js';

const namenFelder = (f, welche = 'abk') => [['a', 'Dein Name'], ['b', 'Partnerin oder Partner'], ['k', 'Euer Kind']].filter(([k]) => welche.includes(k)).map(([k, t]) => `<label class="feld"><span>${t}</span><input name="${k}" required maxlength="20" autocomplete="off" value="${esc(f[k])}"></label>`).join('');
const schluesselFeld = '<label class="feld"><span>Schlüssel</span><input name="schluessel" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required></label>';
let mitSchluessel = false;

let zeichne = () => {}; export const verbinde = f => { zeichne = f; };
export const brauchtEinrichtung = () => !ich() || !familie().a;

export function willkommen() {
  const kopf = t => `<div class="willkommen"><h1>Kasama</h1><p>${t}</p>`;
  if (mitSchluessel) return `${kopf('Füg den Schlüssel vom anderen Handy ein. Dann seht ihr dieselbe Liste.')}<form data-f="verbinden">${schluesselFeld}<p class="fehler" role="alert" hidden></p><button class="knopf stark">Verbinden</button></form><button class="textknopf" data-a="ohne-schluessel">Zurück</button></div>`;
  if (familie().a) return `${kopf('Wer benutzt dieses Handy?')}<div class="paar">${['a', 'b'].map(p => `<button class="knopf stark" data-a="ich-bin" data-id="${p}">${esc(name(p))}</button>`).join('')}</div></div>`;
  return `${kopf('Euer gemeinsames Heft für Einkauf, Pläne und alles dazwischen. Wer schreibt hier mit?')}<form data-f="namen">${namenFelder(familie())}<button class="knopf stark">Heft aufschlagen</button></form>${ab.eingerichtet ? '<button class="textknopf" data-a="mit-schluessel">Ich habe schon einen Schlüssel</button>' : ''}</div>`;
}
aktion('ich-bin', el => { sp.geraet.set('ich', el.dataset.id); zeichne(); ab.pushZuordnen().catch(() => {}); });
aktion('mit-schluessel', () => { mitSchluessel = true; zeichne(); });
aktion('ohne-schluessel', () => { mitSchluessel = false; zeichne(); });
export const formulare = {
  namen: w => { sp.geraet.set('ich', 'a'); sp.setze('einst', { a: w.a, b: w.b, k: w.k }, 'einst-familie'); zeichne(); },
  verbinden: async w => { await ab.verbinden(w.schluessel); mitSchluessel = false; zeichne(); },
};

aktion('einstellungen', async () => {
  const an = ab.zustand.verbunden && await ab.pushAn().catch(() => false), z = ab.zustand;
  zettel({ titel: 'Einstellungen',
    inhalt: `<div class="zwei">${namenFelder(familie(), 'ab')}</div><div class="zwei">${namenFelder(familie(), 'k')}<div class="gruppe" role="group"><span class="legende">Reiter</span>${wahl('seite', [['links', 'Links'], ['rechts', 'Rechts']], sp.geraet.get('seite') || 'links')}</div></div><div class="gruppe" role="group"><span class="legende">Dieses Handy gehört</span>${wahl('ich', [['a', name('a'), 'wer-a'], ['b', name('b'), 'wer-b']], ich())}</div>
      <section><div class="zeilenkopf"><h3>Gemeinsame Liste</h3>${z.fehler ? `<p class="fehler">${esc(z.fehler)}</p>` : `<p>${z.verbunden ? 'Verbunden.' : 'Einträge bleiben nur auf diesem Handy.'}${z.verbunden && sp.offen.size ? ` ${sp.offen.size} Einträge warten auf Netz.` : ''}</p>`}</div>
      <div class="paar">${z.verbunden ? `<button type="button" class="knopf" data-a="push" ${an ? 'data-an="1"' : ''}>${an ? 'Mitteilungen ausschalten' : 'Mitteilungen einschalten'}</button>${an ? '<button type="button" class="knopf still" data-a="push-probe">Probe senden</button>' : ''}<button type="button" class="knopf still" data-a="schluessel-kopieren">Schlüssel kopieren</button>${z.abgelehnt ? '<button type="button" class="knopf" data-a="verbinden">Neuen Schlüssel eintragen</button>' : ''}<button type="button" class="knopf still" data-a="trennen">Trennen</button>` : '<button type="button" class="knopf" data-a="verbinden">Handys verbinden</button>'}</div></section>
      <section><div class="zeilenkopf"><h3>Sicherung</h3><p>Fotos sind nicht enthalten.</p></div><div class="paar"><button type="button" class="knopf" data-a="sichern">Als Datei speichern</button><label class="knopf still">Datei einlesen<input type="file" accept="application/json,.json" class="nur-lesen" id="einlesen"></label></div></section>
      <section class="zeilenkopf"><h3>App</h3><button type="button" class="knopf" data-a="update-suchen">Nach Updates suchen</button></section>`,
    speichern: w => {
      const f = familie(), wechsel = w.ich !== ich(); sp.geraet.set('ich', w.ich); sp.geraet.set('seite', w.seite);
      if (['a', 'b', 'k'].some(k => w[k] !== f[k])) sp.setze('einst', { a: w.a, b: w.b, k: w.k }, 'einst-familie');
      zeichne(); if (wechsel) ab.pushZuordnen().catch(() => {});
    } });
});
aktion('push', async el => {
  el.disabled = true;
  try {
    if (el.dataset.an) { await ab.pushAus(); zettelZu(); hinweis('Mitteilungen sind aus'); }
    else { await ab.pushEin(); zettelZu(); hinweis(UNTERWEGS, null, 8000); }
  } catch (e) { const p = document.querySelector('#zettel form > .fehler'); p.textContent = e.message; p.hidden = false; }
  el.disabled = false;
});
const UNTERWEGS = 'Eine Probe ist unterwegs, das dauert etwa eine Minute';
aktion('push-probe', () => { ab.probe(); zettelZu(); hinweis(UNTERWEGS, null, 8000); });
// Dasselbe von der Karte auf der Startseite aus.
aktion('push-ein', async el => {
  el.disabled = true;
  try { await ab.pushEin(); hinweis(UNTERWEGS, null, 8000); } catch (e) { hinweis(e.message, null, 10000); }
  el.disabled = false;
});
aktion('push-nicht', () => { sp.geraet.set('push-nicht', true); zeichne(); hinweis('Du findest sie jederzeit in den Einstellungen'); });
aktion('trennen', async () => { await ab.trennen(); zettelZu(); zeichne(); hinweis('Dieses Handy ist getrennt. Die Einträge bleiben hier.'); });
aktion('verbinden', () => zettel({ titel: 'Handys verbinden', knopf: 'Verbinden', inhalt: `${schluesselFeld}<p class="tipp">Den Schlüssel erstellst du auf GitHub. Auf dem anderen Handy trägst du danach denselben ein.</p>`,
  speichern: async w => { await ab.verbinden(w.schluessel); zeichne(); hinweis('Verbunden'); } }));
aktion('schluessel-kopieren', async el => {
  try { await navigator.clipboard.writeText(ab.zeigeSchluessel()); el.textContent = 'Kopiert, nur direkt weitergeben'; }
  catch { el.textContent = 'Kopieren geht hier nicht'; }
});
aktion('sichern', () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([sp.ausfuhr()], { type: 'application/json' }));
  a.download = 'kasama-sicherung.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'einlesen' || !e.target.files[0]) return;
  try { sp.einfuhr(await e.target.files[0].text()); zettelZu(); hinweis('Sicherung eingelesen'); }
  catch { const p = document.querySelector('#zettel form > .fehler'); p.textContent = 'Diese Datei ist keine Kasama-Sicherung.'; p.hidden = false; }
});
