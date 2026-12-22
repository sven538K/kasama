import test from 'node:test';
import assert from 'node:assert/strict';
import * as l from '../js/logik.js';
import { LAEDEN, ORTE } from '../js/daten.js';

const tour = a => l.planeTouren(a, LAEDEN, ORTE).touren;

test('dm und Rossmann ergeben zusammen den Weserpark', () => {
  const t = tour([{ name: 'A', laden: 'laden-dm' }, { name: 'B', laden: 'laden-rossmann' }]);
  assert.equal(t.length, 1);
  assert.equal(t[0].name, 'Weserpark');
  assert.deepEqual(t[0].laeden.map(x => x.laden.name), ['dm', 'Rossmann']);
});
test('Lidl und Aldi liegen an der Heerstraße; mit dm gewinnt der größere Haufen', () => {
  assert.equal(tour([{ name: 'A', laden: 'laden-lidl' }, { name: 'B', laden: 'laden-aldi' }])[0].name, 'Osterholzer Heerstraße');
  const t = tour([{ name: 'A', laden: 'laden-lidl' }, { name: 'B', laden: 'laden-dm' }, { name: 'C', laden: 'laden-rossmann' }, { name: 'D', laden: null, kat: 'lebensmittel' }]);
  assert.deepEqual(t.map(x => [x.name, x.anzahl]), [['Weserpark', 3], ['Osterholzer Heerstraße', 1]]);
});
test('unbekannte Sortimente gehen nicht verloren', () => {
  const r = l.planeTouren([{ name: 'X', laden: 'laden-geloescht' }], LAEDEN, ORTE);
  assert.equal(r.rest.length, 1);
});

const k = (...t) => t.map(datum => ({ produkt: 'p', datum }));
test('Reis: eingetragener Abstand gilt, bis genug gelernt ist', () => {
  const p = { id: 'p', vorrat: true, intervall: 60 };
  let s = l.vorratStatus(p, k('2026-10-26'), '2026-12-22');
  assert.equal(s.rest, 3); assert.equal(s.bald, true); assert.equal(s.quelle, 'eingetragen');
  s = l.vorratStatus(p, k('2026-08-01', '2026-09-10', '2026-10-20'), '2026-10-21');
  assert.equal(s.tage, 40); assert.equal(s.quelle, 'gelernt'); assert.equal(s.bald, false);
});
test('Pause schiebt den Hinweis auf, neuer Kauf setzt zurück', () => {
  const p = { id: 'p', vorrat: true, intervall: 10, pauseBis: '2026-12-29' };
  assert.equal(l.vorratStatus(p, k('2026-12-10'), '2026-12-22').bald, false);
  assert.equal(l.vorratStatus(p, k('2026-12-10'), '2026-12-29').bald, true);
});
test('täglicher Kram wird nicht als Vorrat beobachtet', () => {
  assert.equal(l.vorratStatus({ id: 'p' }, k('2026-12-01', '2026-12-04', '2026-12-07'), '2026-12-08'), null);
});
test('Häufiges steht vorn', () => {
  const ps = [{ id: 'a', start: true }, { id: 'p' }];
  assert.equal(l.schnellwahl(ps, k('2026-12-20'), '2026-12-22')[0].id, 'p');
});

test('Softdrinks gehören zu den Getränken', () => {
  for (const n of ['Cola', 'Coca-Cola', 'Cola Zero', 'Fanta', 'Mezzo Mix', 'Sprite', 'Pepsi']) assert.ok(l.LIMO.test(l.slug(n)), n);
  assert.ok(!l.LIMO.test(l.slug('Colakraut')));
});
test('Wiederholungen', () => {
  assert.deepEqual(l.vorkommen({ datum: '2026-12-01', wiederholung: 'woche' }, '2026-12-20', '2026-12-31'), ['2026-12-22', '2026-12-29']);
  assert.deepEqual(l.vorkommen({ datum: '2024-02-29', wiederholung: 'jahr' }, '2026-02-01', '2026-03-31'), ['2026-02-28']);
  assert.deepEqual(l.vorkommen({ datum: '2026-12-01' }, '2026-12-20', '2026-12-31'), []);
});
test('Mehrere Tage', () => {
  const tage = (t, von, bis) => l.tageVon(t, von, bis).map(x => x.tag), besuch = { datum: '2026-12-27', bis: '2026-12-30' };
  assert.deepEqual(tage(besuch, '2026-12-22', '2026-12-28'), ['2026-12-27', '2026-12-28']);
  assert.deepEqual(l.tageVon(besuch, '2026-12-29', '2027-01-04')[0], { tag: '2026-12-29', erster: '2026-12-27', letzter: '2026-12-30' });
  assert.deepEqual(tage(besuch, '2026-12-31', '2027-01-04'), []);
  assert.deepEqual(tage({ datum: '2025-12-30', bis: '2026-01-02', wiederholung: 'jahr' }, '2027-01-01', '2027-01-07'), ['2027-01-01', '2027-01-02']);
  assert.deepEqual(tage({ datum: '2026-12-05', bis: '2026-12-06', wiederholung: 'woche' }, '2026-12-13', '2026-12-19'), ['2026-12-13', '2026-12-19']);
  assert.deepEqual(tage({ datum: '2026-12-22', bis: '' }, '2026-12-22', '2026-12-28'), ['2026-12-22']);
  assert.deepEqual(tage({ datum: null }, '2026-12-22', '2026-12-28'), []);
});
test('Datumsrechnung über Sommerzeit', () => {
  assert.equal(l.plusTage('2026-03-28', 2), '2026-03-30');
  assert.equal(l.tageBis('2026-10-24', '2026-10-26'), 2);
  assert.equal(l.naechsterSamstag('2026-12-22'), '2026-12-26');
  assert.equal(l.montag('2026-12-27'), '2026-12-21');
});
