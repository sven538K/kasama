import test from 'node:test';
import assert from 'node:assert/strict';
import { zusammenfassung } from '../scripts/erinnern.mjs';
const e = (art, id, daten) => ({ art, id, daten, geloescht: false });
test('Morgenmeldung nennt Fälliges und schweigt sonst', () => {
  const z = [e('termin', 't', { titel: 'Zahnarzt', datum: '2026-12-23', zeit: '09:00', kind: true, mitbringen: 'Karte' }), e('termin', 'u', { titel: 'Kino', datum: '2026-12-23' }),
    e('artikel', 'a', { name: 'Zwiebeln', wann: '2026-12-22', produkt: 'p-zwiebeln' }), e('kauf', 'k', { produkt: 'p-reis', datum: '2026-11-01' })];
  const t = zusammenfassung(z, '2026-12-22').join('\n');
  assert.match(t, /Morgen 09:00: Zahnarzt \(Kind\), mitbringen: Karte/); assert.match(t, /Heute kaufen: Zwiebeln/); assert.match(t, /bald leer: Reis/); assert.doesNotMatch(t, /Kino/);
  const plan = [e('plan', 'p', { titel: 'Besuch', datum: '2026-12-22', bis: '2026-12-24', text: 'Kuchen\nholen' }), e('plan', 'i', { titel: 'Idee', datum: null })];
  assert.deepEqual(zusammenfassung(plan, '2026-12-22'), ['Heute: Besuch, Kuchen holen']); assert.deepEqual(zusammenfassung(plan, '2026-12-23'), []);
  assert.deepEqual(zusammenfassung(z.slice(3), '2026-12-23'), []);
});
