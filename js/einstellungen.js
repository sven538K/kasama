import * as sp from './speicher.js';
import * as ab from './abgleich.js';
import { esc, familie, ich, name, wahl, icon, aktion, zettel, zettelZu, hinweis } from './ui.js';

const namenFelder = f => [['a', 'Dein Name'], ['b', 'Partnerin oder Partner'], ['k', 'Euer Kind']].map(([k, t]) => `<label class="feld"><span>${t}</span><input name="${k}" required maxlength="20" autocomplete="off" value="${esc(f[k])}"></label>`).join('');
const anmeldeFelder = '<label class="feld"><span>E-Mail</span><input name="email" type="email" autocomplete="username" required></label><label class="feld"><span>Passwort</span><input name="passwort" type="password" autocomplete="current-password" required></label>';

let zeichne = () => {}; export const verbinde = f => { zeichne = f; };
export const brauchtEinrichtung = () => !ich() || !familie().a || (ab.eingerichtet && !ab.zustand.angemeldet && !sp.geraet.get('ohne-konto'));

export function willkommen() {
  const kopf = t => `<div class="willkommen"><h1>Kasama</h1><p>${t}</p>`;
  if (ab.eingerichtet && !ab.zustand.angemeldet) return `${kopf('Melde dich an, damit ihr dieselbe Liste seht.')}<form data-f="login">${anmeldeFelder}<p class="fehler" role="alert" hidden></p><button class="knopf stark">Anmelden</button></form></div>`;
  if (familie().a) return `${kopf('Wer benutzt dieses Handy?')}<div class="paar">${['a', 'b'].map(p => `<button class="knopf stark" data-a="ich-bin" data-id="${p}">${esc(name(p))}</button>`).join('')}</div></div>`;
  return `${kopf('Euer gemeinsames Heft für Einkauf, Termine und alles dazwischen. Wer schreibt hier mit?')}<form data-f="namen">${namenFelder(familie())}<button class="knopf stark">Heft aufschlagen</button></form></div>`;
}
aktion('ich-bin', el => { sp.geraet.set('ich', el.dataset.id); zeichne(); });
export const formulare = {
  namen: w => { sp.geraet.set('ich', 'a'); sp.setze('einst', { a: w.a, b: w.b, k: w.k }, 'einst-familie'); zeichne(); },
  login: async w => { await ab.anmelden(w.email, w.passwort); zeichne(); },
};

aktion('einstellungen', async () => {
  const an = ab.zustand.angemeldet && await ab.pushAn().catch(() => false), z = ab.zustand;
  zettel({ titel: 'Einstellungen',
    inhalt: `${namenFelder(familie())}<div class="gruppe" role="group"><span class="legende">Dieses Handy gehört</span>${wahl('ich', [['a', name('a'), 'wer-a'], ['b', name('b'), 'wer-b']], ich())}</div>
      <section><h3>Abgleich</h3>${!ab.eingerichtet ? '<p>Noch nicht eingerichtet. Einträge bleiben auf diesem Gerät. Die Anleitung steht in der README.</p>' : z.fehler ? `<p class="fehler">${esc(z.fehler)}</p>` : `<p>${z.angemeldet ? 'Verbunden.' : 'Nicht angemeldet.'}${sp.offen.size ? ` ${sp.offen.size} Einträge warten auf Netz.` : ''}</p>`}
      ${z.angemeldet ? `<div class="paar"><button type="button" class="knopf" data-a="push">${an ? 'Mitteilungen ausschalten' : 'Mitteilungen einschalten'}</button><button type="button" class="knopf still" data-a="abmelden">Abmelden</button></div>` : ''}</section>
      <section><h3>Sicherung</h3><p>Fotos sind in der Datei nicht enthalten.</p><div class="paar"><button type="button" class="knopf" data-a="sichern">Als Datei speichern</button><label class="knopf still">Datei einlesen<input type="file" accept="application/json,.json" class="nur-lesen" id="einlesen"></label></div></section>`,
    speichern: w => { sp.geraet.set('ich', w.ich); sp.setze('einst', { a: w.a, b: w.b, k: w.k }, 'einst-familie'); zeichne(); } });
});
aktion('push', async el => {
  try { if (el.textContent.includes('aus')) { await ab.pushAus(); el.textContent = 'Mitteilungen einschalten'; } else { await ab.pushEin(); el.textContent = 'Mitteilungen ausschalten'; hinweis('Mitteilungen sind an'); } }
  catch (e) { const p = document.querySelector('#zettel form > .fehler'); p.textContent = e.message; p.hidden = false; }
});
aktion('abmelden', async () => { await ab.abmelden(); zettelZu(); zeichne(); });
aktion('sichern', () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([sp.ausfuhr()], { type: 'application/json' }));
  a.download = 'kasama-sicherung.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'einlesen' || !e.target.files[0]) return;
  try { sp.einfuhr(await e.target.files[0].text()); zettelZu(); hinweis('Sicherung eingelesen'); }
  catch { const p = document.querySelector('#zettel form > .fehler'); p.textContent = 'Diese Datei ist keine Kasama-Sicherung.'; p.hidden = false; }
});
