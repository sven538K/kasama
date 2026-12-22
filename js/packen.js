/* Knöpfe so breit wie ihr Wort, jede Zeile geht genau bis zum Rand.
   Die Reihenfolge bleibt. Umbrochen wird so, dass über alle Zeilen möglichst wenig Platz übrig ist,
   der Rest verteilt sich nach Wortlänge, damit kurze Wörter kleine Knöpfe bleiben. */
export function zeilen(breiten, platz, luecke) {
  const n = breiten.length, kosten = [0], von = [0];
  for (let bis = 1; bis <= n; bis++) {
    kosten[bis] = Infinity;
    for (let ab = bis - 1, summe = -luecke; ab >= 0; ab--) {
      summe += Math.min(breiten[ab], platz) + luecke;
      if (summe > platz && ab < bis - 1) break;
      const rest = Math.max(0, platz - summe), k = kosten[ab] + rest * rest / (bis - ab);
      if (k < kosten[bis]) { kosten[bis] = k; von[bis] = ab; }
    }
  }
  const fertig = [];
  for (let bis = n; bis > 0; bis = von[bis]) {
    const teil = breiten.slice(von[bis], bis).map(b => Math.min(b, platz));
    const faktor = Math.max(1, (platz - luecke * (teil.length - 1)) / teil.reduce((a, b) => a + b, 0));
    fertig.unshift(teil.map(b => b * faktor));
  }
  return fertig;
}

function packe() {
  const gruppen = [...document.querySelectorAll('.chips, .wahl')].filter(g => g.clientWidth && g.firstElementChild);
  gruppen.forEach(g => g.classList.add('misst'));
  const mass = gruppen.map(g => {
    const teile = [...g.children].filter(x => !x.hidden);
    return { teile, platz: g.getBoundingClientRect().width, luecke: parseFloat(getComputedStyle(g).columnGap) || 0, breiten: teile.map(x => Math.ceil(x.getBoundingClientRect().width)) };
  });
  gruppen.forEach(g => g.classList.remove('misst'));
  // Ein Hauch weniger, damit Rundung nie eine Zeile zu früh umbricht. flex-grow füllt ihn wieder auf.
  for (const { teile, platz, luecke, breiten } of mass) zeilen(breiten, platz, luecke).flat().forEach((b, i) => { teile[i].style.flexBasis = `${b - 0.1}px`; });
}

export function packenStarten() {
  // Läuft vor dem nächsten Bild, deshalb springt nichts.
  new MutationObserver(packe).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] });
  addEventListener('resize', packe); document.fonts?.ready.then(packe); packe();
}
