// Zeilen mit data-wisch="<id>" nach links wischen, data-wisch-art sagt, was es ist (ohne: Artikel). Löschen geht weiterhin auch über den Eintrag selbst.
export function wischen(flaeche, weg) {
  let zeile = null, x0 = 0, y0 = 0, x = 0, t0 = 0, aktiv = false, klickSperre = 0;
  const zurueck = () => { const z = zeile; zeile = null; aktiv = false; if (!z) return; z.classList.remove('zieht', 'reif'); z.style.setProperty('--x', '0px'); setTimeout(() => { if (z !== zeile) z.classList.remove('wischt'); }, 200); };
  flaeche.addEventListener('pointerdown', e => {
    if (!e.isPrimary) { zurueck(); return; }
    if (e.button) return;
    zeile = e.target.closest('[data-wisch]'); x0 = e.clientX; y0 = e.clientY; x = 0; t0 = e.timeStamp; aktiv = false;
  });
  flaeche.addEventListener('pointermove', e => {
    if (!zeile || !e.isPrimary) return;
    if (!zeile.isConnected) { zeile = null; aktiv = false; return; }
    const dx = x0 - e.clientX, dy = Math.abs(e.clientY - y0);
    if (!aktiv) {
      if (dy > 10 || dx < -10) { zeile = null; return; }
      if (dx < 10 || dx < dy * 1.5) return;
      aktiv = true; zeile.classList.add('wischt', 'zieht'); zeile.setPointerCapture(e.pointerId);
    }
    x = Math.max(0, dx - 10);
    zeile.style.setProperty('--x', `${x}px`); zeile.classList.toggle('reif', x > zeile.offsetWidth * .35);
  });
  flaeche.addEventListener('pointerup', e => {
    if (!aktiv) { zeile = null; return; }
    klickSperre = e.timeStamp + 350;
    const z = zeile, schnell = x > 50 && x / (e.timeStamp - t0) > .6;
    if (x <= z.offsetWidth * .35 && !schnell) { zurueck(); return; }
    zeile = null; aktiv = false; z.classList.remove('zieht'); z.classList.add('reif'); z.style.setProperty('--x', `${z.offsetWidth}px`);
    setTimeout(() => weg(z.dataset.wisch, z.dataset.wischArt), 180);
  });
  flaeche.addEventListener('pointercancel', zurueck);
  // Nach dem Wischen darf der Finger nicht noch den Eintrag öffnen.
  flaeche.addEventListener('click', e => { if (e.timeStamp < klickSperre) { e.stopPropagation(); e.preventDefault(); } }, true);
}
