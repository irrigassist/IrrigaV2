/* Irriga.IdbStore - the IndexedDB database, with the same contract as Irriga.MemoryStore:
     write({puts:[{store,key,value}], deletes:[{store,key}]}) -> Promise   one transaction, all-or-nothing
     readAll() -> Promise of { schemes, dpo, util, templates, device, meta }, each a {key: value} map
   Database "irriga", version 1. Values are the wrapper records built by Irriga.createPersistence; keys are passed
   separately (out-of-line keys). The `backups` store is created now for the migration step and holds raw old text. */
(function (g) {
  var I = g.Irriga = g.Irriga || {};
  var DATA = ['schemes', 'templates', 'dpo', 'util', 'device', 'meta'], ALL = DATA.concat(['backups']);

  function wrap(db) {
    return {
      write: function (batch) {
        return new Promise(function (resolve, reject) {
          var names = {};
          batch.puts.forEach(function (p) { names[p.store] = 1; });
          batch.deletes.forEach(function (d) { names[d.store] = 1; });
          var list = Object.keys(names);
          if (!list.length) { resolve(); return; }
          var tx;
          try { tx = db.transaction(list, 'readwrite', { durability: 'strict' }); }
          catch (e) { try { tx = db.transaction(list, 'readwrite'); } catch (e2) { reject(e2); return; } }
          tx.oncomplete = function () { resolve(); };
          tx.onerror = function () { reject(tx.error || new Error('IndexedDB write failed')); };
          tx.onabort = function () { reject(tx.error || new Error('IndexedDB write aborted')); };
          try {
            batch.puts.forEach(function (p) { tx.objectStore(p.store).put(p.value, p.key); });
            batch.deletes.forEach(function (d) { tx.objectStore(d.store).delete(d.key); });
          } catch (e) { try { tx.abort(); } catch (e3) {} reject(e); }
        });
      },
      readAll: function () {
        return new Promise(function (resolve, reject) {
          var out = {}, tx;
          try { tx = db.transaction(DATA, 'readonly'); } catch (e) { reject(e); return; }
          DATA.forEach(function (name) {
            var os = tx.objectStore(name), keys, vals;
            os.getAllKeys().onsuccess = function (ev) { keys = ev.target.result; fill(); };
            os.getAll().onsuccess = function (ev) { vals = ev.target.result; fill(); };
            function fill() {
              if (!keys || !vals) return;
              var m = {}; keys.forEach(function (k, i) { m[k] = vals[i]; }); out[name] = m;
            }
          });
          tx.oncomplete = function () { resolve(out); };
          tx.onerror = tx.onabort = function () { reject(tx.error || new Error('IndexedDB read failed')); };
        });
      },
      get: function (store, key) {
        return new Promise(function (resolve, reject) {
          var rq; try { rq = db.transaction([store], 'readonly').objectStore(store).get(key); } catch (e) { reject(e); return; }
          rq.onsuccess = function () { resolve(rq.result); }; rq.onerror = function () { reject(rq.error); };
        });
      },
      close: function () { db.close(); }
    };
  }

  I.IdbStore = {
    wrap: wrap,   // exposed so tests can drive the store with a fake database
    open: function (name) {
      return new Promise(function (resolve, reject) {
        if (!g.indexedDB) { reject(new Error('IndexedDB is not available')); return; }
        var rq;
        try { rq = g.indexedDB.open(name || 'irriga', 1); } catch (e) { reject(e); return; }
        rq.onupgradeneeded = function () {
          var db = rq.result;
          ALL.forEach(function (n) { if (!db.objectStoreNames.contains(n)) db.createObjectStore(n); });
        };
        rq.onerror = function () { reject(rq.error || new Error('IndexedDB open failed')); };
        rq.onblocked = function () { reject(new Error('IndexedDB open blocked by another window')); };
        rq.onsuccess = function () {
          var db = rq.result;
          db.onversionchange = function () { db.close(); };   // let a newer version of the app upgrade the database
          resolve(wrap(db));
        };
      });
    },
    remove: function (name) {
      return new Promise(function (resolve, reject) {
        var rq = g.indexedDB.deleteDatabase(name || 'irriga');
        rq.onsuccess = function () { resolve(); }; rq.onerror = function () { reject(rq.error); }; rq.onblocked = function () { resolve(); };
      });
    }
  };
})(window);
