import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/* Nachgebaute GitHub-Schnittstelle: sha-Prüfung, 304, 1-MB-Grenze */
const dateien = new Map(), sha = b => createHash('sha1').update(b).digest('hex'), lege = (p, o) => dateien.set(p, Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)));
lege('data.json', { eintraege: [] }); lege('meldungen.json', { liste: [] }); lege('abos.json', { liste: [] });
let stoerung = 0, commits = 0, gelesen = 0;
const server = createServer(async (q, s) => {
  const t = []; for await (const c of q) t.push(c); const k = t.length ? JSON.parse(Buffer.concat(t)) : {};
  const gib = (c, d, h = {}) => { s.writeHead(c, { 'content-type': 'application/json', ...h }); s.end(q.method === 'HEAD' || c === 304 ? undefined : Buffer.isBuffer(d) ? d : JSON.stringify(d ?? {})); };
  if (q.headers.authorization !== 'Bearer gut') return gib(401);
  const pfad = q.url.replace('/repos/sven538K/kasama-daten/', '');
  if (pfad.startsWith('git/blobs/')) { const b = [...dateien.values()].find(b => sha(b) === pfad.slice(10)); return b ? gib(200, { content: b.toString('base64') }) : gib(404); }
  const p = pfad.replace('contents/', ''), da = dateien.get(p), etag = da && `W/"${sha(da)}"`;
  if (q.method === 'PUT') {
    if (stoerung > 0 && p === 'data.json') { stoerung--; const d = JSON.parse(da); d.eintraege.push({ id: 'fremd' + stoerung, art: 'plan', daten: { titel: 'x' }, geaendert: 1, geloescht: false }); lege(p, d); }
    const jetzt = dateien.get(p);
    if (jetzt && !k.sha) return gib(422); if (jetzt && k.sha !== sha(jetzt)) return gib(409);
    dateien.set(p, Buffer.from(k.content, 'base64')); commits++; return gib(200);
  }
  if (!da) return gib(404);
  if (q.method === 'DELETE') { if (k.sha !== sha(da)) return gib(409); dateien.delete(p); return gib(200); }
  if (q.headers['if-none-match'] === etag) return gib(304);
  if (q.method === 'GET' && p === 'data.json') gelesen++;
  if (q.headers.accept.includes('raw')) return gib(200, da, { etag });
  gib(200, { sha: sha(da), size: da.length, content: da.length < 1e6 ? da.toString('base64').replace(/.{60}/g, '$&\n') : '' }, { etag });
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const kinder = [];
const handy = () => new Promise(ja => { const p = fork(fileURLToPath(new URL('hilfe/handy.mjs', import.meta.url)), [`http://127.0.0.1:${server.address().port}`]); kinder.push(p); let n = 0; const w = new Map();
  p.on('message', m => m.bereit ? ja(c => new Promise((r, x) => { w.set(++n, [r, x]); p.send({ n, code: c }); })) : (m.f ? w.get(m.n)[1](new Error(m.f)) : w.get(m.n)[0](m.r))); });
after(() => { kinder.forEach(k => k.kill()); server.close(); });
const a = await handy(), b = await handy(), sync = ';await ab.abgleichen(); if(ab.zustand.fehler) throw new Error(ab.zustand.fehler);', netz = o => `navigator.onLine=${o};`;
const daten = () => JSON.parse(dateien.get('data.json')).eintraege, liste = () => JSON.parse(dateien.get('meldungen.json')).liste;

test('Verbinden: falscher Schlüssel ändert nichts, vorhandene Einträge kommen mit', async () => {
  await a(`sp.geraet.set('ich','a'); sp.setze('einst',{a:'Ada',b:'Ben',k:'Kim'},'einst-familie'); sp.setze('plan',{titel:'Älterer Eintrag – ü'},'alt')`);
  await assert.rejects(a(`await ab.verbinden('falsch')`), /abgelaufen oder falsch/); assert.equal(await a(`return ab.zustand.verbunden`), false);
  await a(`await ab.verbinden(' gut ')`); assert.equal(daten().length, 2); assert.equal(await a(`return sp.geraet.get('ich')`), 'a');
  await b(`sp.geraet.set('ich','a'); sp.setze('einst',{a:'Falsch',b:'X',k:'Y'},'einst-familie'); await ab.verbinden('gut')`);
  assert.equal((await b(`return sp.hol('einst','einst-familie')`)).a, 'Ada'); assert.equal(await b(`return sp.geraet.get('ich')`), null); assert.equal((await b(`return sp.hol('plan','alt')`)).titel, 'Älterer Eintrag – ü');
  await b(`sp.geraet.set('ich','b')`);
});
test('Eintrag kommt an, Leerlauf lädt und schreibt nichts', async () => {
  await a(`sp.setze('artikel',{name:'Zwiebeln',wann:'2026-12-22'},'z1')` + sync); await b(sync); assert.equal((await b(`return sp.hol('artikel','z1')`)).name, 'Zwiebeln');
  await a(sync); const [c, g] = [commits, gelesen]; for (let i = 0; i < 3; i++) { await a(sync); await b(sync); } assert.equal(commits, c); assert.equal(gelesen, g);
});
test('Offline geändert und gleichzeitig: beide Handys am Ende gleich', async () => {
  await b(netz(false) + `sp.aendere('artikel','z1',{erledigt:'2026-12-22'}); sp.setze('kauf',{produkt:'p'},'k1')`); await new Promise(r => setTimeout(r, 20));
  await a(`sp.aendere('artikel','z1',{menge:'2 kg'})` + sync); await b(netz(true) + sync); await a(sync);
  const [x, y] = [await a(`return sp.hol('artikel','z1')`), await b(`return sp.hol('artikel','z1')`)]; assert.deepEqual(x, y); assert.equal(x.menge, '2 kg'); assert.ok(await a(`return sp.hol('kauf','k1')`));
  await Promise.all([a(`for(let i=0;i<5;i++){sp.setze('plan',{titel:'a'+i},'pa'+i)` + sync + '}'), b(`for(let i=0;i<5;i++){sp.setze('plan',{titel:'b'+i},'pb'+i)` + sync + '}')]);
  await a(sync); await b(sync); for (const h of [a, b]) assert.equal(await h(`return sp.alle('plan').length`), 11);
  stoerung = 3; await a(`sp.setze('plan',{titel:'trotzdem'},'t1')` + sync); assert.ok(daten().some(e => e.id === 't1')); assert.equal(daten().filter(e => e.id.startsWith('fremd')).length, 3);
});
test('Löschen, auch von mitgelieferten Läden', async () => {
  await a(`sp.loesche('artikel','z1'); sp.loesche('laden','laden-penny')` + sync); await b(sync);
  assert.equal(await b(`return sp.hol('artikel','z1')`), null); assert.ok(!(await b(`return sp.alle('laden').map(l=>l.id)`)).includes('laden-penny'));
});
test('Nachrichten: Dringendes sofort, anderes gesammelt, nie doppelt', async () => {
  await a(`ab.melde({titel:'Heute noch: Zwiebeln',dringend:true,tag:'z'}); await new Promise(r=>setTimeout(r,300));` + sync); assert.equal(liste().length, 1); assert.equal(liste()[0].von, 'a');
  await b(`ab.melde({titel:'Eins',tag:'1'}); ab.melde({titel:'Zwei',tag:'2'}); ab.melde({titel:'Zwei neu',tag:'2'});` + sync); assert.equal(liste().length, 1);
  await b(`document.visibilityState='hidden';` + sync + sync + `document.visibilityState='visible';`); assert.deepEqual(liste().map(m => m.titel), ['Heute noch: Zwiebeln', 'Eins', 'Zwei neu']);
});
test('Handy anmelden: einmal eintragen, danach nichts mehr schreiben', async () => {
  const abo = `ab.merkeAbo({endpoint:'https://x/1',keys:{}})`, abos = () => JSON.parse(dateien.get('abos.json')).liste;
  await a('await ' + abo); assert.deepEqual(abos().map(x => x.wer), ['a']);
  const c = commits; await a('await ' + abo); assert.equal(commits, c);
  await b('await ' + abo); assert.deepEqual(abos().map(x => x.wer), ['b']);
});
test('Fotos hin, her und weg', async () => {
  await a(`const s=(await new Promise(r=>{const q=indexedDB.open();q.onsuccess=()=>r(q.result)})).transaction().objectStore(); s.put({id:'f1',bytes:new Blob(['bild']),gesendet:false});` + sync);
  assert.equal(dateien.get('fotos/f1.jpg').toString(), 'bild'); assert.equal(await b(`return (await fo.hole('f1')).text()`), 'bild'); assert.equal(await b(`return await fo.hole('gibtsnicht')`), null);
  await a(`sp.geraet.set('fotos-weg',[{id:'f1',zeit:0}])` + sync); assert.ok(!dateien.has('fotos/f1.jpg'));
});
test('Über 1 MB und kaputte Daten', async () => {
  await b(`for(let i=0;i<6000;i++) sp.uebernimm([]); const t='x'.repeat(1800); for(let i=0;i<700;i++) sp.setze('kauf',{produkt:'q',t},'m'+i);` + sync); assert.ok(dateien.get('data.json').length > 1e6);
  await a(sync); assert.equal(await a(`return sp.alle('kauf').length`), 701); assert.equal(await b(`return sp.offen.size`), 0);
  const gut = dateien.get('data.json'); lege('data.json', {}); await a(`sp.setze('plan',{titel:'y'},'y1')`); await assert.rejects(a(sync), /nichts überschrieben/); assert.equal(dateien.get('data.json').toString(), '{}');
  dateien.set('data.json', gut); await a(sync); assert.ok(daten().some(e => e.id === 'y1'));
});
