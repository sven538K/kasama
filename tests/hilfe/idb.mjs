const s = new Map(); const req = v => { const r = {}; queueMicrotask(() => { r.result = v; r.onsuccess?.(); }); return r; };
const store = { put: o => { s.set(o.id, o); return req(); }, get: k => req(s.get(k)), getAll: () => req([...s.values()]), delete: k => { s.delete(k); return req(); } };
export const IDBMini = { open: () => req({ transaction: () => ({ objectStore: () => store }) }) };
