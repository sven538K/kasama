import test from 'node:test';
import assert from 'node:assert/strict';
import { zeilen } from '../js/packen.js';
const summe = (z, l) => z.reduce((a, b) => a + b, 0) + l * (z.length - 1);
test('Jede Zeile füllt die Breite, Reihenfolge und Anzahl bleiben', () => {
  const b = [90, 104, 95, 78, 88, 103, 87, 66, 90, 89, 126, 79, 95, 67, 75, 122, 115, 91, 82];
  const z = zeilen(b, 361, 7);
  assert.equal(z.flat().length, b.length);
  for (const x of z) assert.ok(Math.abs(summe(x, 7) - 361) < 0.01);
  z.flat().forEach((x, i) => assert.ok(x >= b[i]));
});
test('Kein einzelner Riesenknopf am Ende', () => {
  assert.deepEqual(zeilen([100, 100, 100, 60], 320, 7).map(z => z.length), [2, 2]);
});
test('Leer, einer allein und zu lange Wörter', () => {
  assert.deepEqual(zeilen([], 300, 7), []);
  assert.deepEqual(zeilen([80], 300, 7), [[300]]);
  assert.deepEqual(zeilen([500, 80], 300, 7), [[300], [300]]);
});
test('In einer Zeile ist das längere Wort nie der kleinere Knopf', () => {
  const [z] = zeilen([60, 130, 70], 361, 7);
  assert.ok(z[0] < z[2] && z[2] < z[1]);
});
