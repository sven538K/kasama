import test from 'node:test';
import assert from 'node:assert/strict';
import { zusammenfassung, vorschau } from '../scripts/erinnern.mjs';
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
test('Abends steht da, was morgen kommt', () => {
  const z = [e('termin', 'a', { titel: 'Turnen', datum: '2026-12-16', zeit: '16:00', wiederholung: 'woche', kind: true, mitbringen: 'Beutel' }), e('termin', 'b', { titel: 'Zahnarzt', datum: '2026-12-23', zeit: '09:00' }),
    e('plan', 'c', { titel: 'Heute', datum: '2026-12-22' }), e('plan', 'd', { titel: 'Idee', datum: null }), e('aufgabe', 'f', { titel: 'Müll', wann: '2026-12-23' }), e('aufgabe', 'g', { titel: 'Fertig', wann: '2026-12-23', erledigt: '2026-12-22' })];
  assert.deepEqual(vorschau(z, '2026-12-22'), ['09:00 Zahnarzt', '16:00 Turnen (Kind), mitbringen: Beutel', 'Erledigen: Müll']); assert.deepEqual(vorschau(z, '2026-12-23'), []);
});
