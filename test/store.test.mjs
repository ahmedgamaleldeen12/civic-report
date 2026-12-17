// Unit tests for LocalStore: business & permission rules enforced by the store itself,
// including the ones the UI never lets you reach (so a bypassed UI can't break them).
// Run: npm run test:unit
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// --- minimal browser globals the store needs ---
class MemoryStorage {
  #m = new Map();
  getItem(k) { return this.#m.has(k) ? this.#m.get(k) : null; }
  setItem(k, v) {
    if (this.quota != null && String(v).length > this.quota) throw new DOMException('full', 'QuotaExceededError');
    this.#m.set(k, String(v));
  }
  removeItem(k) { this.#m.delete(k); }
  clear() { this.#m.clear(); }
}
globalThis.localStorage = new MemoryStorage();
globalThis.window = { addEventListener() {} };

// bundle the TypeScript store (and its imports) into an ES module we can import
const out = await build({
  entryPoints: [fileURLToPath(new URL('../src/app/core/store/local-store.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'neutral', target: 'es2022', logLevel: 'silent',
});
const { LocalStore } = await import(
  'data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64')
);

const KEY = 'shar3na:v1';
const raw = () => JSON.parse(localStorage.getItem(KEY));
let store;
let authed;

function freshStore() {
  const s = new LocalStore();
  s.init((u) => (authed = u));
  return s;
}
const report = (over = {}) => ({ type: 'pothole', description: 'd', lat: 30, lng: 31, imageBlob: null, ...over });
async function rejects(promise, re) {
  await assert.rejects(promise, (e) => { assert.match(e.message, re); return true; });
}
/** admin (first) + resident; leaves resident signed in */
async function twoUsers() {
  await store.signUp({ name: 'Admin', email: 'a@x.com', password: 'secret1' });
  await store.signOut();
  await store.signUp({ name: 'Res', email: 'r@x.com', password: 'secret1' });
}

beforeEach(() => {
  localStorage.clear();
  localStorage.quota = null;
  authed = undefined;
  store = freshStore();
});

// ---------- accounts ----------
test('signUp: first account is admin, later ones residents', async () => {
  await twoUsers();
  const roles = Object.values(raw().users).map((u) => u.role).sort();
  assert.deepEqual(roles, ['admin', 'resident']);
  assert.equal(authed.role, 'resident');
});

test('signUp: validates name, email, password and duplicates', async () => {
  await rejects(store.signUp({ name: ' ', email: 'a@x.com', password: 'secret1' }), /اسمك/);
  await rejects(store.signUp({ name: 'A', email: 'nope', password: 'secret1' }), /الإيميل/);
  await rejects(store.signUp({ name: 'A', email: 'a@x.com', password: '12345' }), /6/);
  await store.signUp({ name: 'A', email: 'a@x.com', password: 'secret1' });
  await store.signOut();
  await rejects(store.signUp({ name: 'B', email: ' A@X.COM ', password: 'secret1' }), /بالفعل/);
});

test('signUp: tolerates missing fields without crashing', async () => {
  await rejects(store.signUp({}), /اسمك/);
});

test('signUp: never stores the password, hashes are salted', async () => {
  await twoUsers();
  const text = localStorage.getItem(KEY);
  assert.ok(!text.includes('secret1'));
  const [a, b] = Object.values(raw().users);
  assert.notEqual(a.passwordHash, b.passwordHash);
  assert.notEqual(a.salt, b.salt);
});

test('signIn: right password works; wrong password / unknown email fail with same message', async () => {
  await store.signUp({ name: 'A', email: 'a@x.com', password: 'secret1' });
  await store.signOut();
  assert.equal(authed, null);
  await rejects(store.signIn({ email: 'a@x.com', password: 'Secret1' }), /غلط/);
  await rejects(store.signIn({ email: 'b@x.com', password: 'secret1' }), /غلط/);
  await store.signIn({ email: 'A@x.com ', password: 'secret1' });
  assert.equal(authed.email, 'a@x.com');
});

test('session is restored by a new store instance; public user has no password fields', async () => {
  await store.signUp({ name: 'A', email: 'a@x.com', password: 'secret1' });
  authed = undefined;
  freshStore();
  assert.equal(authed.name, 'A');
  assert.equal(authed.passwordHash, undefined);
  assert.equal(authed.salt, undefined);
});

test('legacy accounts without a password are signed out', async () => {
  localStorage.setItem(KEY, JSON.stringify({
    users: { old: { uid: 'old', name: 'Old', role: 'admin' } }, session: 'old', reports: [], confirmations: [], history: [],
  }));
  freshStore();
  assert.equal(authed, null);
  assert.equal(raw().session, null);
});

test('legacy seed data is removed', async () => {
  localStorage.setItem(KEY, JSON.stringify({
    users: { seed: { uid: 'seed', name: 'x', role: 'resident' } }, session: null,
    reports: [{ id: 'demo1', userId: 'seed' }, { id: 'real', userId: 'u1' }],
    confirmations: [{ reportId: 'demo1', userId: 'u1' }], history: [{ reportId: 'demo1' }],
  }));
  await store.getReport('real');
  const d = raw();
  assert.deepEqual(d.reports.map((r) => r.id), ['real']);
  assert.equal(d.confirmations.length, 0);
  assert.equal(d.history.length, 0);
  assert.equal(d.users.seed, undefined);
});

// ---------- creating reports ----------
test('createReport: guest reports are anonymous', async () => {
  const id = await store.createReport(report());
  assert.equal((await store.getReport(id)).userId, 'anonymous');
});

test('createReport: rejects unknown type and bad coordinates', async () => {
  await rejects(store.createReport(report({ type: 'nuke' })), /نوع/);
  await rejects(store.createReport(report({ lat: NaN })), /مكان/);
  await rejects(store.createReport(report({ lat: 95 })), /مكان/);
  await rejects(store.createReport(report({ lng: -200 })), /مكان/);
  assert.equal(raw()?.reports.length ?? 0, 0);
});

test('createReport: trims and caps description at 200', async () => {
  const id = await store.createReport(report({ description: '   ' + 'x'.repeat(300) }));
  assert.equal((await store.getReport(id)).description.length, 200);
});

test('createReport: daily limit of 5 per user (and per device for guests)', async () => {
  for (let i = 0; i < 5; i++) await store.createReport(report());
  await rejects(store.createReport(report()), /للحد اليومي/);
  await store.signUp({ name: 'A', email: 'a@x.com', password: 'secret1' });
  await store.createReport(report()); // a signed-in user has their own quota
  assert.equal(await store.countMyReportsToday(), 1);
});

test('createReport: storage full gives a clear error and saves nothing', async () => {
  await store.signUp({ name: 'A', email: 'a@x.com', password: 'secret1' });
  localStorage.quota = localStorage.getItem(KEY).length + 10;
  await rejects(store.createReport(report({ description: 'x'.repeat(100) })), /مساحة التخزين/);
  localStorage.quota = null;
  assert.equal(raw().reports.length, 0);
});

// ---------- confirmations ----------
test('confirmReport: needs an account', async () => {
  const id = await store.createReport(report());
  await rejects(store.confirmReport(id), /تسجّل دخول/);
});

test('confirmReport: not own, not twice, not resolved, not hidden (for residents)', async () => {
  await twoUsers(); // resident signed in
  const own = await store.createReport(report());
  await rejects(store.confirmReport(own), /بلاغك/);

  await store.signOut();
  const anon = await store.createReport(report());
  await store.signIn({ email: 'r@x.com', password: 'secret1' });
  await store.confirmReport(anon);
  await rejects(store.confirmReport(anon), /قبل كده/);

  await store.signOut();
  await store.signIn({ email: 'a@x.com', password: 'secret1' });
  const resolved = await store.createReport(report());
  const hidden = await store.createReport(report());
  await store.setStatus(resolved, 'resolved');
  await store.setHidden(hidden, true);
  await store.signOut();
  await store.signIn({ email: 'r@x.com', password: 'secret1' });
  await rejects(store.confirmReport(resolved), /اتحلّ/);
  await rejects(store.confirmReport(hidden), /مش موجود/);
  await rejects(store.confirmReport('missing'), /مش موجود/);
});

test('confirmReport: 3 confirmations promote new -> confirmed', async () => {
  const id = await store.createReport(report());
  for (const n of [1, 2, 3]) {
    await store.signUp({ name: `U${n}`, email: `u${n}@x.com`, password: 'secret1' });
    await store.confirmReport(id);
    await store.signOut();
  }
  const r = await store.getReport(id);
  assert.equal(r.confirmations, 3);
  assert.equal(r.status, 'confirmed');
  assert.equal(raw().confirmations.length, 3);
});

// ---------- admin-only actions ----------
test('setStatus / setHidden: residents and guests are refused', async () => {
  await twoUsers();
  const id = await store.createReport(report());
  await rejects(store.setStatus(id, 'resolved'), /المشرف/);
  await rejects(store.setHidden(id, true), /المشرف/);
  await store.signOut();
  await rejects(store.setStatus(id, 'resolved'), /تسجّل دخول/);
  await rejects(store.setHidden(id, true), /تسجّل دخول/);
  const r = await store.getReport(id);
  assert.equal(r.status, 'new');
  assert.equal(r.hidden, false);
});

test('setStatus: admin changes are recorded; unknown status refused; same status is a no-op', async () => {
  await store.signUp({ name: 'Admin', email: 'a@x.com', password: 'secret1' });
  const id = await store.createReport(report());
  await rejects(store.setStatus(id, 'deleted'), /مش معروفة/);
  await store.setStatus(id, 'new');
  assert.equal((await store.getHistory(id)).length, 0);
  await store.setStatus(id, 'resolved');
  assert.ok((await store.getReport(id)).resolvedAt);
  await store.setStatus(id, 'in_progress');
  const r = await store.getReport(id);
  assert.equal(r.resolvedAt, null);
  const hist = await store.getHistory(id);
  assert.deepEqual(hist.map((x) => x.to).sort(), ['in_progress', 'resolved']);
  assert.ok(hist.every((x) => x.by === 'Admin'));
});

test('listMyReports: needs an account and returns only mine, newest first', async () => {
  await rejects(store.listMyReports(), /تسجّل دخول/);
  await store.createReport(report()); // anonymous
  await store.signUp({ name: 'A', email: 'a@x.com', password: 'secret1' });
  const first = await store.createReport(report({ description: 'first' }));
  await new Promise((r) => setTimeout(r, 5));
  const second = await store.createReport(report({ description: 'second' }));
  assert.deepEqual((await store.listMyReports()).map((r) => r.id), [second, first]);
});

test('subscribeReports: listeners get updates and can unsubscribe', async () => {
  const seen = [];
  const off = store.subscribeReports({ admin: false }, (rs) => seen.push(rs.length));
  await store.createReport(report());
  off();
  await store.createReport(report());
  assert.deepEqual(seen, [0, 1]);
});
