/* Irriga.Migrations - upgrades older saved data shapes in place at startup.
   Pure functions on a plain state object, independent of where the state is stored. */
(function (g) {
  var I = g.Irriga = g.Irriga || {};
  /* Defaults shared by the app and the migration (one pump capacity per type, m3/h) */
  I.Defaults = { CAP: { STW: 10, MDTW: 16, DTW: 25, LIS: 30, Other: 15 } };
  I.Migrations = {
    /* Bring schemes saved by older versions up to the current shape:
       { id, name, type, cap, power, uin, points:[{id,name,link,co}] } */
    /* Division and sub-division names live in state.org (the Sub-Division's record). Older profiles also kept
       their own copy; if org was never saved, adopt the profile's values, then drop the copy. */
    profileOrg: function (state, defaults) {
      var p = state.profile;
      if (!p) return;
      if (!state.org && (p.division || p.sub)) state.org = { sub: p.sub || defaults.sub, div: p.division || defaults.div };
      delete p.division; delete p.sub;
    },
    normalizeSchemes: function (state, DEF) {
      state.schemes.forEach(function (s) {
        if (!s.points) {
          s.points = [{ id: s.id, name: 'Point 1', type: s.type || 'STW', cap: s.cap || DEF[s.type] || 15, power: s.solar ? 'solar' : 'electric' }];
          delete s.type; delete s.cap; delete s.solar;
        }
        if (s.type === undefined) {
          var f = s.points[0] || {};
          s.type = f.type || 'STW'; s.cap = f.cap || DEF[s.type] || 15; s.power = f.power || (f.solar ? 'solar' : 'electric'); s.uin = f.uin || '';
        }
        s.points = s.points.map(function (p) { return { id: p.id, name: p.name, link: p.link || '', co: p.co || '' }; });
      });
    }
  };
})(window);
