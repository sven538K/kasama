import test from 'node:test';
import assert from 'node:assert/strict';
import { pakete } from '../scripts/senden.mjs';
const m = (id, von, titel, dringend) => ({ id, von, titel, text: 't', tag: id, tab: 'einkauf', dringend });
test('Die Probe geht nur an einen selbst', () => {
  const p = pakete([], [{ ...m('1', 'a', 'Probe', true), an: 'a' }, m('2', 'a', 'Milch')]);
  assert.deepEqual(p.map(x => [x.von, x.an, x.nachricht.titel, x.nachricht.dringend]), [[null, 'a', 'Probe', false], ['a', undefined, 'Milch', false]]);
});
test('Nur Neues, je Person zusammengefasst, Dringendes oben', () => {
  assert.deepEqual(pakete([m('1', 'a', 'x')], [m('1', 'a', 'x')]), []);
  const [p] = pakete([m('1', 'a', 'x')], [m('1', 'a', 'x'), m('2', 'b', 'Heute noch: Zwiebeln', true)]);
  assert.equal(p.von, 'b'); assert.equal(p.nachricht.titel, 'Heute noch: Zwiebeln'); assert.equal(p.nachricht.dringend, true);
  const [q] = pakete([], [m('1', 'a', 'Milch'), m('2', 'a', 'Heute noch: Reis', true)]);
  assert.equal(q.nachricht.text, 'Heute noch: Reis\nMilch'); assert.match(q.nachricht.titel, /2 Einträge/);
});
