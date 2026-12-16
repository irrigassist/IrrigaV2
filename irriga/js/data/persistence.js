/* Irriga.createPersistence - saves the app state as separate records and writes only what changed.
   The app keeps working on one in-memory state object. flush() looks at the records the repository handed out since
   the last flush (plus any it finds missing or extra), compares each with the text last stored, and writes just the
   differences to the store in one all-or-nothing batch. verify() rebuilds the whole state from the store and compares
   it with the live state: it catches any edit that bypassed the repository.

   Stored records (values keep today's shapes; wrappers only add keys):
     schemes   id   -> { id, pos, value: scheme }              pos keeps the list order
     templates id   -> { id, pos, value: form }
     dpo       key  -> { key, pointId, month, days: dayMap }
     util      key  -> { key, schemeId, month, rec: statement }
     device    main -> every other top-level key of the state (profile, prefs, notes, tasks, selection ...)
     meta      main -> { version, org, hasOrg, hasUtTpls } */
(function (g) {
  var I = g.Irriga = g.Irriga || {};
  var SHARED = { schemes: 1, data: 1, util: 1, utTpls: 1, org: 1 };

  function canon(v) {   // JSON text with object keys sorted, so key order never matters
    return JSON.stringify(v, function (k, x) {
      if (x && typeof x === 'object' && !Array.isArray(x)) { var o = {}; Object.keys(x).sort().forEach(function (n) { o[n] = x[n]; }); return o; }
      return x;
    });
  }

  /* Rebuild a state object from the stored records (the inverse of flush). */
  function rebuild(snap) {
    var S = {}, dev = snap.device.main || {}, meta = snap.meta.main || {};
    Object.keys(dev).forEach(function (k) { S[k] = dev[k]; });
    function ordered(map) { return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return a.pos - b.pos; }).map(function (w) { return w.value; }); }
    S.schemes = ordered(snap.schemes);
    if (meta.hasUtTpls) S.utTpls = ordered(snap.templates);
    S.data = {}; Object.keys(snap.dpo).forEach(function (k) { S.data[k] = snap.dpo[k].days; });
    S.util = {}; Object.keys(snap.util).forEach(function (k) { S.util[k] = snap.util[k].rec; });
    if (meta.hasOrg) S.org = meta.org;
    return S;
  }

  I.createPersistence = function (o) {
    var getState = o.getState, repo = o.repo, store = o.store;
    var cache = { dpo: {}, util: {}, schemes: {}, templates: {}, device: null, meta: null };
    var chain = Promise.resolve(), lastBatch = { puts: 0, deletes: 0 };
    var history = [];   // every non-empty batch written, for tests and diagnostics

    function doFlush() {
      var t = repo.takeTouched();
      try { return build(t); } catch (e) { repo.retouch(t); throw e; }   // nothing was written: remember what was pending
    }

    function build(t) {
      var S = getState(), puts = [], dels = [], upd = { dpo: {}, util: {}, schemes: {}, templates: {}, device: null, meta: null };
      function put(storeName, key, value, text, bucket) { puts.push({ store: storeName, key: key, value: value }); bucket[key] = text; }

      // DPO months and utilisation statements: the touched ones, plus any key the cache has not seen
      [['dpo', 'data', t.dpo, function (key, cur) { var p = key.split('|'); return { key: key, pointId: p[0], month: p[1], days: cur }; }],
       ['util', 'util', t.util, function (key, cur) { var p = key.split('|'); return { key: key, schemeId: p[0], month: p[1], rec: cur }; }]
      ].forEach(function (c) {
        var name = c[0], map = S[c[1]] || {}, cand = {};
        Object.keys(c[2]).forEach(function (k) { cand[k] = 1; });
        Object.keys(map).forEach(function (k) { if (!(k in cache[name])) cand[k] = 1; });
        Object.keys(cand).forEach(function (key) {
          if (map[key] === undefined) return;
          var w = c[3](key, map[key]), s = JSON.stringify(w);
          if (s !== cache[name][key]) put(name, key, w, s, upd[name]);
        });
        Object.keys(cache[name]).forEach(function (key) { if (map[key] === undefined) dels.push({ store: name, key: key }); });
      });

      // schemes and forms are small lists: compare all of them every time
      var dup = {};
      [['schemes', S.schemes || []], ['templates', S.utTpls || []]].forEach(function (c) {
        var name = c[0], seen = {};
        c[1].forEach(function (item, pos) {
          if (seen[item.id]) throw new Error('duplicate ' + name + ' id: ' + item.id);
          seen[item.id] = 1;
          var w = { id: item.id, pos: pos, value: item }, s = JSON.stringify(w);
          if (s !== cache[name][item.id]) put(name, item.id, w, s, upd[name]);
        });
        Object.keys(cache[name]).forEach(function (id) { if (!seen[id]) dels.push({ store: name, key: id }); });
      });

      var dev = {}; Object.keys(S).forEach(function (k) { if (!SHARED[k]) dev[k] = S[k]; });
      var ds = JSON.stringify(dev); if (ds !== cache.device) { puts.push({ store: 'device', key: 'main', value: dev }); upd.device = ds; }
      var meta = { version: 1, org: S.org, hasOrg: S.org !== undefined, hasUtTpls: S.utTpls !== undefined }, ms = JSON.stringify(meta);
      if (ms !== cache.meta) { puts.push({ store: 'meta', key: 'main', value: meta }); upd.meta = ms; }

      if (!puts.length && !dels.length) { lastBatch = { puts: 0, deletes: 0 }; return Promise.resolve(lastBatch); }
      return store.write({ puts: puts, deletes: dels }).then(function () {
        ['dpo', 'util', 'schemes', 'templates'].forEach(function (n) {
          Object.keys(upd[n]).forEach(function (k) { cache[n][k] = upd[n][k]; });
        });
        dels.forEach(function (d) { if (cache[d.store]) delete cache[d.store][d.key]; });
        if (upd.device !== null) cache.device = upd.device;
        if (upd.meta !== null) cache.meta = upd.meta;
        lastBatch = { puts: puts.length, deletes: dels.length, stores: puts.map(function (p) { return p.store + ':' + p.key; }) };
        history.push(lastBatch);
        return lastBatch;
      }, function (err) { repo.retouch(t); throw err; });
    }

    /* Tell the persistence what the database already contains (the result of store.readAll()), so records that have not
       changed are not rewritten on the first flush after startup. */
    function prime(snap) {
      ['dpo', 'util', 'schemes', 'templates'].forEach(function (n) {
        Object.keys(snap[n] || {}).forEach(function (k) { cache[n][k] = JSON.stringify(snap[n][k]); });
      });
      if (snap.device && snap.device.main !== undefined) cache.device = JSON.stringify(snap.device.main);
      if (snap.meta && snap.meta.main !== undefined) cache.meta = JSON.stringify(snap.meta.main);
    }

    // flushes never overlap; a failed flush rejects its own promise but does not block later ones
    function flush() {
      var run = chain.then(doFlush, doFlush);
      chain = run.then(function () {}, function () {});
      return run;
    }

    function verify() {
      return flush().then(function () { return store.readAll(); }).then(function (snap) {
        var a = rebuild(snap), b = getState(), keys = {};
        Object.keys(a).concat(Object.keys(b)).forEach(function (k) { keys[k] = 1; });
        var bad = Object.keys(keys).filter(function (k) { return canon(a[k]) !== canon(b[k]); });
        return bad.length ? 'MISMATCH in: ' + bad.join(', ') : 'ok';
      });
    }

    /* Debounced saving for the live app. Status goes to o.onStatus(status, error): 'pending' | 'saved' | 'failed'.
       A failed save keeps the edits in memory, retries after 1 s, 2 s, 4 s ... up to 30 s, and can be retried by hand. */
    var retryStart = o.retryMs || 1000, timer = null, retryMs = retryStart, onStatus = o.onStatus || function () {}, delayDefault = o.delay === undefined ? 100 : o.delay;
    function attempt() {
      timer = null;
      return flush().then(function () { retryMs = retryStart; if (!timer) onStatus('saved'); },
        function (err) { onStatus('failed', err); if (!timer) { timer = setTimeout(attempt, retryMs); retryMs = Math.min(retryMs * 2, 30000); } });
    }
    function schedule(delay) { onStatus('pending'); if (timer) clearTimeout(timer); timer = setTimeout(attempt, delay === undefined ? delayDefault : delay); }
    function flushNow() { if (timer) clearTimeout(timer); return attempt(); }
    function retry() { retryMs = retryStart; return flushNow(); }

    return { flush: flush, prime: prime, schedule: schedule, flushNow: flushNow, retry: retry, verify: verify, last: function () { return lastBatch; }, history: function () { return history; }, nextRetryMs: function () { return retryMs; } };
  };
  I.Persistence = { rebuild: rebuild, canon: canon };
})(window);
