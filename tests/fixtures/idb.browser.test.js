// Runs inside Chromium (driven by tests/idb_store_test.py): the real IndexedDB store and persistence on top of it.
(function () {
  var blank = function () { return { t: [['', ''], ['', ''], ['', '']], r: '', m: '' }; };
  var DEF = { STW: 15, MDTW: 22, DTW: 25, LIS: 30, Other: 20 };
  var n = 0;
  function db() { return 'irriga-test-' + (++n) + '-' + Math.random().toString(36).slice(2); }
  function eq(a, b, msg) { var x = Irriga.Persistence.canon(a), y = Irriga.Persistence.canon(b); if (x !== y) throw new Error(msg + '\n  got ' + x.slice(0, 200) + '\n  want ' + y.slice(0, 200)); }
  function ok(c, msg) { if (!c) throw new Error(msg); }
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function fixture() { return fetch('seed_state.json').then(function (r) { return r.json(); }).then(function (s) { Irriga.Migrations.normalizeSchemes(s, DEF); Irriga.Migrations.profileOrg(s, { sub: 'x', div: 'y' }); return s; }); }
  function persistence(S, store, extra) { var repo = Irriga.createRepo(function () { return S; }, { blankDay: blank }); return { repo: repo, p: Irriga.createPersistence(Object.assign({ getState: function () { return S; }, repo: repo, store: store }, extra || {})) }; }

  var tests = [];
  function t(name, fn) { tests.push([name, fn]); }

  t('write then readAll returns exactly what was written', function () {
    return Irriga.IdbStore.open(db()).then(function (s) {
      return s.write({ puts: [{ store: 'dpo', key: 'k1', value: { a: 1, b: [1, 2] } }, { store: 'meta', key: 'main', value: { v: 1 } }], deletes: [] })
        .then(function () { return s.readAll(); }).then(function (r) { eq(r.dpo, { k1: { a: 1, b: [1, 2] } }, 'dpo'); eq(r.meta, { main: { v: 1 } }, 'meta'); eq(r.schemes, {}, 'empty store'); });
    });
  });
  t('deletes remove records; putting the same key replaces it', function () {
    return Irriga.IdbStore.open(db()).then(function (s) {
      return s.write({ puts: [{ store: 'util', key: 'a', value: 1 }, { store: 'util', key: 'b', value: 2 }], deletes: [] })
        .then(function () { return s.write({ puts: [{ store: 'util', key: 'b', value: 3 }], deletes: [{ store: 'util', key: 'a' }] }); })
        .then(function () { return s.readAll(); }).then(function (r) { eq(r.util, { b: 3 }, 'util'); });
    });
  });
  t('a batch that fails halfway changes NOTHING (all-or-nothing)', function () {
    return Irriga.IdbStore.open(db()).then(function (s) {
      return s.write({ puts: [{ store: 'dpo', key: 'keep', value: 'old' }], deletes: [] }).then(function () {
        return s.write({ puts: [{ store: 'dpo', key: 'keep', value: 'NEW' }, { store: 'dpo', key: 'bad', value: function () {} }], deletes: [] }).then(function () { throw new Error('should have failed'); }, function () {});
      }).then(function () { return s.readAll(); }).then(function (r) { eq(r.dpo, { keep: 'old' }, 'database must be unchanged'); });
    });
  });
  t('writing to a store that does not exist fails and changes nothing', function () {
    return Irriga.IdbStore.open(db()).then(function (s) {
      return s.write({ puts: [{ store: 'nope', key: 'x', value: 1 }], deletes: [] }).then(function () { throw new Error('should have failed'); }, function () {})
        .then(function () { return s.readAll(); }).then(function (r) { eq(r.dpo, {}, 'dpo'); });
    });
  });
  t('data survives closing and reopening the database', function () {
    var name = db();
    return Irriga.IdbStore.open(name).then(function (s) { return s.write({ puts: [{ store: 'device', key: 'main', value: { profile: { name: 'x' } } }], deletes: [] }).then(function () { s.close(); }); })
      .then(function () { return Irriga.IdbStore.open(name); }).then(function (s) { return s.readAll(); }).then(function (r) { eq(r.device, { main: { profile: { name: 'x' } } }, 'device'); });
  });
  t('writing after the database is closed is rejected (not silently lost)', function () {
    return Irriga.IdbStore.open(db()).then(function (s) { s.close(); return s.write({ puts: [{ store: 'dpo', key: 'a', value: 1 }], deletes: [] }).then(function () { throw new Error('should have failed'); }, function () {}); });
  });
  t('persistence on IndexedDB: flush, verify, then rebuild after reopening equals the state', function () {
    var name = db(), S;
    return fixture().then(function (s) { S = s; return Irriga.IdbStore.open(name); }).then(function (store) {
      var x = persistence(S, store);
      return x.p.flush().then(function () { return x.p.verify(); }).then(function (v) { eq(v, 'ok', 'verify'); store.close(); return Irriga.IdbStore.open(name); })
        .then(function (s2) { return s2.readAll(); }).then(function (snap) { eq(Irriga.Persistence.rebuild(snap), S, 'rebuilt state'); });
    });
  });
  t('after reopening and priming, nothing is rewritten; one edit writes one record', function () {
    var name = db(), S;
    return fixture().then(function (s) { S = s; return Irriga.IdbStore.open(name); }).then(function (store) {
      return persistence(S, store).p.flush().then(function () { store.close(); return Irriga.IdbStore.open(name); });
    }).then(function (store) {
      return store.readAll().then(function (snap) {
        var S2 = Irriga.Persistence.rebuild(snap), x = persistence(S2, store); x.p.prime(snap);
        return x.p.flush().then(function (r) { eq([r.puts, r.deletes], [0, 0], 'no-op flush'); x.repo.dpo.ensureDay('p1', '2026-10', 9).m = 'edit'; return x.p.flush(); })
          .then(function (r) { eq(r.stores, ['dpo:p1|2026-10'], 'one record'); return x.p.verify(); }).then(function (v) { eq(v, 'ok', 'verify'); });
      });
    });
  });
  t('deleting records in the state deletes them from the database', function () {
    var S;
    return fixture().then(function (s) { S = s; return Irriga.IdbStore.open(db()); }).then(function (store) {
      var x = persistence(S, store);
      return x.p.flush().then(function () { x.repo.dpo.dropPoint('p2'); x.repo.schemes.remove('B'); return x.p.flush(); }).then(function (r) { ok(r.deletes >= 4, 'deleted ' + r.deletes); return store.readAll(); })
        .then(function (snap) { ok(!Object.keys(snap.dpo).some(function (k) { return k.indexOf('p2|') === 0; }), 'p2 months gone'); ok(!snap.schemes.B, 'scheme B gone'); return x.p.verify(); }).then(function (v) { eq(v, 'ok', 'verify'); });
    });
  });
  t('debounced saves on IndexedDB: five quick edits become one batch', function () {
    var S;
    return fixture().then(function (s) { S = s; return Irriga.IdbStore.open(db()); }).then(function (store) {
      var x = persistence(S, store, { delay: 10 });
      return x.p.flush().then(function () { var b = x.p.history().length; for (var i = 1; i <= 5; i++) { x.repo.dpo.ensureDay('p1', '2026-10', 10 + i).m = 'm' + i; x.p.schedule(); } return wait(150).then(function () { eq(x.p.history().length, b + 1, 'one extra batch'); return x.p.verify(); }); })
        .then(function (v) { eq(v, 'ok', 'verify'); });
    });
  });
  t('a write that fails on IndexedDB keeps the edit and succeeds on retry', function () {
    var S, calls = 0;
    return fixture().then(function (s) { S = s; return Irriga.IdbStore.open(db()); }).then(function (real) {
      var flaky = { write: function (b) { return (++calls === 2) ? Promise.reject(new Error('disk full')) : real.write(b); }, readAll: function () { return real.readAll(); } };
      var events = [], x = persistence(S, flaky, { delay: 5, retryMs: 20, onStatus: function (s) { events.push(s); } });
      return x.p.flush().then(function () { x.repo.dpo.ensureDay('p1', '2026-10', 9).m = 'keep'; x.p.schedule(0); return wait(200); })
        .then(function () { ok(events.indexOf('failed') >= 0, 'saw failed: ' + events); eq(events[events.length - 1], 'saved', 'ends saved'); return real.readAll(); })
        .then(function (snap) { eq(snap.dpo['p1|2026-10'].days[9].m, 'keep', 'edit reached the database'); });
    });
  });
  t('a realistic AEE-sized dataset (60 points x 12 months) writes and reads back in reasonable time', function () {
    var S = { schemes: [], data: {}, util: {}, org: { sub: 'a', div: 'b' } }, i, m, d;
    for (i = 0; i < 15; i++) { var pts = []; for (var j = 0; j < 4; j++) pts.push({ id: 'p' + (i * 4 + j), name: 'P', link: '', co: '' }); S.schemes.push({ id: 's' + i, name: 'S' + i, type: 'STW', cap: 15, power: 'electric', uin: 'U' + i, points: pts }); }
    for (i = 0; i < 60; i++) for (m = 1; m <= 12; m++) { var mo = {}; for (d = 1; d <= 28; d++) mo[d] = { t: [['06:00', '09:00'], ['', ''], ['', '']], r: '', m: '' }; S.data['p' + i + '|2026-' + (m < 10 ? '0' : '') + m] = mo; }
    var t0 = performance.now();
    return Irriga.IdbStore.open(db()).then(function (store) {
      var x = persistence(S, store);
      return x.p.flush().then(function (r) { var t1 = performance.now(); ok(r.puts >= 720, 'wrote ' + r.puts); return store.readAll().then(function (snap) { var t2 = performance.now(); eq(Object.keys(snap.dpo).length, 720, 'records'); window.__timing = { writeMs: Math.round(t1 - t0), readMs: Math.round(t2 - t1) }; ok(t2 - t0 < 8000, 'too slow: ' + (t2 - t0)); }); });
    });
  });

  function fakeDb(finish) {
    var tx = { objectStore: function () { return { put: function () {}, delete: function () {} }; } };
    return { transaction: function () { setTimeout(function () { finish(tx); }, 0); return tx; }, close: function () {} };
  }
  t('a transaction the browser aborts LATER (e.g. storage full) rejects the write', function () {
    var s = Irriga.IdbStore.wrap(fakeDb(function (tx) { tx.error = new Error('QuotaExceededError'); tx.onabort(); }));
    return s.write({ puts: [{ store: 'dpo', key: 'a', value: 1 }], deletes: [] }).then(function () { throw new Error('should have rejected'); }, function (e) { eq(e.message, 'QuotaExceededError', 'error passed on'); });
  });
  t('a transaction error reported later rejects the write', function () {
    var s = Irriga.IdbStore.wrap(fakeDb(function (tx) { tx.error = new Error('UnknownError'); tx.onerror(); }));
    return s.write({ puts: [{ store: 'dpo', key: 'a', value: 1 }], deletes: [] }).then(function () { throw new Error('should have rejected'); }, function (e) { eq(e.message, 'UnknownError', 'error passed on'); });
  });
  t('a transaction that completes resolves the write', function () {
    var s = Irriga.IdbStore.wrap(fakeDb(function (tx) { tx.oncomplete(); }));
    return s.write({ puts: [{ store: 'dpo', key: 'a', value: 1 }], deletes: [] });
  });

  window.runIdbTests = function () {
    var out = [], p = Promise.resolve();
    tests.forEach(function (tc) { p = p.then(function () { return tc[1](); }).then(function () { out.push([tc[0], 'ok']); }, function (e) { out.push([tc[0], 'FAIL: ' + e.message]); }); });
    return p.then(function () { return { results: out, timing: window.__timing || null }; });
  };
})();
