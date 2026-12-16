// Unit tests for js/data/repositories.js and local-store.js. Run: node tests/repo.test.js
const assert = require('assert');
global.window = global;
global.localStorage = (function () { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; })();
global.crypto = require('crypto').webcrypto;
require('../js/core/ids.js');
require('../js/core/policy.js');
require('../js/data/local-store.js');
require('../js/data/repositories.js');
require('../js/data/migrations.js');

let passed = 0;
function t(name, fn) { try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1; } }
const blank = () => ({ t: [['', ''], ['', ''], ['', '']], r: '', m: '' });
function mk(state) { let S = state; const R = Irriga.createRepo(() => S, { blankDay: blank }); return { R, set: s => { S = s; } }; }

t('getDay returns null for missing month and missing day', () => {
  const { R } = mk({ data: { 'p1|2026-10': { 1: { t: 1 } } } });
  assert.strictEqual(R.dpo.getDay('p1', '2026-09', 1), null);
  assert.strictEqual(R.dpo.getDay('p1', '2026-10', 2), null);
  assert.deepStrictEqual(R.dpo.getDay('p1', '2026-10', 1), { t: 1 });
});
t('getDay does not create anything', () => {
  const s = { data: {} }; const { R } = mk(s);
  R.dpo.getDay('p1', '2026-10', 1); assert.deepStrictEqual(s.data, {});
});
t('ensureDay creates a blank day once and returns the same reference', () => {
  const s = { data: {} }; const { R } = mk(s);
  const a = R.dpo.ensureDay('p1', '2026-10', 5), b = R.dpo.ensureDay('p1', '2026-10', 5);
  assert.strictEqual(a, b); a.r = 'x'; assert.strictEqual(s.data['p1|2026-10'][5].r, 'x');
});
t('snapshotMonth is a deep copy, {} when absent', () => {
  const s = { data: { 'p1|2026-10': { 1: { r: 'a' } } } }; const { R } = mk(s);
  const snap = R.dpo.snapshotMonth('p1', '2026-10'); s.data['p1|2026-10'][1].r = 'changed';
  assert.strictEqual(snap[1].r, 'a'); assert.deepStrictEqual(R.dpo.snapshotMonth('p9', '2026-10'), {});
});
t('setMonth then getMonth', () => {
  const { R } = mk({ data: {} }); R.dpo.setMonth('p1', '2026-10', { 1: 1 }); assert.deepStrictEqual(R.dpo.getMonth('p1', '2026-10'), { 1: 1 });
});
t('dropPoint removes only that point (prefix must include the separator)', () => {
  const s = { data: { 'p1|2026-10': {}, 'p1|2026-11': {}, 'p10|2026-10': {}, 'p2|2026-10': {} } }; const { R } = mk(s);
  R.dpo.dropPoint('p1'); assert.deepStrictEqual(Object.keys(s.data).sort(), ['p10|2026-10', 'p2|2026-10']);
});
t('repo follows a replaced state object (backup restore / erase)', () => {
  const h = mk({ data: { 'p1|2026-10': { 1: { r: 'old' } } } });
  h.set({ data: { 'p1|2026-10': { 1: { r: 'new' } } } });
  assert.strictEqual(h.R.dpo.getDay('p1', '2026-10', 1).r, 'new');
});
t('util.latestBefore picks the newest earlier record for the same scheme only', () => {
  const u = { 'A|2025-02': { n: 1 }, 'A|2026-09': { n: 2 }, 'A|2026-10': { n: 3 }, 'AB|2026-09': { n: 9 }, 'B|2026-08': { n: 8 } };
  const { R } = mk({ util: u });
  assert.deepStrictEqual(R.util.latestBefore('A', '2026-10'), { month: '2026-09', rec: { n: 2 } });
  assert.deepStrictEqual(R.util.latestBefore('A', '2026-11'), { month: '2026-10', rec: { n: 3 } });
  assert.strictEqual(R.util.latestBefore('A', '2025-02'), null);   // strictly before
  assert.strictEqual(R.util.latestBefore('C', '2026-10'), null);
});
t('util.latestBefore does not confuse schemes whose ids share a prefix', () => {
  const { R } = mk({ util: { 'AB|2026-09': { n: 9 } } }); assert.strictEqual(R.util.latestBefore('A', '2026-10'), null);
});
t('util.ensure creates once using the factory', () => {
  const s = { util: {} }; const { R } = mk(s); let calls = 0;
  const a = R.util.ensure('A', '2026-10', () => { calls++; return { x: 1 }; }), b = R.util.ensure('A', '2026-10', () => { calls++; return { x: 2 }; });
  assert.strictEqual(a, b); assert.strictEqual(calls, 1);
});
t('util.dropScheme / has / count', () => {
  const s = { util: { 'A|2026-09': { tpl: 't1' }, 'A|2026-10': { tpl: 'kharif' }, 'AB|2026-10': { tpl: 'kharif' } } }; const { R } = mk(s);
  assert.strictEqual(R.util.count(), 3); assert.ok(R.util.has('A', '2026-09')); assert.ok(!R.util.has('A', '2026-11'));
  R.util.dropScheme('A'); assert.deepStrictEqual(Object.keys(s.util), ['AB|2026-10']);
});
t('retention.before is strictly older than cutoff, covers data and util, remove deletes', () => {
  const s = { data: { 'p1|2025-11': {}, 'p1|2025-12': {}, 'p1|2026-01': {} }, util: { 'A|2025-02': {}, 'A|2025-12': {} } }; const { R } = mk(s);
  const old = R.retention.before('2025-12');
  assert.deepStrictEqual(old, [['data', 'p1|2025-11'], ['util', 'A|2025-02']]);
  old.forEach(R.retention.remove); assert.deepStrictEqual(Object.keys(s.data), ['p1|2025-12', 'p1|2026-01']);
});
t('schemes.byId', () => {
  const { R } = mk({ schemes: [{ id: 'A' }, { id: 'B', n: 1 }] }); assert.strictEqual(R.schemes.byId('B').n, 1); assert.strictEqual(R.schemes.byId('Z'), undefined);
});
t('ensureStore adds missing containers without touching existing ones', () => {
  const s = { data: { k: 1 } }; const { R } = mk(s); R.util.ensureStore(); R.dpo.ensureStore();
  assert.deepStrictEqual(s.util, {}); assert.deepStrictEqual(s.data, { k: 1 });
});
t('LocalStore: save/load roundtrip, load of missing or corrupt key gives null, remove works', () => {
  assert.strictEqual(Irriga.LocalStore.load('nope'), null);
  assert.strictEqual(Irriga.LocalStore.save('k', { a: 1 }), true); assert.deepStrictEqual(Irriga.LocalStore.load('k'), { a: 1 });
  localStorage.setItem('bad', '{oops'); assert.strictEqual(Irriga.LocalStore.load('bad'), null);
  Irriga.LocalStore.remove('k'); assert.strictEqual(Irriga.LocalStore.load('k'), null);
});
t('LocalStore.save reports failure instead of throwing (e.g. storage full)', () => {
  const orig = localStorage.setItem; localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  assert.strictEqual(Irriga.LocalStore.save('k', {}), false); localStorage.setItem = orig;
});

/* ---- schemes, points, templates, org, migrations (Phase 3b) ---- */
const SCH = () => ({ schemes: [{ id: 'A', name: 'Alpha', points: [{ id: 'p1', name: 'P1' }, { id: 'p2', name: 'P2' }] }, { id: 'B', name: 'Beta', points: [{ id: 'p3', name: 'P3' }] }] });
t('schemes: all/count/first/has/byId', () => {
  const { R } = mk(SCH());
  assert.strictEqual(R.schemes.count(), 2); assert.strictEqual(R.schemes.first().id, 'A'); assert.strictEqual(R.schemes.all().length, 2);
  assert.ok(R.schemes.has('B')); assert.ok(!R.schemes.has('Z')); assert.strictEqual(R.schemes.byId('B').name, 'Beta'); assert.strictEqual(R.schemes.byId('Z'), undefined);
});
t('schemes.first on an empty list is undefined', () => { assert.strictEqual(mk({ schemes: [] }).R.schemes.first(), undefined); });
t('schemes.find uses the predicate', () => {
  const { R } = mk(SCH()); assert.strictEqual(R.schemes.find(s => s.name === 'Beta').id, 'B'); assert.strictEqual(R.schemes.find(() => false), undefined);
});
t('schemes.add appends and returns the scheme; remove drops by id only', () => {
  const s = SCH(); const { R } = mk(s);
  const n = R.schemes.add({ id: 'C', points: [] }); assert.strictEqual(n.id, 'C'); assert.strictEqual(s.schemes.length, 3);
  R.schemes.remove('A'); assert.deepStrictEqual(s.schemes.map(x => x.id), ['B', 'C']);
  R.schemes.remove('nope'); assert.strictEqual(s.schemes.length, 2);
});
t('schemes.remove replaces the array, so later reads see the new list', () => {
  const h = mk(SCH()); const before = h.R.schemes.all(); h.R.schemes.remove('A'); assert.notStrictEqual(h.R.schemes.all(), before); assert.strictEqual(h.R.schemes.count(), 1);
});
t('schemes.point finds a point by scheme and point id; undefined otherwise', () => {
  const { R } = mk(SCH());
  assert.strictEqual(R.schemes.point('A', 'p2').name, 'P2'); assert.strictEqual(R.schemes.point('A', 'p3'), undefined);
  assert.strictEqual(R.schemes.point('Z', 'p1'), undefined); assert.strictEqual(R.schemes.point(null, null), undefined);
});
t('templates: all defaults to [], add creates the list, replace swaps by id, remove filters', () => {
  const s = {}; const { R } = mk(s);
  assert.deepStrictEqual(R.templates.all(), []); assert.strictEqual(s.utTpls, undefined);
  R.templates.add({ id: 't1', name: 'one' }); R.templates.add({ id: 't2', name: 'two' });
  R.templates.replace({ id: 't1', name: 'ONE' }); assert.deepStrictEqual(s.utTpls.map(x => x.name), ['ONE', 'two']);
  R.templates.remove('t2'); assert.deepStrictEqual(s.utTpls.map(x => x.id), ['t1']);
  R.templates.remove('zzz'); assert.strictEqual(s.utTpls.length, 1);
});
t('templates.replace and remove tolerate a state with no list yet', () => {
  const s = {}; const { R } = mk(s); R.templates.replace({ id: 'x' }); R.templates.remove('x'); assert.deepStrictEqual(s.utTpls, []);
});
t('org: ensure only fills when missing; set writes one field; setBoth sets div and sub in that order', () => {
  const s = {}; const { R } = mk(s);
  R.org.ensure({ sub: 'S0', div: 'D0' }); R.org.ensure({ sub: 'S1', div: 'D1' }); assert.deepStrictEqual(s.org, { sub: 'S0', div: 'D0' });
  R.org.set('sub', 'S2'); assert.strictEqual(R.org.sub(), 'S2'); assert.strictEqual(R.org.div(), 'D0');
  R.org.setBoth('DIV', 'SUB'); assert.strictEqual(s.org.div, 'DIV'); assert.strictEqual(s.org.sub, 'SUB');
});
const DEF = { STW: 15, LIS: 30 };
t('migration: oldest shape (no points) becomes one point with the scheme fields', () => {
  const s = { schemes: [{ id: 'L', name: 'Legacy', type: 'LIS', cap: 30, solar: true }] }; Irriga.Migrations.normalizeSchemes(s, DEF);
  assert.deepStrictEqual(s.schemes[0], { id: 'L', name: 'Legacy', type: 'LIS', cap: 30, power: 'solar', uin: '', points: [{ id: 'L', name: 'Point 1', link: '', co: '' }] });
});
t('migration: non-solar legacy scheme becomes electric; missing cap uses the type default', () => {
  const s = { schemes: [{ id: 'X', name: 'X', type: 'STW' }] }; Irriga.Migrations.normalizeSchemes(s, DEF);
  assert.strictEqual(s.schemes[0].power, 'electric'); assert.strictEqual(s.schemes[0].cap, 15);
});
t('migration: scheme fields lifted from its first point, point link/co kept, extra point fields dropped', () => {
  const s = { schemes: [{ id: 'M', name: 'Older', points: [{ id: 'M', name: 'Point 1', type: 'DTW', cap: 25, power: 'electric', uin: 'U-M', link: 'L', co: '1,2' }] }] };
  Irriga.Migrations.normalizeSchemes(s, DEF);
  assert.deepStrictEqual(s.schemes[0], { id: 'M', name: 'Older', type: 'DTW', cap: 25, power: 'electric', uin: 'U-M', points: [{ id: 'M', name: 'Point 1', link: 'L', co: '1,2' }] });
});
t('migration: current-shape schemes are unchanged and the migration is idempotent', () => {
  const s = SCH(); s.schemes.forEach(x => { x.type = 'STW'; x.cap = 10; x.power = 'solar'; x.uin = ''; x.points.forEach(p => { p.link = ''; p.co = ''; }); });
  const once = JSON.stringify(s); Irriga.Migrations.normalizeSchemes(s, DEF); assert.strictEqual(JSON.stringify(s), once);
  Irriga.Migrations.normalizeSchemes(s, DEF); assert.strictEqual(JSON.stringify(s), once);
});

/* ---- Phase 3c: ids, form usage, policy, profile/org migration ---- */
t('newId: prefix, 20 hex chars, never contains the record-key separator', () => {
  for (const p of ['s', 'p', 'tpl']) { const id = Irriga.newId(p); assert.ok(new RegExp('^' + p + '_[0-9a-f]{20}$').test(id), id); assert.ok(!id.includes('|')); }
});
t('newId: 20000 ids are all different', () => {
  const seen = new Set(); for (let i = 0; i < 20000; i++) seen.add(Irriga.newId('p')); assert.strictEqual(seen.size, 20000);
});
t('newId works without the crypto API (old browsers) and still gives different ids', () => {
  const saved = global.crypto; Object.defineProperty(global, 'crypto', { value: undefined, configurable: true });
  const a = Irriga.newId('s'), b = Irriga.newId('s');
  Object.defineProperty(global, 'crypto', { value: saved, configurable: true });
  assert.ok(/^s_[0-9a-f]{20}$/.test(a), a); assert.notStrictEqual(a, b);
});
t('util.countUsingTemplate ignores the statement being edited', () => {
  const s = { util: { 'A|2026-10': { tpl: 'T' }, 'A|2026-11': { tpl: 'T' }, 'B|2026-10': { tpl: 'T' }, 'A|2026-12': { tpl: 'kharif' } } }; const { R } = mk(s);
  assert.strictEqual(R.util.countUsingTemplate('T', 'A', '2026-10'), 2);
  assert.strictEqual(R.util.countUsingTemplate('T', 'A', '2026-12'), 3);
  assert.strictEqual(R.util.countUsingTemplate('nope', 'A', '2026-10'), 0);
  assert.strictEqual(R.util.countUsingTemplate('T', 'Z', '2000-01'), 3);
});
t('Policy.canEditOrg is true today (single user per device)', () => { assert.strictEqual(Irriga.Policy.canEditOrg({ role: 'SA' }), true); assert.strictEqual(Irriga.Policy.canEditOrg(null), true); });
t('migration profileOrg: org already saved -> profile copy is dropped, org untouched', () => {
  const s = { org: { sub: 'S', div: 'D' }, profile: { name: 'n', division: 'old D', sub: 'old S' } }; Irriga.Migrations.profileOrg(s, { sub: 'dS', div: 'dD' });
  assert.deepStrictEqual(s.org, { sub: 'S', div: 'D' }); assert.deepStrictEqual(s.profile, { name: 'n' });
});
t('migration profileOrg: org never saved -> adopts profile values, falls back to defaults per field', () => {
  const s = { profile: { name: 'n', division: 'PD' } }; Irriga.Migrations.profileOrg(s, { sub: 'dS', div: 'dD' });
  assert.deepStrictEqual(s.org, { sub: 'dS', div: 'PD' }); assert.ok(!('division' in s.profile) && !('sub' in s.profile));
});
t('migration profileOrg: no profile, or profile without those fields, changes nothing', () => {
  const a = { schemes: [] }; Irriga.Migrations.profileOrg(a, {}); assert.deepStrictEqual(a, { schemes: [] });
  const b = { profile: { name: 'n' } }; Irriga.Migrations.profileOrg(b, { sub: 'x', div: 'y' }); assert.deepStrictEqual(b, { profile: { name: 'n' } });
});

console.log('\n' + passed + ' tests passed'); 
