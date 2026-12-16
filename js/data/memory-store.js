/* Irriga.MemoryStore - an in-memory database with the same contract the IndexedDB store will have.
   Used by tests and by "shadow mode". failNext(n) makes the next n writes fail, to test error handling.
   Contract: write({puts:[{store,key,value}], deletes:[{store,key}]}) -> Promise (all-or-nothing)
             readAll() -> Promise of { schemes, dpo, util, templates, device, meta }, each a {key: value} map */
(function (g) {
  var I = g.Irriga = g.Irriga || {};
  I.MemoryStore = function () {
    var db = { schemes: {}, dpo: {}, util: {}, templates: {}, device: {}, meta: {}, backups: {} }, failures = 0, log = [];
    function clone(v) { return JSON.parse(JSON.stringify(v)); }
    return {
      write: function (batch) {
        return new Promise(function (resolve, reject) {
          if (failures > 0) { failures--; reject(new Error('injected write failure')); return; }
          batch.puts.forEach(function (p) { db[p.store][p.key] = clone(p.value); });
          batch.deletes.forEach(function (d) { delete db[d.store][d.key]; });
          log.push({ puts: batch.puts.length, deletes: batch.deletes.length, stores: batch.puts.map(function (p) { return p.store + ':' + p.key; }) });
          resolve();
        });
      },
      readAll: function () { var c = clone(db); delete c.backups; return Promise.resolve(c); },
      get: function (store, key) { return Promise.resolve(db[store][key] === undefined ? undefined : clone(db[store][key])); },
      close: function () {},
      clear: function () { Object.keys(db).forEach(function (k) { db[k] = {}; }); },   // tests: stands in for deleting the database
      failNext: function (n) { failures = n; },
      writes: function () { return log; }
    };
  };
})(window);
