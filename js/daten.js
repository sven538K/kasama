import { slug } from './logik.js';
// Startwerte. Alles davon lässt sich in der App ändern; Änderungen überdecken diese Werte.
const markt = ['lebensmittel', 'getraenke', 'haushalt', 'drogerie'];
const drogerie = ['drogerie', 'haushalt', 'kind'];

export const KATEGORIEN = {
  lebensmittel: 'Lebensmittel', getraenke: 'Getränke', drogerie: 'Drogerie', haushalt: 'Haushalt',
  asia: 'Asia-Laden', kind: 'Kind', kleidung: 'Kleidung', baumarkt: 'Baumarkt', technik: 'Technik',
  sport: 'Sport', sonstiges: 'Sonstiges',
};

// Reihenfolge = was zuerst vorgeschlagen wird, wenn mehrere Orte gleich gut passen.
export const ORTE = [
  { id: 'ort-heerstrasse', name: 'Osterholzer Heerstraße', reihe: 1 },
  { id: 'ort-weserpark', name: 'Weserpark', reihe: 2 },
  { id: 'ort-schweizer', name: 'Schweizer Viertel', reihe: 3 },
  { id: 'ort-zentrum', name: 'Innenstadt', reihe: 4 },
  { id: 'ort-sebaldsbrueck', name: 'Sebaldsbrück', reihe: 5 },
  { id: 'ort-hemelingen', name: 'Hemelingen', reihe: 6 },
];
const L = (id, name, orte, sortiment, haupt = false, prospekt = '') =>
  ({ id: 'laden-' + id, name, orte: orte.map(o => 'ort-' + o), sortiment, haupt, prospekt });
export const LAEDEN = [
  L('lidl', 'Lidl', ['heerstrasse'], markt, true, 'https://www.lidl.de/c/online-prospekte/s10005610'),
  L('aldi', 'Aldi', ['heerstrasse', 'weserpark'], markt, true, 'https://www.aldi-nord.de/angebote.html'),
  L('rewe', 'Rewe', ['schweizer'], markt, true, 'https://www.rewe.de/angebote/nationale-angebote/'),
  L('netto', 'Netto', ['schweizer'], markt, true, 'https://www.netto-online.de/'),
  L('goasia', 'Go Asia', ['zentrum'], ['asia'], true, 'https://www.goasia.net/'),
  L('dm', 'dm', ['weserpark'], drogerie, true, 'https://www.dm.de/'),
  L('rossmann', 'Rossmann', ['weserpark'], drogerie, true, 'https://www.rossmann.de/de/angebote'),
  L('edeka', 'Edeka Center', ['weserpark'], markt, true, 'https://www.edeka.de/'),
  L('mueller', 'Müller', ['weserpark'], drogerie),
  L('kaufland', 'Kaufland', ['sebaldsbrueck'], markt, false, 'https://www.kaufland.de/'),
  L('penny', 'Penny', ['hemelingen'], markt, false, 'https://www.penny.de/angebote'),
  L('hornbach', 'Hornbach', ['weserpark'], ['baumarkt']),
  L('mediamarkt', 'MediaMarkt', ['weserpark'], ['technik']),
  L('decathlon', 'Decathlon', ['weserpark'], ['sport']),
  L('deichmann', 'Deichmann', ['weserpark'], ['kleidung']),
  L('hm', 'H&M', ['weserpark'], ['kleidung']),
  L('ernstings', "Ernsting's family", ['weserpark'], ['kleidung']),
  L('grene', 'Søstrene Grene', ['weserpark'], []),
  L('thalia', 'Thalia', ['weserpark'], []),
];

// Regale der Schnellauswahl, in dieser Reihenfolge.
export const REGALE = {
  obst: 'Obst und Gemüse', kuehl: 'Kühlregal', brot: 'Brot und Frühstück', fleisch: 'Fleisch und Fisch', vorrat: 'Kochen und Vorrat',
  tk: 'Tiefkühl', suess: 'Süßes und Snacks', getraenke: 'Getränke', drogerie: 'Drogerie', haushalt: 'Haushalt', kind: 'Kind', asia: 'Asia-Laden',
};
const R = (regal, kat, namen) => namen.map(n => ({ id: 'p-' + slug(n), name: n, kat, regal, laden: null }));
export const PRODUKTE = [
  ...R('obst', 'lebensmittel', ['Zwiebeln', 'Knoblauch', 'Tomaten', 'Gurke', 'Paprika', 'Kartoffeln', 'Möhren', 'Salat', 'Brokkoli', 'Zucchini', 'Champignons', 'Ingwer', 'Bananen', 'Äpfel', 'Birnen', 'Weintrauben', 'Mandarinen', 'Zitronen', 'Beeren']),
  ...R('kuehl', 'lebensmittel', ['Milch', 'Eier', 'Butter', 'Käse', 'Joghurt', 'Quark', 'Sahne', 'Frischkäse', 'Mozzarella']),
  ...R('brot', 'lebensmittel', ['Brot', 'Brötchen', 'Toast', 'Müsli', 'Marmelade', 'Nutella', 'Honig', 'Kaffee', 'Tee']),
  ...R('fleisch', 'lebensmittel', ['Hähnchen', 'Hackfleisch', 'Rindfleisch', 'Schweinefleisch', 'Wurst', 'Schinken', 'Fisch', 'Garnelen']),
  ...R('vorrat', 'lebensmittel', ['Nudeln', 'Mehl', 'Zucker', 'Salz', 'Öl', 'Essig', 'Tomatensoße', 'Thunfisch', 'Mais', 'Ketchup']),
  ...R('tk', 'lebensmittel', ['Pizza', 'Pommes', 'Fischstäbchen', 'TK-Gemüse', 'Eis']),
  ...R('suess', 'lebensmittel', ['Schokolade', 'Kekse', 'Chips', 'Gummibärchen', 'Nüsse']),
  ...R('getraenke', 'getraenke', ['Wasser', 'Saft', 'Cola', 'Bier']),
  ...R('drogerie', 'drogerie', ['Zahnpasta', 'Shampoo', 'Duschgel', 'Seife', 'Deo', 'Taschentücher']),
  ...R('haushalt', 'haushalt', ['Toilettenpapier', 'Küchenrolle', 'Waschmittel', 'Spülmittel', 'Müllbeutel', 'Schwämme', 'Alufolie']).map(p => /^(Toil|Wasch)/.test(p.name) ? { ...p, vorrat: true } : p),
  ...R('kind', 'kind', ['Windeln', 'Feuchttücher', 'Pflaster']),
  { id: 'p-reis', name: 'Reis', kat: 'asia', regal: 'asia', vorrat: true, menge: '18 kg', laden: 'laden-goasia', intervall: 60 },
  ...R('asia', 'asia', ['Sojasoße', 'Fischsoße', 'Kokosmilch', 'Reisnudeln', 'Pak Choi']),
];
