// Firebase simulado (app, auth e firestore) para testes de ponta a ponta do ProfGestor.
// Implementa só a superfície usada pelo app.js, em memória, com onSnapshot reativo.
const store = (globalThis.__mockStore ||= { cols: {}, writes: [], seq: 1 });
const listeners = (globalThis.__mockListeners ||= []);
const col = (n) => (store.cols[n] ||= {});
const clone = (v) => JSON.parse(JSON.stringify(v ?? null));
const snapDoc = (c, id) => ({ id, exists: () => !!col(c)[id], data: () => (col(c)[id] ? clone(col(c)[id]) : undefined) });
const matches = (q, d) => q.filters.every(([f, , v]) => d[f] === v);
function notify() { for (const l of listeners) { if (!l.active) continue; const docs = Object.entries(col(l.q.col)).filter(([, d]) => matches(l.q, d)).map(([id]) => snapDoc(l.q.col, id)); setTimeout(() => l.next({ docs, size: docs.length }), 0); } }
function apply(c, id, patch, merge) {
  const cur = merge ? (col(c)[id] || {}) : {};
  const out = { ...cur };
  for (const [k, v] of Object.entries(patch)) out[k] = v && v.__inc !== undefined ? Number(cur[k] || 0) + v.__inc : clone(v);
  col(c)[id] = out; store.writes.push({ c, id, patch: clone(patch) });
}
export const initializeApp = () => ({});
export const getFirestore = () => ({}); export const initializeFirestore = () => ({});
export const persistentLocalCache = () => ({}); export const persistentMultipleTabManager = () => ({});
export const terminate = async () => {}; export const clearIndexedDbPersistence = async () => {};
export const collection = (_db, name) => ({ col: name });
export const doc = (_db, c, id) => ({ col: c, id });
export const where = (f, op, v) => [f, op, v];
export const orderBy = () => null;
export const query = (c, ...fs) => ({ col: c.col, filters: fs.filter(Boolean) });
export const increment = (n) => ({ __inc: n });
export const onSnapshot = (q, next, error) => { const q2 = q.filters ? q : { col: q.col, filters: [] }; const l = { q: q2, next, error, active: true }; listeners.push(l); notify(); return () => { l.active = false; }; };
export const getDoc = async (r) => snapDoc(r.col, r.id);
export const getDocs = async (q) => ({ docs: Object.entries(col(q.col)).filter(([, d]) => matches(q, d)).map(([id]) => snapDoc(q.col, id)) });
export const addDoc = async (c, data) => { const id = `id${store.seq++}`; apply(c.col, id, data, false); notify(); return { id }; };
export const updateDoc = async (r, patch) => { if (!col(r.col)[r.id]) throw new Error('not-found'); if (store.failUpdates?.includes(r.col)) throw new Error('Missing or insufficient permissions.'); apply(r.col, r.id, patch, true); notify(); };
export const setDoc = async (r, data) => { apply(r.col, r.id, data, false); notify(); };
export const deleteDoc = async (r) => { delete col(r.col)[r.id]; notify(); };
export const writeBatch = () => { const ops = []; return { update: (r, p) => ops.push(() => { if (!col(r.col)[r.id]) throw new Error('not-found'); apply(r.col, r.id, p, true); }), set: (r, d) => ops.push(() => apply(r.col, r.id, d, false)), commit: async () => { ops.forEach((f) => f()); store.batches = (store.batches || 0) + 1; notify(); } }; };
export const runTransaction = async (_db, fn) => fn({ get: async (r) => snapDoc(r.col, r.id), set: (r, d) => apply(r.col, r.id, d, false), update: (r, p) => apply(r.col, r.id, p, true) });
// auth
const authState = (globalThis.__mockAuth ||= { user: null, cbs: [] });
export const getAuth = () => ({ get currentUser() { return authState.user; } });
export const onAuthStateChanged = (_a, cb) => { authState.cbs.push(cb); setTimeout(() => cb(authState.user), 0); return () => {}; };
export const signInWithEmailAndPassword = async (_a, email) => { authState.user = { uid: 'uid_jair', email }; authState.cbs.forEach((cb) => cb(authState.user)); return { user: authState.user }; };
export const createUserWithEmailAndPassword = async () => { throw new Error('não usado'); };
export const updateProfile = async () => {};
export const signOut = async () => { authState.user = null; authState.cbs.forEach((cb) => cb(null)); };
