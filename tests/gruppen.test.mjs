import test from 'node:test';
import assert from 'node:assert/strict';
import { errate } from '../js/gruppen.js';
import { PRODUKTE, KATEGORIEN } from '../js/daten.js';
const g = n => errate(n)?.gruppe ?? null;
test('Bekannte Wörter landen in der passenden Gruppe', () => {
  const soll = { Hundefutter: 'g-haustier', Hundekekse: 'g-haustier', Katzenstreu: 'g-haustier', Apfelsaft: 'getraenke', Tomatensuppe: 'vorrat', 'Rote Äpfel': 'obst', Olivenöl: 'vorrat', Motoröl: 'g-auto', Speiseeis: 'tk', Basmatireis: 'asia', Vanillezucker: 'g-backen', Rotwein: 'g-alkohol', Schweinefilet: null,
    Grillkohle: 'g-grillen', Blumenerde: 'g-garten', Ibuprofen: 'g-apotheke', Babybrei: 'kind', Kinderschokolade: 'suess', Buntstifte: 'g-schreiben', Zahnbürsten: 'drogerie', Winterjacke: 'kleidung', Ladekabel: 'technik', 'Pfeffer schwarz': 'g-gewuerze', Druckerpapier: 'g-schreiben', Geschenkpapier: 'g-feiern', Kräutertee: 'brot', Weißkohl: 'obst', Autan: null, Zeltheringe: 'g-camping', 'Bio-Eier': 'brot', Heringe: 'fleisch', Blubb: null, '': null, '!!': null };
  const ist = Object.fromEntries(Object.keys(soll).map(n => [n, g(n)])); assert.deepEqual(ist, soll);
});
test('Mitgelieferte Artikel werden erkannt wie einsortiert, jede Gruppe hat eine gültige Kategorie', () => {
  assert.deepEqual(PRODUKTE.filter(p => g(p.name) !== p.regal).map(p => p.name + ' ' + g(p.name)), []);
  for (const n of ['Hundefutter', 'Ibuprofen', 'Knete', 'Socken', 'Milch', 'Sekt']) assert.ok(KATEGORIEN[errate(n).kat], n);
});
