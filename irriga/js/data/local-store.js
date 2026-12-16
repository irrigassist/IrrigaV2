/* Irriga.LocalStore - the only code that touches browser storage.
   Today: localStorage (JSON). Phase 4 replaces the internals with IndexedDB; callers stay the same. */
(function (g) {
  var I = g.Irriga = g.Irriga || {};
  I.LocalStore = {
    load: function (key) {
      try { return JSON.parse(g.localStorage.getItem(key)); } catch (e) { return null; }
    },
    save: function (key, state) {
      try { g.localStorage.setItem(key, JSON.stringify(state)); return true; } catch (e) { return false; }
    },
    remove: function (key) {
      try { g.localStorage.removeItem(key); } catch (e) {}
    },
    requestPersistence: function () {
      try { if (g.navigator.storage && g.navigator.storage.persist) g.navigator.storage.persist(); } catch (e) {}
    }
  };
})(window);
