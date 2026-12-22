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
test('Mehrmals hinzugefügt ist eine Nachricht, die die vorige ersetzt', () => {
  const e = (id, von, dringend) => ({ ...m(id, von, 'Einkaufsliste', dringend), text: 'Ada hat etwas hinzugefügt', gruppe: 'einkauf' });
  const p = pakete([], [e('1', 'a'), e('2', 'a', true), e('3', 'a')]);
  assert.equal(p.length, 1); assert.deepEqual(p[0].nachricht, { titel: 'Einkaufsliste', text: 'Ada hat etwas hinzugefügt', tag: 'einkauf', tab: 'einkauf', dringend: true });
  const n = pakete([], [e('1', 'a'), e('2', 'a'), m('3', 'a', 'Ada: Zoo')])[0].nachricht;
  assert.match(n.titel, /2 neue Einträge/); assert.equal(n.text, 'Einkaufsliste: Ada hat etwas hinzugefügt\nAda: Zoo');
});
