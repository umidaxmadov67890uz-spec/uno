// Firestore (Admin SDK) ning minimal xotiradagi nusxasi — faqat test uchun.
// Haqiqiy Firestore qoidalariga taqlid: tranzaksiyada avval hamma o'qish, keyin yozish;
// undefined qiymat yozib bo'lmaydi; mavjud bo'lmagan hujjatni update qilib bo'lmaydi.
export function createFakeDb(clock) {
  const store = new Map();
  let autoId = 0;
  const FieldValue = { increment: (n) => ({ __op: 'inc', n }), serverTimestamp: () => ({ __op: 'ts' }) };

  const assertNoUndefined = (v, path = '') => {
    if (v === undefined) throw new Error(`Cannot use "undefined" as a Firestore value (at ${path})`);
    if (v && typeof v === 'object' && !v.__op) for (const [k, x] of Object.entries(v)) assertNoUndefined(x, `${path}.${k}`);
  };
  const resolve = (existing, data) => {
    const out = {};
    for (const [k, v] of Object.entries(data)) {
      if (v && v.__op === 'inc') out[k] = (typeof existing?.[k] === 'number' ? existing[k] : 0) + v.n;
      else if (v && v.__op === 'ts') out[k] = { __ts: clock.now };
      else out[k] = v;
    }
    return structuredClone(out);
  };
  const present = (v) => {
    if (Array.isArray(v)) return v.map(present);
    if (v && typeof v === 'object') {
      if ('__ts' in v) return { __ts: v.__ts, toMillis: () => v.__ts, toDate: () => new Date(v.__ts) };
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, present(x)]));
    }
    return v;
  };
  const snapOf = (path) => {
    const d = store.get(path);
    return { id: path.split('/').pop(), exists: d !== undefined, data: () => (d === undefined ? undefined : present(structuredClone(d))), ref: refOf(path) };
  };
  const write = (kind, path, data, opts) => {
    if (kind !== 'delete') assertNoUndefined(data, path);
    const ex = store.get(path);
    if (kind === 'update') {
      if (ex === undefined) throw new Error(`NOT_FOUND: No document to update: ${path}`);
      store.set(path, { ...ex, ...resolve(ex, data) });
    } else if (kind === 'set') store.set(path, opts?.merge && ex ? { ...ex, ...resolve(ex, data) } : resolve(undefined, data));
    else if (kind === 'delete') store.delete(path);
  };
  function refOf(path) {
    return {
      path, id: path.split('/').pop(),
      get: async () => snapOf(path),
      set: async (d, o) => write('set', path, d, o),
      update: async (d) => write('update', path, d),
      delete: async () => write('delete', path),
    };
  }
  function query(name, filters = [], lim = Infinity) {
    return {
      where: (f, op, v) => query(name, [...filters, [f, op, v]], lim),
      limit: (n) => query(name, filters, n),
      get: async () => {
        const docs = [];
        for (const path of store.keys()) {
          const parts = path.split('/');
          if (parts.length !== 2 || parts[0] !== name) continue;
          const data = store.get(path);
          const ok = filters.every(([f, op, v]) => (op === '==' ? data[f] === v : op === 'in' ? v.includes(data[f]) : false));
          if (ok) docs.push(snapOf(path));
        }
        return { docs: docs.slice(0, lim) };
      },
    };
  }
  const db = {
    doc: (path) => refOf(path),
    collection: (name) => ({ ...query(name), doc: (id) => refOf(`${name}/${id ?? `auto${++autoId}`}`) }),
    async runTransaction(fn) {
      const writes = [];
      let wrote = false;
      const tx = {
        get: async (ref) => {
          if (wrote) throw new Error('Firestore transactions require all reads to be executed before all writes.');
          return snapOf(ref.path);
        },
        set: (ref, d, o) => { wrote = true; assertNoUndefined(d, ref.path); writes.push(['set', ref.path, d, o]); },
        update: (ref, d) => { wrote = true; assertNoUndefined(d, ref.path); writes.push(['update', ref.path, d]); },
        delete: (ref) => { wrote = true; writes.push(['delete', ref.path]); },
      };
      const result = await fn(tx);
      for (const [k, p, d, o] of writes) write(k, p, d, o);
      return result;
    },
  };
  return { db, FieldValue, store, peek: (p) => (store.has(p) ? structuredClone(store.get(p)) : undefined) };
}
