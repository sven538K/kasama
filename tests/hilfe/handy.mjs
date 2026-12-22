// Simuliertes Handy, nimmt Befehle vom Test entgegen. api.github.com wird auf den Testserver umgeleitet.
const m = new Map(); globalThis.localStorage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
globalThis.addEventListener = () => {}; globalThis.dispatchEvent = () => {}; globalThis.document = { visibilityState: 'visible', addEventListener() {} };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const { IDBMini } = await import('./idb.mjs'); globalThis.indexedDB = IDBMini;
const echt = fetch; globalThis.fetch = (u, o) => echt(String(u).replace('https://api.github.com', process.argv[2]), o);
const sp = await import('../../js/speicher.js'), ab = await import('../../js/abgleich.js'), fo = await import('../../js/fotos.js');
process.on('message', async ({ n, code }) => { try { process.send({ n, r: await new Function('sp', 'ab', 'fo', `return (async()=>{${code}})()`)(sp, ab, fo) ?? null }); } catch (e) { process.send({ n, f: e.message }); } });
process.send({ bereit: 1 });
