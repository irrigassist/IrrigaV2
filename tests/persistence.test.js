// Persistence tests (no browser). Run: node tests/persistence.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
global.window = global;
require('../js/data/repositories.js'); require('../js/data/migrations.js'); require('../js/data/memory-store.js'); require('../js/data/persistence.js');
const blank = () => ({ t: [['', ''], ['', ''], ['', '']], r: '', m: '' });
const DEF = { STW: 15, MDTW: 22, DTW: 25, LIS: 30, Other: 20 };
function fixture() { const s = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'seed_state.json'), 'utf8')); Irriga.Migrations.normalizeSchemes(s, DEF); Irriga.Migrations.profileOrg(s, { sub: 'x', div: 'y' }); return s; }
function setup(state, extra) {
  let S = state; const repo = Irriga.createRepo(() => S, { blankDay: blank }), store = Irriga.MemoryStore();
  const events = [], p = Irriga.createPersistence(Object.assign({ getState: () => S, repo, store, onStatus: (s) => events.push(s), delay: 5, retryMs: 10 }, extra || {}));
  return { repo, store, p, events, get S() { return S; }, replace(n) { S = n; } };
}
const tests = []; function t(name, fn) { tests.push([name, fn]); }

t('first flush writes every record; verify says the store equals the state', async () => {
  const h = setup(fixture()), r = await h.p.flush(), S = h.S;
  const expected = S.schemes.length + Object.keys(S.data).length + Object.keys(S.util).length + 1 /*device*/ + 1 /*meta*/;
  assert.strictEqual(r.puts, expected); assert.strictEqual(r.deletes, 0); assert.strictEqual(await h.p.verify(), 'ok');
});
t('a flush with no changes writes nothing', async () => {
  const h = setup(fixture()); await h.p.flush(); const r = await h.p.flush(); assert.deepStrictEqual([r.puts, r.deletes], [0, 0]);
});
t('reading records without changing them writes nothing', async () => {
  const h = setup(fixture()); await h.p.flush();
  h.repo.dpo.getDay('p1', '2026-10', 1); h.repo.dpo.getMonth('p2', '2026-09'); h.repo.util.get('A', '2026-09'); h.repo.schemes.byId('A');
  const r = await h.p.flush(); assert.deepStrictEqual([r.puts, r.deletes], [0, 0]);
});
t('editing one day writes exactly one record (the point-month)', async () => {
  const h = setup(fixture()); await h.p.flush();
  h.repo.dpo.ensureDay('p1', '2026-10', 9).t[0] = ['06:00', '08:45'];
  const r = await h.p.flush(); assert.deepStrictEqual(r.stores, ['dpo:p1|2026-10']); assert.strictEqual(await h.p.verify(), 'ok');
});
t('a brand-new month is written; deleting a point deletes all its months', async () => {
  const h = setup(fixture()); await h.p.flush();
  h.repo.dpo.ensureDay('p2', '2026-12', 1); let r = await h.p.flush(); assert.deepStrictEqual(r.stores, ['dpo:p2|2026-12']);
  h.repo.dpo.dropPoint('p2'); r = await h.p.flush();
  assert.ok(r.deletes >= 4); assert.strictEqual(await h.p.verify(), 'ok');
  assert.ok(!Object.keys(h.S.data).some(k => k.startsWith('p2|')));
});
t('utilisation: new statement, edited statement, dropped scheme', async () => {
  const h = setup(fixture()); await h.p.flush();
  h.repo.util.ensure('A', '2026-12', () => ({ pot: '1', f: {}, r: {}, c: {}, tpl: 'kharif' })); assert.deepStrictEqual((await h.p.flush()).stores, ['util:A|2026-12']);
  h.repo.util.get('A', '2026-09').pot = '999'; assert.deepStrictEqual((await h.p.flush()).stores, ['util:A|2026-09']);
  h.repo.util.dropScheme('A'); assert.ok((await h.p.flush()).deletes >= 3); assert.strictEqual(await h.p.verify(), 'ok');
});
t('scheme list order survives a rebuild; reordering writes only the schemes whose position changed', async () => {
  const h = setup(fixture()); await h.p.flush();
  const ids = () => Irriga.Persistence.rebuild(JSON.parse(JSON.stringify({ schemes: {}, dpo: {}, util: {}, templates: {}, device: {}, meta: {} }))).schemes;
  h.S.schemes.reverse(); const r = await h.p.flush(); assert.ok(r.puts >= 2 && r.puts <= h.S.schemes.length);
  const snap = await h.store.readAll(); assert.deepStrictEqual(Irriga.Persistence.rebuild(snap).schemes.map(s => s.id), h.S.schemes.map(s => s.id));
});
t('adding and removing a scheme and a point', async () => {
  const h = setup(fixture()); await h.p.flush();
  h.repo.schemes.add({ id: 'Z', name: 'Zed', cap: 5, points: [{ id: 'pz', name: 'P', link: '', co: '' }] }); assert.deepStrictEqual((await h.p.flush()).stores, ['schemes:Z']);
  h.repo.schemes.byId('A').points.pop(); assert.deepStrictEqual((await h.p.flush()).stores, ['schemes:A']);
  h.repo.schemes.remove('Z'); const r = await h.p.flush(); assert.deepStrictEqual([r.puts, r.deletes], [0, 1]); assert.strictEqual(await h.p.verify(), 'ok');
});
t('forms: "no list" and "empty list" are different and both survive a rebuild', async () => {
  const a = setup(fixture()); delete a.S.utTpls; await a.p.flush(); assert.strictEqual(await a.p.verify(), 'ok'); assert.ok(!('utTpls' in Irriga.Persistence.rebuild(await a.store.readAll())));
  const b = setup(fixture()); b.S.utTpls = []; await b.p.flush(); assert.strictEqual(await b.p.verify(), 'ok'); assert.deepStrictEqual(Irriga.Persistence.rebuild(await b.store.readAll()).utTpls, []);
  b.repo.templates.add({ id: 'T', name: 't' }); assert.deepStrictEqual((await b.p.flush()).stores, ['templates:T']);
  b.repo.templates.remove('T'); assert.strictEqual((await b.p.flush()).deletes, 1);
});
t('organisation names are stored in meta only; profile and notes in the device document only', async () => {
  const h = setup(fixture()); await h.p.flush();
  h.repo.org.set('sub', 'New Sub'); assert.deepStrictEqual((await h.p.flush()).stores, ['meta:main']);
  h.S.profile.name = 'Someone Else'; h.S.notes = [{ id: 'n1', t: 'x' }]; assert.deepStrictEqual((await h.p.flush()).stores, ['device:main']);
  assert.strictEqual(await h.p.verify(), 'ok');
});
t('a failed write changes nothing in the store, keeps the edit pending, and the next flush saves it', async () => {
  const h = setup(fixture()); await h.p.flush();
  h.repo.dpo.ensureDay('p1', '2026-10', 9).r = 'edited'; h.store.failNext(1);
  await assert.rejects(h.p.flush(), /injected/); assert.ok(!JSON.stringify(await h.store.readAll()).includes('"r":"edited"'));
  const r = await h.p.flush(); assert.deepStrictEqual(r.stores, ['dpo:p1|2026-10']); assert.strictEqual(await h.p.verify(), 'ok');
});
t('repeated failures keep retrying; nothing is lost when it finally succeeds', async () => {
  const h = setup(fixture()); await h.p.flush(); h.repo.dpo.ensureDay('p1', '2026-11', 20).m = 'keep me'; h.store.failNext(3);
  for (let i = 0; i < 3; i++) await assert.rejects(h.p.flush(), /injected/);
  await h.p.flush(); assert.strictEqual(await h.p.verify(), 'ok'); assert.strictEqual((await h.store.readAll()).dpo['p1|2026-11'].days[20].m, 'keep me');
});
t('an edit made through a stale reference (bypassing the repository) is caught by verify, not silently lost', async () => {
  const h = setup(fixture()); const held = h.repo.dpo.ensureDay('p1', '2026-10', 1); await h.p.flush();
  held.m = 'sneaky';                                   // no repository call, so not "touched"
  const v = await h.p.verify(); assert.ok(v.startsWith('MISMATCH') && v.includes('data'), v);
});
t('duplicate scheme ids are refused, and the pending work is kept', async () => {
  const h = setup(fixture()); await h.p.flush(); h.repo.dpo.ensureDay('p1', '2026-10', 9).m = 'x';
  h.S.schemes.push({ id: 'A', name: 'clone', points: [] }); await assert.rejects(h.p.flush(), /duplicate schemes id/);
  h.S.schemes.pop(); const r = await h.p.flush(); assert.ok(r.stores.includes('dpo:p1|2026-10'));
});
t('replacing the whole state (backup restore) removes old records and writes the new ones', async () => {
  const h = setup(fixture()); await h.p.flush();
  h.replace({ schemes: [{ id: 'Q', name: 'Q', cap: 1, points: [{ id: 'pq', name: 'P', link: '', co: '' }] }], data: { 'pq|2026-10': { 1: { t: [['01:00', '02:00'], ['', ''], ['', '']], r: '', m: '' } } }, util: {}, org: { sub: 'a', div: 'b' }, profile: { name: 'n' } });
  const r = await h.p.flush(); assert.ok(r.deletes > 5); assert.strictEqual(await h.p.verify(), 'ok');
  const snap = await h.store.readAll(); assert.deepStrictEqual(Object.keys(snap.schemes), ['Q']); assert.deepStrictEqual(Object.keys(snap.dpo), ['pq|2026-10']);
});
t('overlapping flushes are serialised and leave a consistent store', async () => {
  const h = setup(fixture()); h.repo.dpo.ensureDay('p1', '2026-10', 9).m = 'a';
  const a = h.p.flush(); h.repo.dpo.ensureDay('p1', '2026-10', 10).m = 'b'; const b = h.p.flush(); await Promise.all([a, b]);
  assert.strictEqual(await h.p.verify(), 'ok');
});
t('stored records keep today\'s shapes (day map, statement, scheme with points)', async () => {
  const h = setup(fixture()); await h.p.flush(); const s = await h.store.readAll(), S = h.S;
  assert.deepStrictEqual(s.dpo['p1|2026-10'].days, S.data['p1|2026-10']); assert.deepStrictEqual(s.util['A|2026-09'].rec, S.util['A|2026-09']);
  assert.deepStrictEqual(s.schemes['A'].value, S.schemes.find(x => x.id === 'A')); assert.strictEqual(s.dpo['p1|2026-10'].pointId, 'p1'); assert.strictEqual(s.dpo['p1|2026-10'].month, '2026-10');
});
t('the store holds copies: editing the live state after a flush does not change stored data', async () => {
  const h = setup(fixture()); await h.p.flush(); h.S.data['p1|2026-10'][1].m = 'changed later'; assert.ok(!JSON.stringify(await h.store.readAll()).includes('changed later'));
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
t('prime: a new session that primes from the database rewrites nothing', async () => {
  const a = setup(fixture()); await a.p.flush(); const snap = await a.store.readAll();
  const state = Irriga.Persistence.rebuild(snap); const repo = Irriga.createRepo(() => state, { blankDay: blank });
  const p2 = Irriga.createPersistence({ getState: () => state, repo, store: Irriga.MemoryStore() }); p2.prime(snap);
  const r = await p2.flush(); assert.deepStrictEqual([r.puts, r.deletes], [0, 0]);
});
t('prime: without priming the same session would rewrite every record', async () => {
  const a = setup(fixture()); await a.p.flush(); const snap = await a.store.readAll();
  const state = Irriga.Persistence.rebuild(snap); const repo = Irriga.createRepo(() => state, { blankDay: blank });
  const r = await Irriga.createPersistence({ getState: () => state, repo, store: Irriga.MemoryStore() }).flush(); assert.ok(r.puts > 10);
});
t('prime: an edit after priming writes only that record', async () => {
  const a = setup(fixture()); await a.p.flush(); const snap = await a.store.readAll();
  const state = Irriga.Persistence.rebuild(snap); const repo = Irriga.createRepo(() => state, { blankDay: blank });
  const p2 = Irriga.createPersistence({ getState: () => state, repo, store: Irriga.MemoryStore() }); p2.prime(snap);
  repo.dpo.ensureDay('p1', '2026-10', 9).m = 'x'; assert.deepStrictEqual((await p2.flush()).stores, ['dpo:p1|2026-10']);
});
t('schedule: many saves close together become one write; status goes pending -> saved', async () => {
  const h = setup(fixture()); await h.p.flush(); h.events.length = 0; const before = h.p.history().length;
  for (let i = 1; i <= 5; i++) { h.repo.dpo.ensureDay('p1', '2026-10', 10 + i).m = 'm' + i; h.p.schedule(); }
  await wait(60); assert.strictEqual(h.p.history().length, before + 1); assert.deepStrictEqual(h.events.filter((e, i, a) => e !== a[i - 1]), ['pending', 'saved']); assert.strictEqual(await h.p.verify(), 'ok');
});
t('failed save: status failed, edit kept, automatic retry succeeds, status saved', async () => {
  const h = setup(fixture()); await h.p.flush(); h.events.length = 0;
  h.repo.dpo.ensureDay('p1', '2026-10', 9).m = 'keep'; h.store.failNext(2); h.p.schedule(0); await wait(120);
  assert.ok(h.events.includes('failed')); assert.strictEqual(h.events[h.events.length - 1], 'saved'); assert.strictEqual((await h.store.readAll()).dpo['p1|2026-10'].days[9].m, 'keep');
});
t('retry() saves immediately after a failure', async () => {
  const h = setup(fixture(), { retryMs: 5000 }); await h.p.flush(); h.repo.dpo.ensureDay('p1', '2026-10', 9).m = 'r'; h.store.failNext(1); h.p.schedule(0); await wait(30);
  assert.strictEqual(h.events[h.events.length - 1], 'failed'); await h.p.retry(); assert.strictEqual(h.events[h.events.length - 1], 'saved'); assert.strictEqual(await h.p.verify(), 'ok');
});
t('flushNow cancels a pending timer and writes straight away', async () => {
  const h = setup(fixture(), { delay: 5000 }); await h.p.flush(); h.repo.dpo.ensureDay('p1', '2026-10', 9).m = 'n'; h.p.schedule(); await h.p.flushNow();
  assert.strictEqual((await h.store.readAll()).dpo['p1|2026-10'].days[9].m, 'n');
});
t('back-off doubles after each failure and restarts from the base when the user taps Retry', async () => {
  const h = setup(fixture(), { retryMs: 10 }); await h.p.flush(); h.repo.dpo.ensureDay('p1', '2026-10', 9).m = 'b';
  try {
    h.store.failNext(1000); h.p.schedule(0); await wait(100);
    assert.ok(h.p.nextRetryMs() >= 40, 'delay grew to ' + h.p.nextRetryMs());
    await h.p.retry();                                         // still failing: delay restarts at the base, then doubles once
    assert.strictEqual(h.p.nextRetryMs(), 20);
  } finally { h.store.failNext(0); await wait(80); }           // let the pending retry succeed so no timer is left behind
  assert.strictEqual(await h.p.verify(), 'ok');
});
(async () => {
  let passed = 0;
  for (const [name, fn] of tests) { try { await fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.log('  FAIL ' + name + '\n       ' + (e && e.message)); process.exitCode = 1; } }
  console.log('\n' + passed + ' tests passed');
  process.exit(process.exitCode || 0);   // never wait for stray retry timers
})();
