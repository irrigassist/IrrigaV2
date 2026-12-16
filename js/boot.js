/* Startup gate. Chooses where the data lives, loads it (asynchronously for IndexedDB), then starts the app.

   Backend: "idb" (IndexedDB, the default) or "local" (localStorage). Override with ?store=local / ?store=idb in the address,
   or localStorage key irriga.store.

   First start on IndexedDB:
     - old localStorage data exists  -> verified migration (js/data/migrate.js); the old key is renamed, never deleted
     - nothing exists                -> fresh database
   One window at a time: Irriga takes a lock (Web Locks API, name "irriga-main") for as long as it is open. A second window or
   tab (or the installed app next to a browser tab) is not started; it shows a message instead, so two windows can never
   overwrite each other's saves. If the browser has no Web Locks, or the lock API itself fails, the app starts normally.

   If the database cannot be opened:
     - this device never used it     -> start on localStorage exactly as before (the old data is still there)
     - this device already moved over -> do NOT start: the old key was renamed, so starting on localStorage would show
                                         an empty app and invite new data that could be lost. Show a clear message instead. */
(function (g) {
  var I = g.Irriga = g.Irriga || {}, started = false, DB = 'irriga';
  I.boot = { backend: 'local', state: null, store: null, snapshot: null, note: '', migration: null, upgradeError: null };

  function get(k) { try { return g.localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { g.localStorage.setItem(k, v); } catch (e) {} }
  function wanted() {
    var m = /[?&]store=(idb|local)\b/.exec(g.location.search);
    if (m) return m[1];
    var v = get('irriga.store'); return (v === 'idb' || v === 'local') ? v : 'idb';
  }
  function start() { started = true; I.startApp(); }
  function startLocal(note) { I.boot.backend = 'local'; I.boot.note = note || ''; I.boot.state = I.LocalStore.load('dpo.v1'); start(); }
  function use(store, snap, state, migration) {
    I.boot.backend = 'idb'; I.boot.store = store; I.boot.snapshot = snap; I.boot.state = state; I.boot.migration = migration;
    set('irriga.idbReady', '1'); start();
  }
  function discard(stores) { stores.forEach(function (s) { try { s.close(); } catch (e) {} }); return I.IdbStore.remove(DB); }
  function mark(store, kind) { return store.write({ puts: [{ store: 'meta', key: 'migration', value: { kind: kind, at: new Date().toISOString() } }], deletes: [] }); }

  function screen(title, text, details) {
    var d = g.document.createElement('div'), p = g.document.createElement('div');
    d.setAttribute('role', 'alert'); d.style.cssText = 'position:fixed;inset:0;z-index:100;padding:20px;overflow:auto;background:var(--bg,#eaf2f1)';
    p.className = 'panel'; p.innerHTML = '<b class="ct"></b><p class="note"></p>';
    p.firstChild.textContent = title; p.lastChild.textContent = text;
    if (details) { var t = g.document.createElement('p'); t.className = 'note'; t.textContent = 'Details: ' + details; p.appendChild(t); }
    var b = g.document.createElement('button'); b.type = 'button'; b.className = 'pri'; b.textContent = 'Try again'; b.addEventListener('click', function () { g.location.reload(); });
    p.appendChild(b); d.appendChild(p); g.document.body.appendChild(d);
  }
  function fatal(err) {
    screen('Cannot open your saved data', 'Your data has not been lost. It is saved on this phone, but the browser would not open it just now. Close other Irriga windows and try again. If it keeps happening, do not erase the app data; contact support.', (err && err.message) || String(err));
  }
  function alreadyOpen() {
    screen('Irriga is already open', 'Irriga is open in another window or tab on this phone. Close that one, then tap Try again. (Two windows at once could overwrite each other\'s saved work.)');
  }

  /* hold the lock for as long as this page lives; cb(true) = go ahead, cb(false) = another window has it.
     A few quick retries cover a reload, where the old page releases the lock a moment after the new one asks. */
  function takeLock(cb) {
    var L = g.navigator && g.navigator.locks;
    if (!L || !L.request) { cb(true); return; }
    var tries = 0;
    (function attempt() {
      var got = false;
      var p;
      try {
        p = L.request('irriga-main', { ifAvailable: true }, function (lock) {
          if (!lock) return;
          got = true; cb(true); return new Promise(function () {});       // never settles: held until the page goes away
        });
      } catch (e) { cb(true); return; }
      p.then(function () { if (!got) { if (++tries < 20) setTimeout(attempt, 100); else cb(false); } }, function () { if (!got) cb(true); });
    })();
  }

  /* "Not saved" banner (element #saveFail in index.html) driven by the persistence status */
  I.boot.onStatus = function (status) {
    var b = g.document.getElementById('saveFail'); if (!b) return;
    if (status === 'failed') b.classList.add('on'); else if (status === 'saved') b.classList.remove('on');
  };

  function boot() {
    takeLock(function (ok) { if (ok) proceed(); else alreadyOpen(); });
  }

  function proceed() {
    var retry = g.document.getElementById('saveRetry');
    if (retry) retry.addEventListener('click', function () { if (I.persist) I.persist.retry(); });
    // write straight away when the page is hidden or closed: Android can kill a background tab without warning
    g.document.addEventListener('visibilitychange', function () { if (g.document.hidden && I.persist) I.persist.flushNow(); });
    g.addEventListener('pagehide', function () { if (I.persist) I.persist.flushNow(); });

    if (wanted() !== 'idb' || !I.IdbStore) { startLocal(); return; }
    I.IdbStore.open(DB).then(function (store) {
      return store.readAll().then(function (snap) {
        var marked = !!snap.meta.migration, hasData = !!(snap.meta.main || snap.device.main), text = get('dpo.v1');
        if (marked || (hasData && text === null)) {                         // the database is the truth
          var pr = marked ? Promise.resolve() : mark(store, 'existing');
          return pr.then(function () { use(store, snap, hasData ? I.Persistence.rebuild(snap) : null, snap.meta.migration || { kind: 'existing' }); });
        }
        if (text === null) return mark(store, 'fresh').then(function () { use(store, snap, null, { kind: 'fresh' }); });
        // old data present and the database not marked as complete: (re)do the verified migration. An unmarked database
        // can only be a half-finished earlier attempt, because the app never starts on an unmarked database.
        var clean = hasData ? discard([store]).then(function () { return I.IdbStore.open(DB); }) : Promise.resolve(store);
        return clean.then(function (s1) {
          return I.Migrate.run({ text: text, store: s1, reopen: function () { return I.IdbStore.open(DB); }, discard: discard, ls: g.localStorage, now: function () { return new Date(); } }).then(function (res) {
            if (res.status === 'migrated') { try { s1.close(); } catch (e) {} return use(res.store, res.snapshot, I.Persistence.rebuild(res.snapshot), res.mark); }
            if (res.status === 'failed') {
              I.boot.upgradeError = res;
              return startLocal('The upgrade to the new storage failed (' + res.stage + ': ' + res.message + '). Using the old storage; your data is unchanged. It will try again next time.');
            }
            I.boot.note = 'Old data was left untouched (' + res.message + ').';          // unreadable / no schemes
            return mark(s1, 'fresh').then(function () { use(s1, null, null, { kind: 'fresh' }); });
          });
        });
      });
    }).catch(function (err) {
      if (started) throw err;           // a failure inside the running app is not a storage problem
      if (g.console) g.console.warn('IndexedDB problem:', err);
      if (get('irriga.idbReady') === '1') fatal(err);
      else startLocal('IndexedDB unavailable, using localStorage');
    });
  }
  if (g.document.readyState === 'loading') g.document.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
