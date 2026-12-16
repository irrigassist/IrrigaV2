// Migration tests (no browser). Run: node tests/migrate.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
global.window = global;
['data/repositories', 'data/migrations', 'data/memory-store', 'data/persistence', 'features/reports/calc', 'data/migrate'].forEach((f) => require('../js/' + f + '.js'));
const SEED = fs.readFileSync(path.join(__dirname, 'fixtures', 'seed_state.json'), 'utf8');
const clone = (x) => JSON.parse(JSON.stringify(x)), canon = (x) => Irriga.Persistence.canon(x);

function env(text, over) {
  const store = Irriga.MemoryStore(), data = { 'dpo.v1': text }, discarded = [];
  const ls = { setItem: (k, v) => { if (over && over.lsFails) throw new Error('quota'); data[k] = v; }, removeItem: (k) => { delete data[k]; } };
  const o = Object.assign({ text, store, reopen: () => Promise.resolve(store), discard: (s) => { discarded.push(s.length); store.clear(); return Promise.resolve(); }, ls, now: () => new Date('2026-12-09T10:00:00Z') }, (over && over.o) || {});
  return { o, store, data, discarded, run: () => Irriga.Migrate.run(o) };
}
let passed = 0; const tests = [];
function t(name, fn) { tests.push([name, fn]); }

t('migrates the seed: data identical, backup stored and readable, mark written, old key renamed not deleted', async () => {
  const e = env(SEED), r = await e.run();
  assert.strictEqual(r.status, 'migrated'); assert.strictEqual(r.renamed, true);
  assert.strictEqual(e.data['dpo.v1.legacy'], SEED); assert.ok(!('dpo.v1' in e.data));
  assert.strictEqual((await e.store.get('backups', 'pre-migration')).json, SEED);
  const snap = await e.store.readAll(); assert.strictEqual(snap.meta.migration.verified, true); assert.strictEqual(snap.meta.migration.from, 'dpo.v1');
  assert.strictEqual(canon(Irriga.Persistence.rebuild(snap)), canon(Irriga.Migrate.expected(JSON.parse(SEED))));
  assert.deepStrictEqual(snap.meta.migration.counts, Irriga.Migrate.counts(JSON.parse(SEED)));
});
t('a record that reads back wrong fails verification: nothing renamed, database discarded', async () => {
  const e = env(SEED); const real = e.store;
  e.o.reopen = () => Promise.resolve({ write: (b) => real.write(b), get: (s, k) => real.get(s, k), close() {}, readAll: async () => { const s = await real.readAll(); const k = Object.keys(s.dpo)[0]; const d = s.dpo[k].days; d[Object.keys(d)[0]].t[0][0] = '23:59'; return s; } });
  const r = await e.run(); assert.strictEqual(r.status, 'failed'); assert.match(r.message, /differs/);
  assert.strictEqual(e.data['dpo.v1'], SEED); assert.ok(!('dpo.v1.legacy' in e.data)); assert.strictEqual(e.discarded.length, 1); assert.deepStrictEqual(Object.keys((await real.readAll()).dpo), []);
});
t('a missing record fails the count and data checks', async () => {
  const e = env(SEED); const real = e.store;
  e.o.reopen = () => Promise.resolve({ write: (b) => real.write(b), get: (s, k) => real.get(s, k), close() {}, readAll: async () => { const s = await real.readAll(); delete s.dpo[Object.keys(s.dpo)[0]]; return s; } });
  assert.strictEqual((await e.run()).status, 'failed'); assert.strictEqual(e.data['dpo.v1'], SEED);
});
t('backup write fails: nothing else is written, old data untouched', async () => {
  const e = env(SEED); e.store.failNext(1); const r = await e.run();
  assert.strictEqual(r.status, 'failed'); assert.strictEqual(e.data['dpo.v1'], SEED); assert.ok(!('dpo.v1.legacy' in e.data)); assert.deepStrictEqual(Object.keys((await e.store.readAll()).dpo), []);
});
t('main write fails (storage full): database discarded, old data untouched', async () => {
  const e = env(SEED); let n = 0; const real = e.store; e.o.store = { write: (b) => (++n === 2 ? Promise.reject(new Error('QuotaExceededError')) : real.write(b)), get: (s, k) => real.get(s, k), readAll: () => real.readAll(), close() {} };
  const r = await e.run(); assert.strictEqual(r.status, 'failed'); assert.match(r.message, /Quota/); assert.strictEqual(e.data['dpo.v1'], SEED); assert.strictEqual(e.discarded.length, 1);
});
t('the migration mark write fails: still treated as failed and nothing renamed', async () => {
  const e = env(SEED); let n = 0; const real = e.store; const wrapped = { write: (b) => (b.puts.some((p) => p.key === 'migration') ? Promise.reject(new Error('disk error')) : real.write(b)), get: (s, k) => real.get(s, k), readAll: () => real.readAll(), close() {} };
  e.o.store = wrapped; e.o.reopen = () => Promise.resolve(wrapped);
  const r = await e.run(); assert.strictEqual(r.status, 'failed'); assert.strictEqual(e.data['dpo.v1'], SEED); assert.ok(!('dpo.v1.legacy' in e.data));
});
t('unreadable old data: reported, left exactly as it was, nothing written', async () => {
  const e = env('{ this is not json'); const r = await e.run();
  assert.strictEqual(r.status, 'unreadable'); assert.strictEqual(e.data['dpo.v1'], '{ this is not json'); assert.deepStrictEqual(Object.keys((await e.store.readAll()).meta), []);
});
t('old data without a schemes list is skipped, untouched', async () => {
  for (const txt of ['null', '42', '{"profile":{"name":"x"}}', '[]']) { const e = env(txt); const r = await e.run(); assert.strictEqual(r.status, 'skipped', txt); assert.strictEqual(e.data['dpo.v1'], txt); }
});
t('duplicate scheme ids (only possible with old clock ids) cannot be migrated and nothing changes', async () => {
  const s = JSON.parse(SEED); s.schemes.push(clone(s.schemes[0])); const txt = JSON.stringify(s), e = env(txt);
  const r = await e.run(); assert.strictEqual(r.status, 'failed'); assert.match(r.message, /duplicate/); assert.strictEqual(e.data['dpo.v1'], txt);
});
t('unknown extra top-level keys and an empty-but-valid state survive', async () => {
  const s = JSON.parse(SEED); s.futureThing = { a: [1, 2, { b: 'c' }] }; s.notes = [{ id: 'n1', t: 'unicode ✓ ₹ "quoted" | pipe\nnewline' }];
  let e = env(JSON.stringify(s)); assert.strictEqual((await e.run()).status, 'migrated'); assert.deepStrictEqual((await e.store.readAll()).device.main.futureThing, s.futureThing);
  e = env('{"schemes":[]}'); assert.strictEqual((await e.run()).status, 'migrated');
});
t('if renaming the old key fails, the migration still succeeds and the old key stays', async () => {
  const e = env(SEED, { lsFails: true }); const r = await e.run(); assert.strictEqual(r.status, 'migrated'); assert.strictEqual(r.renamed, false); assert.strictEqual(e.data['dpo.v1'], SEED);
});
t('totals are part of verification: they are equal for old and rebuilt data, and move when data changes', async () => {
  const a = Irriga.Migrate.totalsOf(JSON.parse(SEED)), b = JSON.parse(SEED); b.data['p1|2026-10'][1].t[0][1] = '09:30';
  assert.notDeepStrictEqual(Irriga.Migrate.totalsOf(b), a); assert.deepStrictEqual(Irriga.Migrate.totalsOf(clone(JSON.parse(SEED))), a);
});

t('a backup that cannot be read back stops the migration before anything else is written', async () => {
  const e = env(SEED), real = e.store; let wrote = [];
  e.o.store = { write: (b) => { wrote.push(b.puts.map((p) => p.store)); return real.write(b); }, get: async () => undefined, readAll: () => real.readAll(), close() {} };
  const r = await e.run(); assert.strictEqual(r.status, 'failed'); assert.match(r.message, /backup/); assert.strictEqual(e.data['dpo.v1'], SEED); assert.deepStrictEqual(wrote, [['backups']]);
});
t('a backup that reads back different text also stops it', async () => {
  const e = env(SEED), real = e.store; e.o.store = { write: (b) => real.write(b), get: async () => ({ json: SEED + ' ' }), readAll: () => real.readAll(), close() {} };
  assert.strictEqual((await e.run()).status, 'failed'); assert.strictEqual(e.data['dpo.v1'], SEED);
});
t('an odd old record that makes the report code crash does not block the migration (data comparison still enforced)', async () => {
  const s = JSON.parse(SEED); s.data['p1|2026-10']['1'] = { r: 'no t array' }; const txt = JSON.stringify(s), e = env(txt);
  const r = await e.run(); assert.strictEqual(r.status, 'migrated'); assert.strictEqual(canon(Irriga.Persistence.rebuild(await e.store.readAll())), canon(Irriga.Migrate.expected(s)));
});

/* ---- fuzz: 300 random datasets, each migrated, then each corrupted in one random place ---- */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const WORDS = ['Alpha', 'Beta ✓', 'दुलियाजान', 'a|b', 'q"uote', "it's", 'line\nbreak', '', ' ', '😀', 'x'.repeat(300), '0', 'true', 'null'];
function randomState(rand) {
  const pick = (a) => a[Math.floor(rand() * a.length)], int = (n) => Math.floor(rand() * n), S = { schemes: [], data: {}, util: {} };
  const ns = 1 + int(5); let pid = 0;
  for (let i = 0; i < ns; i++) { const pts = []; for (let j = 0, m = 1 + int(4); j < m; j++) pts.push({ id: 'p' + (pid++), name: pick(WORDS), link: pick(WORDS), co: pick(WORDS) }); S.schemes.push({ id: 's' + i, name: pick(WORDS), type: pick(['STW', 'MDTW', 'DTW', 'LIS', 'Other']), cap: 1 + int(40), power: pick(['solar', 'electric']), uin: pick(WORDS), points: pts }); }
  S.schemes.forEach((sc) => sc.points.forEach((p) => { for (let m = 1, k = int(6); m <= k; m++) { const mo = {}; for (let d = 1, n = int(29); d <= n; d++) { const runs = int(4); mo[d] = { t: [0, 1, 2].map((q) => q < runs ? [String(5 + q * 4).padStart(2, '0') + ':' + pick(['00', '15', '30', '45']), String(8 + q * 4).padStart(2, '0') + ':' + pick(['00', '30'])] : ['', '']), r: pick(WORDS), m: pick(WORDS) }; if (rand() < 0.1) mo[d].a = true; if (rand() < 0.1) mo[d].x = true; } S.data[p.id + '|2026-' + String(m).padStart(2, '0')] = mo; } }));
  S.schemes.forEach((sc) => { for (let m = 1, k = int(4); m <= k; m++) S.util[sc.id + '|2026-' + String(m).padStart(2, '0')] = { date: pick(['', '2026-10-02']), pot: pick(['', '12.5', 'x']), prog: pick(['', '9']), volo: pick(['', '500']), f: { 0: pick(['', '2', '2.25']) }, r: {}, c: { gen: pick(['', '3']) }, tpl: 'kharif' }; });
  if (rand() < 0.5) S.utTpls = rand() < 0.5 ? [] : [{ id: 'tpl_x', name: pick(WORDS), crops: [], cats: [] }];
  if (rand() < 0.8) S.org = { sub: pick(WORDS), div: pick(WORDS) };
  S.profile = { name: pick(WORDS) }; S.notes = [{ id: 'n', t: pick(WORDS) }]; S.prefs = { accent: 'teal' };
  return S;
}
function leaves(o, path, out) { if (o && typeof o === 'object') Object.keys(o).forEach((k) => leaves(o[k], path.concat(k), out)); else if (typeof o === 'string' || typeof o === 'number') out.push(path); }
t('fuzz: 300 random datasets migrate to an exact copy, and one corrupted value is always caught', async () => {
  const rand = rng(20261209); let migrated = 0, caught = 0;
  for (let i = 0; i < 300; i++) {
    const S = randomState(rand), txt = JSON.stringify(S);
    const e = env(txt); const r = await e.run(); assert.strictEqual(r.status, 'migrated', 'case ' + i + ': ' + r.message); migrated++;
    assert.strictEqual(canon(Irriga.Persistence.rebuild(await e.store.readAll())), canon(Irriga.Migrate.expected(S)), 'case ' + i);
    // same data again, but one stored value is corrupted on the way back
    const e2 = env(txt), real = e2.store;
    e2.o.reopen = () => Promise.resolve({ write: (b) => real.write(b), get: (s, k) => real.get(s, k), close() {}, readAll: async () => {
      const snap = await real.readAll(), cand = [];
      ['dpo', 'util', 'schemes', 'templates'].forEach((n) => Object.keys(snap[n]).forEach((k) => { const w = snap[n][k], root = n === 'dpo' ? w.days : n === 'util' ? w.rec : w.value; const l = []; leaves(root, [], l); l.forEach((p) => cand.push([root, p])); }));
      const dev = snap.device.main; if (dev) { const l = []; leaves(dev, [], l); l.forEach((p) => cand.push([dev, p])); }
      if (cand.length) { const [root, p] = cand[Math.floor(rand() * cand.length)]; let o = root; p.slice(0, -1).forEach((k) => { o = o[k]; }); const last = p[p.length - 1]; o[last] = typeof o[last] === 'number' ? o[last] + 1 : o[last] + '#'; }
      return snap; } });
    const r2 = await e2.run(); assert.strictEqual(r2.status, 'failed', 'corruption not caught in case ' + i); assert.strictEqual(e2.data['dpo.v1'], txt); caught++;
  }
  assert.strictEqual(migrated, 300); assert.strictEqual(caught, 300);
});

(async () => {
  for (const [name, fn] of tests) { try { await fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.log('  FAIL ' + name + '\n       ' + (e && e.message)); process.exitCode = 1; } }
  console.log('\n' + passed + ' tests passed'); process.exit(process.exitCode || 0);
})();
