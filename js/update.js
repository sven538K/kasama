// Neue Version der App: sucht beim Öffnen, beim Zurückkommen und jede halbe Stunde. Geladen wird erst auf Antippen.
import { aktion } from './ui.js';
let reg = null, bereit = false, sofort = false;

const laden = () => location.reload();
function melden() {
  if (document.getElementById('update')) return;
  document.body.insertAdjacentHTML('beforeend', '<div id="update" class="update" role="status"><span>Neue Version da</span><button data-a="update-laden">Jetzt laden</button></div>');
}
export async function updatesStarten() {
  if (!('serviceWorker' in navigator)) return;
  const hatteAlte = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hatteAlte) return; bereit = true; if (sofort) laden(); else melden(); });
  const schau = () => { if (document.visibilityState === 'visible' && navigator.onLine) reg?.update().catch(() => {}); };
  document.addEventListener('visibilitychange', schau); addEventListener('pageshow', schau); setInterval(schau, 30 * 60 * 1000);
  reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => null);
}
aktion('update-laden', laden);
aktion('update-suchen', async el => {
  if (bereit) { laden(); return; }
  el.disabled = true; el.textContent = 'Suche läuft';
  const sag = t => { sofort = false; el.disabled = false; el.textContent = t; };
  if (!reg) { laden(); return; }
  sofort = true;
  try { await reg.update(); } catch { sag('Keine Verbindung, nochmal versuchen'); return; }
  const neu = reg.installing || reg.waiting;
  if (!neu) { if (!bereit) sag('Du hast die neueste Version'); return; }
  el.textContent = 'Update wird geladen';
  neu.addEventListener('statechange', () => { if (neu.state === 'redundant' && !bereit) sag('Hat nicht geklappt, nochmal versuchen'); });
});
