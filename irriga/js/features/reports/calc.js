/* Irriga.Calc - the report arithmetic, with no screen, no storage and no globals.
   Everything a report needs comes in as arguments: a repository (to read records) and a clock.
   So the same numbers can be produced from the live app, from a test, or later from a migrated database. */
(function (g) {
  var I = g.Irriga = g.Irriga || {};
  var C = I.Calc = {};

  /* ---- pure helpers ---- */
  C.tm = function (s) { if (!s) return null; var p = s.split(':'); return +p[0] * 60 + +p[1]; };
  C.mins = function (a, b) { var x = C.tm(a), y = C.tm(b); return (x === null || y === null) ? 0 : Math.max(0, y - x); };
  C.dayMins = function (r) { return r ? r.t.reduce(function (s, p) { return s + C.mins(p[0], p[1]); }, 0) : 0; };
  /* water volume for a number of minutes at a capacity in m3/h, one decimal (DPO screens) */
  C.volume = function (minutes, cap) { return Math.round(minutes / 60 * cap * 10) / 10; };
  C.nv = function (v) { var x = parseFloat(v); return isNaN(x) ? null : x; };
  C.sumv = function (l) { var t = 0, any = false; l.forEach(function (v) { var x = C.nv(v); if (x !== null) { t += x; any = true; } }); return any ? Math.round(t * 100) / 100 : null; };
  C.fd = function (d) { return d ? d.split('-').reverse().join('-') : ''; };
  C.monthLabel = function (m) { var q = m.split('-'); return new Date(+q[0], +q[1] - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); };

  /* ---- calculations that read records ---- */
  C.createReports = function (deps) {
    var repo = deps.repo, clock = deps.now || function () { return new Date(); };

    /* one month of one scheme: per-day minutes for every point, run intervals, status of each day */
    function monthData(sc, month) {
      var pp = month.split('-'), Y = +pp[0], M = +pp[1], n = new Date(Y, M, 0).getDate(), now = clock(), cm = now.getFullYear() * 12 + now.getMonth(), mm = Y * 12 + M - 1, el = n, days = [], i;
      if (mm > cm) el = 0; else if (mm === cm) el = Math.min(n, now.getDate());
      for (i = 1; i <= n; i++) {
        var d = { d: i, mins: 0, per: {}, auto: 0, runs: [], status: 'empty' }, offAll = sc.points.length > 0;
        sc.points.forEach(function (pt) {
          var r = repo.dpo.getDay(pt.id, month, i), m = C.dayMins(r);
          d.per[pt.id] = m; d.mins += m;
          if (m) { if (r.a) d.auto++; r.t.forEach(function (q) { var a = C.tm(q[0]), b = C.tm(q[1]); if (a !== null && b !== null && b > a) d.runs.push([a, b]); }); }
          else if (!(r && (r.r || r.x))) offAll = false;
        });
        d.status = d.mins ? 'run' : (offAll ? 'off' : (i > el ? 'future' : 'empty'));
        days.push(d);
      }
      return { Y: Y, M: M, n: n, el: el, days: days };
    }

    /* scheme volume for the Utilisation statement: whole m3 */
    function utilVolume(sc, month) {
      var D = monthData(sc, month), m = 0, a = 0;
      D.days.forEach(function (d) { m += d.mins; a += d.auto; });
      return { mins: m, vol: Math.round(m / 60 * sc.cap), auto: a };
    }

    /* everything the Utilisation statement prints. o = { scheme, month, rec, tpl, org:{sub,div} } */
    function utilModel(o) {
      var sc = o.scheme, r = o.rec, t = o.tpl, V = utilVolume(sc, o.month), vo = C.nv(r.volo), vol = vo !== null ? vo : (V.mins ? V.vol : null);
      function a(v) { var x = C.nv(v); return x === null ? '' : String(Math.round(x * 100) / 100); }
      function ci(v) { var x = C.nv(v); return x === null ? '' : String(Math.round(x)); }
      var crops = t.crops.map(function (c) { return { n: c.name, f: a(r.f[c.id]), r: a(r.r[c.id]) }; });
      var tf = C.sumv(crops.map(function (c) { return c.f; })), tr = C.sumv(crops.map(function (c) { return c.r; }));
      var cat = t.cats.map(function (c) { return [c[1], ci(r.c[c[0]])]; }), ct = C.sumv(cat.map(function (c) { return c[1]; }));
      return { t: t, month: C.monthLabel(o.month), date: C.fd(r.date), name: sc.name, uin: sc.uin || '', sub: o.org.sub, div: o.org.div, pot: a(r.pot), prog: a(r.prog), vol: vol === null ? '' : String(Math.round(vol * 100) / 100), crops: crops, tf: tf === null ? '' : String(tf), tr: tr === null ? '' : String(tr), cat: cat, ctot: ct === null ? '' : String(Math.round(ct)) };
    }

    /* A fingerprint of every number the reports are built from, for any repository. Used to prove that a
       migration or sync changed nothing: compute it before and after and require equality.
       dpo["pointId|YYYY-MM"]  = { mins, vol (1 decimal, or null if the point has no scheme), daysRun }
       util["schemeId|YYYY-MM"] = { mins, vol (whole m3), auto } */
    function totals() {
      var out = { dpo: {}, util: {} }, cap = {}, byId = {};
      repo.schemes.all().forEach(function (sc) { byId[sc.id] = sc; sc.points.forEach(function (p) { cap[p.id] = sc.cap; }); });
      repo.dpo.entries().forEach(function (e) {
        var key = e[0], month = e[1], mins = 0, daysRun = 0, pid = key.split('|')[0];
        Object.keys(month).forEach(function (d) { var m = C.dayMins(month[d]); mins += m; if (m) daysRun++; });
        out.dpo[key] = { mins: mins, vol: cap[pid] === undefined ? null : C.volume(mins, cap[pid]), daysRun: daysRun };
      });
      repo.util.entries().forEach(function (e) {
        var parts = e[0].split('|'), sc = byId[parts[0]];
        out.util[e[0]] = sc ? utilVolume(sc, parts[1]) : null;
      });
      return out;
    }

    return { monthData: monthData, utilVolume: utilVolume, utilModel: utilModel, totals: totals };
  };
})(window);
