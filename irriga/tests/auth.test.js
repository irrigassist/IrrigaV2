// Sign-in service tests against the Firebase stand-in (no network). Run: node tests/auth.test.js
const assert = require('assert');
global.window = global;
require('../js/services/auth-service.js'); require('./fixtures/mock-firebase.js');
const CFG = { projectId: 'irriga-assist' }, SD = 'duliajan';
function reset(over) { Object.assign(window.__fb, { users: { 'aee@x.in': { uid: 'U-AEE', password: 'pw-aee' }, 'so@x.in': { uid: 'U-SO', password: 'pw-so' }, 'sa@x.in': { uid: 'U-SA', password: 'pw-sa' }, 'off@x.in': { uid: 'U-OFF', password: 'pw', disabled: true }, 'new@x.in': { uid: 'U-NEW', password: 'pw' } },
  staff: { ['subdivisions/' + SD + '/staff/U-AEE']: { name: 'A', role: 'AEE', active: true }, ['subdivisions/' + SD + '/staff/U-SO']: { name: 'S', role: 'SO', active: true }, ['subdivisions/' + SD + '/staff/U-SA']: { name: 'R', role: 'SA', active: true } },
  offline: false, rulesClosed: false, signedIn: null, log: [] }, over || {}); window.firebase.apps.length = 0; }
function svc(over) { return Irriga.createAuthService(Object.assign({ config: CFG, subdivisionId: SD, loadSdk: () => Promise.resolve() }, over || {})); }
let passed = 0; const tests = [];
function t(name, fn) { tests.push([name, fn]); }

t('each test role signs in and gets exactly the role in its staff record', async () => {
  for (const [e, pw, role] of [['aee@x.in', 'pw-aee', 'AEE'], ['so@x.in', 'pw-so', 'SO'], ['sa@x.in', 'pw-sa', 'SA']]) { reset(); const s = svc(), r = await s.signIn(e, pw); assert.strictEqual(r.status, 'signed-in'); assert.strictEqual(r.staff.state, 'ok'); assert.strictEqual(r.staff.role, role); assert.strictEqual(r.email, e); }
});
t('the staff record is read from subdivisions/duliajan/staff/<uid>, once, using the signed-in uid', async () => {
  reset(); await svc().signIn('so@x.in', 'pw-so'); assert.deepStrictEqual(__fb.log.filter((l) => l.startsWith('get:')), ['get:subdivisions/duliajan/staff/U-SO']);
});
t('wrong password and unknown email give the SAME message (no hint whether the account exists)', async () => {
  reset(); const a = await svc().signIn('aee@x.in', 'nope'), b = await svc().signIn('nobody@x.in', 'nope');
  assert.strictEqual(a.status, 'signed-out'); assert.strictEqual(a.message, 'Email or password is not correct.'); assert.strictEqual(b.message, a.message);
});
t('with Firebase\'s specific error codes (user-not-found / wrong-password) the message is still identical', async () => {
  reset({ specificErrors: true }); const a = await svc().signIn('aee@x.in', 'nope'), b = await svc().signIn('nobody@x.in', 'nope');
  assert.strictEqual(a.message, 'Email or password is not correct.'); assert.strictEqual(b.message, a.message);
});
t('a malformed email, a switched-off account, and no internet each get a plain message', async () => {
  reset(); assert.match((await svc().signIn('not-an-email', 'x')).message, /does not look like an email/);
  reset(); assert.match((await svc().signIn('off@x.in', 'pw')).message, /switched off/);
  reset({ offline: true }); assert.match((await svc().signIn('aee@x.in', 'pw-aee')).message, /No internet/);
});
t('a valid login WITHOUT a staff record has no role (authorisation comes only from the staff record)', async () => {
  reset(); const r = await svc().signIn('new@x.in', 'pw'); assert.strictEqual(r.status, 'signed-in'); assert.strictEqual(r.staff.state, 'no-record'); assert.strictEqual(r.staff.role, undefined);
});
t('an inactive staff record has no role', async () => {
  reset(); __fb.staff['subdivisions/duliajan/staff/U-SA'].active = false; assert.strictEqual((await svc().signIn('sa@x.in', 'pw-sa')).staff.state, 'inactive');
});
t('"active" must be the boolean true, not a string', async () => {
  reset(); __fb.staff['subdivisions/duliajan/staff/U-SA'].active = 'true'; assert.strictEqual((await svc().signIn('sa@x.in', 'pw-sa')).staff.state, 'inactive');
});
t('roles outside SA/SO/AEE are refused: JA, EE, wrong case, empty, missing', async () => {
  for (const role of ['JA', 'EE', 'aee', 'Aee', 'admin', '', undefined, null, 5]) { reset(); __fb.staff['subdivisions/duliajan/staff/U-SA'].role = role; const r = await svc().signIn('sa@x.in', 'pw-sa'); assert.strictEqual(r.staff.state, 'invalid-role', String(role)); assert.strictEqual(r.staff.role, undefined); }
});
t('rules blocking the staff read -> "unreadable" with no role; being offline -> "offline" with no role', async () => {
  reset({ rulesClosed: true }); let r = await svc().signIn('aee@x.in', 'pw-aee'); assert.strictEqual(r.staff.state, 'unreadable'); assert.strictEqual(r.staff.role, undefined);
  reset(); const s = svc(); await s.signIn('aee@x.in', 'pw-aee'); __fb.offline = false; reset({ offline: false }); __fb.signedIn = null;
  reset(); window.firebase.firestore = (function (orig) { return function () { return { doc: () => ({ get: () => Promise.reject(Object.assign(new Error('x'), { code: 'unavailable' })) }) }; }; })(window.firebase.firestore);
  r = await svc().signIn('aee@x.in', 'pw-aee'); assert.strictEqual(r.staff.state, 'offline'); assert.strictEqual(r.staff.role, undefined);
  delete require.cache[require.resolve('./fixtures/mock-firebase.js')]; require('./fixtures/mock-firebase.js');
});
t('sign out clears everything', async () => {
  reset(); const s = svc(); await s.signIn('aee@x.in', 'pw-aee'); const r = await s.signOut(); assert.deepStrictEqual([r.status, r.email, r.uid, r.staff], ['signed-out', null, null, null]); assert.strictEqual(__fb.signedIn, null);
});
t('the password is never kept in the state, and the email is trimmed', async () => {
  reset(); const s = svc(); await s.signIn('  aee@x.in  ', 'pw-aee'); assert.ok(!JSON.stringify(s.state()).includes('pw-aee')); assert.strictEqual(s.state().email, 'aee@x.in');
});
t('listeners see signing-in then signed-in, in order', async () => {
  reset(); const s = svc(), seen = []; s.onChange((x) => seen.push(x.status)); await s.signIn('aee@x.in', 'pw-aee'); assert.deepStrictEqual(seen, ['signing-in', 'signed-in']);
});
t('the SDK is initialised once however many times people sign in or out', async () => {
  reset(); const s = svc(); await s.signIn('aee@x.in', 'pw-aee'); await s.signOut(); await s.signIn('so@x.in', 'pw-so'); assert.strictEqual(__fb.log.filter((l) => l.startsWith('init:')).length, 1);
});
t('the SDK failing to load gives a plain message and does not throw (the rest of the app is unaffected)', async () => {
  reset(); const r = await svc({ loadSdk: () => Promise.reject(new Error('Could not load https://x')) }).signIn('aee@x.in', 'pw-aee'); assert.strictEqual(r.status, 'signed-out'); assert.match(r.message, /Could not load the sign-in service/);
});
t('resume: an existing session is picked up with its role; no session or no SDK stays quietly signed out', async () => {
  reset(); __fb.signedIn = { uid: 'U-SO', email: 'so@x.in' }; let r = await svc().resume(); assert.strictEqual(r.status, 'signed-in'); assert.strictEqual(r.staff.role, 'SO');
  reset(); r = await svc().resume(); assert.strictEqual(r.status, 'signed-out');
  reset(); r = await svc({ loadSdk: () => Promise.reject(new Error('offline')) }).resume(); assert.strictEqual(r.status, 'signed-out'); assert.strictEqual(r.message, '');
});
t('a second sign-in replaces the first: no role leaks from the previous person', async () => {
  reset(); const s = svc(); await s.signIn('aee@x.in', 'pw-aee'); const r = await s.signIn('sa@x.in', 'pw-sa'); assert.strictEqual(r.staff.role, 'SA'); assert.strictEqual(r.email, 'sa@x.in');
  const bad = await s.signIn('sa@x.in', 'wrong'); assert.strictEqual(bad.staff, null); assert.strictEqual(bad.status, 'signed-out');
});
(async () => { for (const [name, fn] of tests) { try { await fn(); passed++; console.log('  ok  ' + name); } catch (e) { console.log('  FAIL ' + name + '\n       ' + (e && e.message)); process.exitCode = 1; } } console.log('\n' + passed + ' tests passed'); process.exit(process.exitCode || 0); })();
