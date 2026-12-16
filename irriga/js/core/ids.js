/* Irriga.newId(prefix) - unguessable, collision-safe ids for records that will be shared between devices.
   Format: <prefix>_<20 hex chars>, e.g. s_3f9a1c07be52d4e86a10. Never contains "|" (used in record keys).
   Ids made by older versions (s1700000000000, p1700000000000_0) stay valid; nothing parses an id. */
(function (g) {
  var I = g.Irriga = g.Irriga || {};
  I.newId = function (prefix) {
    var hex = '', i, n, c = g.crypto;
    if (c && c.getRandomValues) {
      var b = new Uint8Array(10); c.getRandomValues(b);
      for (i = 0; i < b.length; i++) hex += (b[i] < 16 ? '0' : '') + b[i].toString(16);
    } else {   // very old browsers: weaker, but still mixes time and several random draws
      hex = Date.now().toString(16);
      while (hex.length < 20) { n = Math.floor(Math.random() * 65536).toString(16); hex += ('0000' + n).slice(-4); }
      hex = hex.slice(-20);
    }
    return prefix + '_' + hex;
  };
})(window);
