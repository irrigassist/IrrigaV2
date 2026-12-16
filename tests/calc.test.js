// Calculator tests: no browser, no DOM. Run: node tests/calc.test.js
// Golden numbers marked [app] are what the ORIGINAL app displayed for tests/fixtures/seed_state.json.
const assert = require('assert'), fs = require('fs'), path = require('path');
global.window = global;
require('../js/data/repositories.js'); require('../js/data/migrations.js'); require('../js/features/reports/calc.js');
const C = Irriga.Calc;
const blank = () => ({ t: [['', ''], ['', ''], ['', '']], r: '', m: '' });
const DEF = { STW: 15, MDTW: 22, DTW: 25, LIS: 30, Other: 20 };
function load() {
  const s = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'seed_state.json'), 'utf8'));
  Irriga.Migrations.normalizeSchemes(s, DEF); return s;
}
function reports(state, now) {
  const repo = Irriga.createRepo(() => state, { blankDay: blank });
  return { repo, rep: C.createReports({ repo, now: () => now || new Date(2026, 11, 8, 10, 0, 0) }) };
}
let passed = 0;
function t(name, fn) { try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1; } }

t('tm / mins / dayMins edge cases', () => {
  assert.strictEqual(C.tm(''), null); assert.strictEqual(C.tm(null), null); assert.strictEqual(C.tm('06:30'), 390); assert.strictEqual(C.tm('00:00'), 0);
  assert.strictEqual(C.mins('06:00', '09:00'), 180); assert.strictEqual(C.mins('09:00', '06:00'), 0); assert.strictEqual(C.mins('', '09:00'), 0); assert.strictEqual(C.mins('06:00', ''), 0);
  assert.strictEqual(C.dayMins(null), 0); assert.strictEqual(C.dayMins(undefined), 0);
  assert.strictEqual(C.dayMins({ t: [['06:00', '08:15'], ['15:00', '16:45'], ['', '']] }), 135 + 105);
});
t('volume rounds to one decimal; utility volume to whole m3 (the two differ on purpose, see CURRENT_STATE finding)', () => {
  assert.strictEqual(C.volume(130, 10), 21.7);
  const state = { schemes: [{ id: 'S', cap: 10, points: [{ id: 'p' }] }], data: { 'p|2026-10': { 1: { t: [['06:00', '08:10'], ['', ''], ['', '']], r: '', m: '' } } }, util: {} };
  const { rep } = reports(state); assert.strictEqual(rep.utilVolume(state.schemes[0], '2026-10').vol, 22);
});
t('utility volume rounds to nearest (not up, not down): 21.3 -> 21, 21.5 -> 22, 21.7 -> 22', () => {
  function util(minutes) {
    const h = Math.floor(minutes / 60), m = minutes % 60, end = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    const state = { schemes: [{ id: 'S', cap: 10, points: [{ id: 'p' }] }], data: { 'p|2026-10': { 1: { t: [['00:00', end], ['', ''], ['', '']], r: '', m: '' } } }, util: {} };
    return reports(state).rep.utilVolume(state.schemes[0], '2026-10').vol;
  }
  assert.strictEqual(util(128), 21); assert.strictEqual(util(129), 22); assert.strictEqual(util(130), 22); assert.strictEqual(util(125), 21);
});
t('nv / sumv / fd / monthLabel', () => {
  assert.strictEqual(C.nv('12.5'), 12.5); assert.strictEqual(C.nv(''), null); assert.strictEqual(C.nv('abc'), null);
  assert.strictEqual(C.sumv(['1.005', '', '2']), 3.01); assert.strictEqual(C.sumv(['', 'x']), null);
  assert.strictEqual(C.fd('2026-10-02'), '02-10-2026'); assert.strictEqual(C.fd(''), '');
  assert.strictEqual(C.monthLabel('2026-10'), 'October 2026');
});
t('[app] DPO totals match what the app displayed (hours, m3, days run)', () => {
  const s = load(), { rep } = reports(s), T = rep.totals().dpo;
  assert.deepStrictEqual(T['p1|2026-10'], { mins: 19 * 60 + 30, vol: 195, daysRun: 6 });
  assert.deepStrictEqual(T['p2|2026-10'], { mins: 7 * 60 + 30, vol: 75, daysRun: 3 });
  assert.deepStrictEqual(T['p2|2026-09'], { mins: 6 * 60 + 30, vol: 65, daysRun: 2 });
  assert.deepStrictEqual(T['p3|2026-10'], { mins: 10 * 60 + 30, vol: 210, daysRun: 2 });
});
t('utility volume sums every point of the scheme (whole m3)', () => {
  const s = load(), { rep } = reports(s), A = s.schemes.find(x => x.id === 'A'), B = s.schemes.find(x => x.id === 'B');
  assert.deepStrictEqual(rep.utilVolume(A, '2026-10'), { mins: 1170 + 450, vol: 270, auto: 1 });
  assert.deepStrictEqual(rep.utilVolume(B, '2026-10'), { mins: 630, vol: 210, auto: 0 });
  assert.deepStrictEqual(rep.utilVolume(B, '2026-11'), { mins: 0, vol: 0, auto: 0 });
});
t('totals().util covers every saved statement and matches utilVolume', () => {
  const s = load(), { rep } = reports(s), T = rep.totals().util;
  assert.deepStrictEqual(Object.keys(T).sort(), Object.keys(s.util).sort());
  assert.deepStrictEqual(T['A|2026-09'], rep.utilVolume(s.schemes.find(x => x.id === 'A'), '2026-09'));
});
t('monthData: statuses past, current and future month', () => {
  const s = load(), A = s.schemes.find(x => x.id === 'A'), B = s.schemes.find(x => x.id === 'B');
  let { rep } = reports(s);
  const past = rep.monthData(A, '2026-10'); assert.strictEqual(past.n, 31); assert.strictEqual(past.el, 31);
  assert.strictEqual(past.days[2].status, 'run');        // day 3: p2 ran
  assert.strictEqual(rep.monthData(B, '2026-10').days[2].status, 'empty'); // single point, no record, past
  assert.strictEqual(rep.monthData(A, '2027-01').el, 0); assert.ok(rep.monthData(A, '2027-01').days.every(d => d.status === 'future'));
  const cur = rep.monthData(B, '2026-12'); assert.strictEqual(cur.el, 8); assert.strictEqual(cur.days[7].status, 'empty'); assert.strictEqual(cur.days[8].status, 'future');
});
t('monthData: a day where every point is off or removed is "off"', () => {
  const s = { schemes: [{ id: 'S', cap: 10, points: [{ id: 'a' }, { id: 'b' }] }], data: { 'a|2026-10': { 1: { t: [['', ''], ['', ''], ['', '']], r: 'Repair', m: '' } }, 'b|2026-10': { 1: { t: [['', ''], ['', ''], ['', '']], r: '', m: '', x: true } } }, util: {} };
  const { rep } = reports(s); const D = rep.monthData(s.schemes[0], '2026-10');
  assert.strictEqual(D.days[0].status, 'off'); assert.strictEqual(D.days[1].status, 'empty');
});
t('monthData: runs list ignores unfinished or backwards intervals; auto days are counted', () => {
  const s = { schemes: [{ id: 'S', cap: 10, points: [{ id: 'a' }] }], data: { 'a|2026-10': { 1: { t: [['06:00', '08:00'], ['09:00', ''], ['10:00', '09:00']], r: '', m: '', a: true } } }, util: {} };
  const D = reports(s).rep.monthData(s.schemes[0], '2026-10'); assert.deepStrictEqual(D.days[0].runs, [[360, 480]]); assert.strictEqual(D.days[0].auto, 1);
});
const TPL = { crops: [{ id: '0', name: 'Wheat' }, { id: '1', name: 'Mustard' }], cats: [['gen', 'General'], ['sc', 'Scheduled Caste']] };
t('utilModel: typed volume overrides the computed one; empty month with no override is blank', () => {
  const s = load(), { rep } = reports(s), B = s.schemes.find(x => x.id === 'B'), org = { sub: 'S', div: 'D' };
  const rec = { date: '2026-11-02', pot: '60.456', prog: '55', volo: '5000', f: { 0: '6' }, r: {}, c: { gen: '4.4', sc: '' }, tpl: 'x' };
  const m = rep.utilModel({ scheme: B, month: '2026-10', rec, tpl: TPL, org });
  assert.strictEqual(m.vol, '5000'); assert.strictEqual(m.pot, '60.46'); assert.strictEqual(m.date, '02-11-2026'); assert.strictEqual(m.month, 'October 2026');
  assert.strictEqual(m.tf, '6'); assert.strictEqual(m.tr, ''); assert.strictEqual(m.ctot, '4'); assert.strictEqual(m.sub, 'S'); assert.strictEqual(m.uin, 'UIN-B-002');
  assert.strictEqual(rep.utilModel({ scheme: B, month: '2026-10', rec: { ...rec, volo: '' }, tpl: TPL, org }).vol, '210');
  assert.strictEqual(rep.utilModel({ scheme: B, month: '2026-11', rec: { ...rec, volo: '' }, tpl: TPL, org }).vol, '');
});
t('utilModel: crop and category totals', () => {
  const s = load(), { rep } = reports(s), A = s.schemes.find(x => x.id === 'A');
  const m = rep.utilModel({ scheme: A, month: '2026-09', rec: { date: '', pot: '', prog: '', volo: '', f: { 0: '10.5', 1: '4.25' }, r: { 0: '2' }, c: { gen: '10', sc: '3' }, tpl: 'x' }, tpl: TPL, org: { sub: '', div: '' } });
  assert.strictEqual(m.tf, '14.75'); assert.strictEqual(m.tr, '2'); assert.strictEqual(m.ctot, '13'); assert.deepStrictEqual(m.cat, [['General', '10'], ['Scheduled Caste', '3']]);
});
t('totals are identical after a save/load round trip (what a migration must preserve)', () => {
  const s = load(), a = reports(s).rep.totals(), b = reports(JSON.parse(JSON.stringify(s))).rep.totals();
  assert.deepStrictEqual(a, b);
});
t('totals notice a change: one edited time, one deleted month, one deleted statement', () => {
  const base = reports(load()).rep.totals();
  const e1 = load(); e1.data['p1|2026-10'][1].t[0][1] = '09:15'; assert.notDeepStrictEqual(reports(e1).rep.totals(), base);
  const e2 = load(); delete e2.data['p2|2026-09']; assert.notDeepStrictEqual(reports(e2).rep.totals(), base);
  const e3 = load(); delete e3.util['A|2026-09']; assert.notDeepStrictEqual(reports(e3).rep.totals(), base);
});
t('totals: a point-month whose point is no longer in any scheme has vol null, not a crash', () => {
  const s = load(); s.data['ghost|2026-10'] = { 1: { t: [['06:00', '07:00'], ['', ''], ['', '']], r: '', m: '' } };
  assert.deepStrictEqual(reports(s).rep.totals().dpo['ghost|2026-10'], { mins: 60, vol: null, daysRun: 1 });
});
t('the clock is injected: the same data gives a different "elapsed days" on another date', () => {
  const s = load(), B = s.schemes.find(x => x.id === 'B');
  assert.strictEqual(reports(s, new Date(2026, 9, 12)).rep.monthData(B, '2026-10').el, 12);
  assert.strictEqual(reports(s, new Date(2026, 11, 8)).rep.monthData(B, '2026-10').el, 31);
});
t('repo.dpo.entries / repo.util.entries list every record', () => {
  const s = load(), { repo } = reports(s); assert.strictEqual(repo.dpo.entries().length, Object.keys(s.data).length); assert.strictEqual(repo.util.entries().length, Object.keys(s.util).length);
});
console.log('\n' + passed + ' tests passed');
