// Errät aus dem Namen, in welche Gruppe ein Artikel gehört. Reine Wortliste, nichts verlässt das Handy.
import { slug } from './logik.js';
import { PRODUKTE } from './daten.js';

/* Gruppen, die es erst gibt, wenn sie gebraucht werden. kat sagt, welche Läden passen. */
export const NEUE = {
  haustier: ['Haustier', 'haushalt'], backen: ['Backen', 'lebensmittel'], gewuerze: ['Gewürze', 'lebensmittel'], alkohol: ['Wein und Spirituosen', 'getraenke'],
  kosmetik: ['Kosmetik', 'drogerie'], apotheke: ['Apotheke', 'sonstiges'], kueche: ['Küche', 'haushalt'], schreiben: ['Schreibwaren', 'haushalt'],
  feiern: ['Feiern und Deko', 'haushalt'], spielzeug: ['Spielzeug', 'kind'], grillen: ['Grillen', 'haushalt'], garten: ['Garten und Pflanzen', 'baumarkt'], auto: ['Auto und Fahrrad', 'baumarkt'], camping: ['Camping', 'sport'],
};
const KAT = { getraenke: 'getraenke', drogerie: 'drogerie', haushalt: 'haushalt', kind: 'kind', asia: 'asia', kleidung: 'kleidung', baumarkt: 'baumarkt', technik: 'technik', sport: 'sport' };

// Steht so etwas vorn, zählt nur das: Hundekekse sind keine Süßigkeit.
const VORN = { haustier: 'hund hunde katze katzen kaninchen hamster meerschweinchen vogel aquarium haustier', kind: 'baby', grillen: 'grill', garten: 'garten', auto: 'auto fahrrad', feiern: 'geschenk weihnachts geburtstags oster party', camping: 'zelt camping isomatte' };
// Sonst entscheidet das Ende des Wortes: Apfelsaft ist ein Getränk, Tomatensuppe kein Gemüse.
const HINTEN = {
  obst: 'obst gemuese apfel birne banane orange kiwi mango ananas melone traube pfirsich nektarine aprikose pflaume kirsche beere avocado limette zitrone granatapfel feige kohl spinat lauch porree sellerie fenchel aubergine kuerbis radieschen rettich spargel bohne erbse rucola kraeuter petersilie basilikum schnittlauch koriander chili pilz pilze suesskartoffel rosenkohl blumenkohl',
  kuehl: 'kaese joghurt pudding schmand creme-fraiche skyr quark margarine sahne tofu hummus feta gouda parmesan aufschnitt milch hafermilch butter',
  brot: 'brot broetchen baguette toast croissant muesli cornflakes haferflocken marmelade honig kaffee kaffeebohne espresso tee kakao aufstrich erdnussbutter knaeckebrot wrap tortilla',
  fleisch: 'fleisch wurst wuerstchen schinken salami speck schnitzel steak huhn haehnchen pute ente schwein rind lamm fisch lachs forelle hering garnele frikadelle bratwurst gulasch',
  vorrat: 'nudel spaghetti penne mehl zucker salz oel essig sosse sauce suppe bruehe senf ketchup mayonnaise mayo linse kichererbse couscous bulgur quinoa dose konserve pesto tomatenmark olive gurkenglas ravioli polenta',
  tk: 'pizza pommes fischstaebchen eis kroketten eiswuerfel',
  suess: 'schokolade keks chips gummibaerchen bonbon riegel nuss nuesse popcorn kuchen waffel lakritz kaugummi praline salzstange cracker lolli suessigkeit suessigkeiten marzipan',
  getraenke: 'wasser saft schorle limo limonade cola bier energy energydrink sirup eistee sprudel malzbier',
  alkohol: 'wein rotwein weisswein sekt prosecco vodka wodka gin rum whisky whiskey likoer aperol schnaps champagner',
  drogerie: 'zahnpasta zahnbuerste zahnseide mundspuelung shampoo spuelung duschgel seife deo creme lotion taschentuch taschentuecher watte wattepad wattestaebchen rasierer rasierklinge rasierschaum tampon binde slipeinlage sonnencreme haargel haarspray kondom buerste kamm',
  kosmetik: 'mascara lippenstift nagellack make-up makeup puder concealer eyeliner parfum parfuem abschminktuecher lidschatten',
  haushalt: 'papier kuechenrolle waschmittel weichspueler spuelmittel spuelmaschinentab tabs reiniger muellbeutel schwamm schwaemme lappen folie backpapier gefrierbeutel batterie batterien kerze entkalker klarspueler putzmittel besen eimer servietten staubsaugerbeutel gluehbirne',
  kind: 'windel feuchttuch feuchttuecher schnuller milchpulver brei fluggi pre-milch kinderwagen',
  asia: 'sojasosse fischsosse kokosmilch reisnudel pak-choi reis sushi nori miso wasabi sriracha austernsosse currypaste lumpia pancit ube calamansi bagoong sesamoel wantan',
  haustier: 'katzenstreu hundefutter katzenfutter tierfutter vogelfutter leckerli streu',
  backen: 'backpulver vanillezucker hefe natron puderzucker speisestaerke kuvertuere streusel backmischung tortenguss gelatine',
  gewuerze: 'gewuerz gewuerze pfeffer paprikapulver currypulver curry oregano zimt muskat kreuzkuemmel kurkuma thymian rosmarin lorbeer lorbeerblaetter',
  apotheke: 'ibuprofen paracetamol aspirin tablette hustensaft nasenspray medikament medizin salbe vitamin vitamine fieberthermometer fiebersaft hustenbonbon augentropfen',
  kueche: 'pfanne topf toepfe messer teller tasse glas glaeser besteck gabel loeffel schuessel brotdose trinkflasche auflaufform schneidebrett',
  schreiben: 'stift stifte heft kugelschreiber radiergummi block klebeband tesa kleber briefumschlag briefumschlaege briefmarke ordner druckerpapier patrone schere anspitzer',
  feiern: 'geschenkpapier luftballon luftballons girlande deko blumen blumenstrauss karte glueckwunschkarte lichterkette wunderkerze',
  spielzeug: 'spielzeug lego playmobil puppe puzzle spiel knete kuscheltier malbuch bauklotz bauklaetze',
  grillen: 'grillkohle holzkohle kohle anzuender briketts grillanzuender',
  garten: 'blumenerde erde duenger samen pflanze giesskanne rasensamen blumentopf',
  camping: 'schlafsack luftmatratze gaskartusche campingkocher',
  auto: 'motoroel scheibenwischer frostschutz scheibenklar kuehlmittel fahrradschlauch',
  kleidung: 'socke socken hose shirt pullover jacke schuh schuhe unterhose unterwaesche kleid muetze schal handschuh handschuhe strumpfhose schlafanzug stiefel hausschuhe',
  baumarkt: 'schraube schrauben nagel naegel duebel farbe pinsel werkzeug hammer bohrer silikon holz',
  technik: 'kabel ladekabel usb-stick kopfhoerer ladegeraet adapter speicherkarte',
  sport: 'fussball hantel turnschuhe schwimmbrille yogamatte sporttasche',
};
const liste = o => Object.entries(o).flatMap(([g, w]) => w.split(' ').map(x => [x, g]));
const vorn = liste(VORN), hinten = [...liste(HINTEN), ...PRODUKTE.map(p => [slug(p.name), p.regal])].sort((a, b) => b[0].length - a[0].length);
const ENDUNG = ['', 'e', 'n', 'en', 'er', 's', 'es'];

/* { gruppe } für eine vorhandene Gruppe, { gruppe, name } für eine neue, null wenn unklar. */
export function errate(artikel) {
  const q = slug(artikel), woerter = q.split('-').filter(Boolean); if (!q) return null;
  const passt = (w, k) => k.length < 4 && !['oel', 'eis', 'tee'].includes(k) ? ENDUNG.some(e => w === k + e) : ENDUNG.some(e => w.endsWith(k + e));
  const g = vorn.find(([k]) => woerter[0].startsWith(k) && (woerter[0].length > k.length + 2 || woerter[0] === k))?.[1]
    // Das längste passende Wort gewinnt, bei mehreren Wörtern zählt zuerst das ganze, dann das letzte.
    ?? hinten.find(([k]) => k.includes('-') && q.includes(k))?.[1]
    ?? woerter.toReversed().map(w => hinten.find(([k]) => passt(w, k))?.[1]).find(Boolean);
  if (!g) return null;
  return NEUE[g] ? { gruppe: 'g-' + g, name: NEUE[g][0], kat: NEUE[g][1] } : { gruppe: g, kat: KAT[g] || 'lebensmittel' };
}
