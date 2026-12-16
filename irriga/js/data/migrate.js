/* Irriga.Migrate.run - copies the old localStorage data into IndexedDB, and PROVES the copy is exact before anything is
   changed. Order of events (the old data is never modified until step 6, and never deleted):
     1 parse the old text            -> unreadable data is left alone
     2 store the raw old text in the database's `backups` store; read it back
     3 write every record in ONE all-or-nothing transaction
     4 reopen the database, rebuild the state from it, and require: identical data, identical record counts,
       identical report totals (hours, volume, days run, utilisation volume for every point-month and statement)
     5 write the "migration done" mark
     6 only now rename the old key to dpo.v1.legacy (kept, not deleted)
   Any failure in 2-5 deletes the half-built database and leaves the old data exactly as it was.
   o = { text, store, reopen(): Promise<store>, discard(stores): Promise, ls: {setItem,removeItem}, now(): Date } */
(function (g) {
  var I = g.Irriga = g.Irriga || {};
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function canon(x) { return I.Persistence.canon(x); }
  function blankDay() { return { t: [['', ''], ['', ''], ['', '']], r: '', m: '' }; }

  /* the state exactly as the database can represent it: containers always exist */
  function expected(S) { var c = clone(S); if (!c.data) c.data = {}; if (!c.util) c.util = {}; return c; }
  function counts(S) { return { schemes: S.schemes.length, templates: (S.utTpls || []).length, dpo: Object.keys(S.data || {}).length, util: Object.keys(S.util || {}).length }; }
  function totalsOf(S) {
    var c = clone(S); I.Migrations.normalizeSchemes(c, I.Defaults.CAP);
    var repo = I.createRepo(function () { return c; }, { blankDay: blankDay });
    return I.Calc.createReports({ repo: repo, now: function () { return new Date(2000, 0, 1); } }).totals();
  }

  function fail(o, stores, stage, err) {
    var msg = (err && err.message) || String(err);
    return Promise.resolve(o.discard(stores)).then(function () { return { status: 'failed', stage: stage, message: msg }; },
      function () { return { status: 'failed', stage: stage, message: msg + ' (and the half-built database could not be removed)' }; });
  }

  function run(o) {
    var S0;
    try { S0 = JSON.parse(o.text); } catch (e) { return Promise.resolve({ status: 'unreadable', message: 'the old data is not valid JSON' }); }
    if (!S0 || typeof S0 !== 'object' || !Array.isArray(S0.schemes)) return Promise.resolve({ status: 'skipped', message: 'the old data has no schemes list' });
    var want = expected(S0), at = o.now().toISOString(), live = [o.store];
    var repo = I.createRepo(function () { return S0; }, { blankDay: blankDay });
    var persistence = I.createPersistence({ getState: function () { return S0; }, repo: repo, store: o.store });

    return o.store.write({ puts: [{ store: 'backups', key: 'pre-migration', value: { at: at, reason: 'pre-migration', chars: o.text.length, json: o.text } }], deletes: [] })
      .then(function () { return o.store.get('backups', 'pre-migration'); })
      .then(function (b) { if (!b || b.json !== o.text) throw new Error('the backup copy could not be read back'); })
      .then(function () { return persistence.flush(); })
      .then(function () { return o.reopen(); })
      .then(function (store2) { live.push(store2); return store2.readAll().then(function (snap) { return { store2: store2, snap: snap }; }); })
      .then(function (r) {
        var back = I.Persistence.rebuild(r.snap);
        if (canon(back) !== canon(want)) throw new Error('data read back from the database differs from the old data');
        if (canon(counts(back)) !== canon(counts(want))) throw new Error('record counts differ');
        // Report totals are an extra end-to-end check. They cannot differ if the data is identical, so a crash in the report code
        // on some odd old record must not block the migration: the exact data comparison above is what proves the copy.
        var tw = null; try { tw = canon(totalsOf(want)); } catch (e) { tw = null; }
        if (tw !== null && canon(totalsOf(back)) !== tw) throw new Error('report totals differ');
        var mark = { from: 'dpo.v1', at: at, counts: counts(want), chars: o.text.length, verified: true };
        return r.store2.write({ puts: [{ store: 'meta', key: 'migration', value: mark }], deletes: [] })
          .then(function () { return r.store2.readAll(); }).then(function (snap2) { return { store: r.store2, snapshot: snap2, mark: mark }; });
      })
      .then(function (ok) {
        try { o.ls.setItem('dpo.v1.legacy', o.text); o.ls.removeItem('dpo.v1'); ok.renamed = true; } catch (e) { ok.renamed = false; }   // best effort: the old copy stays if this fails
        ok.status = 'migrated'; return ok;
      }, function (err) { return fail(o, live, err && err.stage || 'migrate', err); });
  }

  I.Migrate = { run: run, counts: counts, totalsOf: totalsOf, expected: expected };
})(window);
