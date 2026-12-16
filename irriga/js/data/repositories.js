/* Irriga.createRepo - data-access layer. Report and UI code ask for records here and never
   index the state object directly. getState is a function because the whole state object can be
   replaced (backup restore, erase), so the repo must never keep its own reference.
   Records are returned by reference and edited in place by the caller, then persisted with the
   app's save(). Phase 4/6 will replace that with explicit put() calls and change tracking. */
(function (g) {
  var I = g.Irriga = g.Irriga || {};

  function k(a, b) { return a + '|' + b; }

  I.createRepo = function (getState, opts) {
    var blankDay = opts.blankDay;
    function st() { return getState(); }

    /* Which DPO months / statements has the app been handed (and so might have edited) since the last flush?
       Persistence re-saves only these, plus anything it finds missing or extra by comparing key lists. */
    var touched = { dpo: {}, util: {} };
    function td(key) { touched.dpo[key] = 1; }
    function tu(key) { touched.util[key] = 1; }

    /* Daily Pump Operation records: one object per point per month, keyed by day number */
    var dpo = {
      ensureStore: function () { var s = st(); if (!s.data) s.data = {}; },
      getMonth: function (pointId, month) { td(k(pointId, month)); return st().data[k(pointId, month)]; },
      getDay: function (pointId, month, day) {
        td(k(pointId, month));
        var m = st().data[k(pointId, month)];
        return m && m[day] ? m[day] : null;
      },
      ensureDay: function (pointId, month, day) {
        var d = st().data, key = k(pointId, month);
        td(key);
        if (!d[key]) d[key] = {};
        if (!d[key][day]) d[key][day] = blankDay();
        return d[key][day];
      },
      setMonth: function (pointId, month, obj) { td(k(pointId, month)); st().data[k(pointId, month)] = obj; },
      snapshotMonth: function (pointId, month) {
        return JSON.parse(JSON.stringify(st().data[k(pointId, month)] || {}));
      },
      dropPoint: function (pointId) {
        var d = st().data;
        Object.keys(d).forEach(function (key) { if (key.indexOf(pointId + '|') === 0) delete d[key]; });
      },
      /* every stored point-month as [key, dayMap] */
      entries: function () { var d = st().data; return Object.keys(d).map(function (key) { return [key, d[key]]; }); },
      countMonths: function () { return Object.keys(st().data).length; }
    };

    /* Utilisation statements: one per scheme per month */
    var util = {
      ensureStore: function () { var s = st(); if (!s.util) s.util = {}; },
      get: function (schemeId, month) { tu(k(schemeId, month)); return st().util[k(schemeId, month)]; },
      has: function (schemeId, month) { return !!st().util[k(schemeId, month)]; },
      /* most recent saved statement for the scheme strictly before month, or null */
      latestBefore: function (schemeId, month) {
        var u = st().util, pre = schemeId + '|', cut = k(schemeId, month), bk = '', best = null;
        Object.keys(u).forEach(function (key) {
          if (key.indexOf(pre) === 0 && key < cut && key > bk) { bk = key; best = u[key]; }
        });
        if (best) tu(bk);
        return best ? { month: bk.slice(pre.length), rec: best } : null;
      },
      ensure: function (schemeId, month, make) {
        var u = st().util, key = k(schemeId, month);
        tu(key);
        if (!u[key]) u[key] = make();
        return u[key];
      },
      dropScheme: function (schemeId) {
        var u = st().util;
        Object.keys(u).forEach(function (key) { if (key.indexOf(schemeId + '|') === 0) delete u[key]; });
      },
      /* number of saved statements using a form, not counting the statement for exceptSchemeId + exceptMonth */
      countUsingTemplate: function (tplId, exceptSchemeId, exceptMonth) {
        var u = st().util, skip = k(exceptSchemeId, exceptMonth);
        return Object.keys(u).filter(function (key) { return key !== skip && u[key].tpl === tplId; }).length;
      },
      /* every saved statement as [key, record] */
      entries: function () { var u = st().util; return Object.keys(u).map(function (key) { return [key, u[key]]; }); },
      count: function () { return Object.keys(st().util).length; }
    };

    /* Schemes. Each scheme object carries its points array (id, name, link, co). Objects are returned
       by reference and edited in place by the scheme editor, then persisted with the app's save(). */
    var schemes = {
      all: function () { return st().schemes; },
      count: function () { return st().schemes.length; },
      first: function () { return st().schemes[0]; },
      byId: function (id) { return st().schemes.filter(function (s) { return s.id === id; })[0]; },
      has: function (id) { return st().schemes.some(function (s) { return s.id === id; }); },
      find: function (pred) { return st().schemes.filter(pred)[0]; },
      add: function (sc) { st().schemes.push(sc); return sc; },
      remove: function (id) { var s = st(); s.schemes = s.schemes.filter(function (x) { return x.id !== id; }); },
      point: function (schemeId, pointId) {
        var sc = st().schemes.filter(function (s) { return s.id === schemeId; })[0];
        return sc ? sc.points.filter(function (p) { return p.id === pointId; })[0] : undefined;
      }
    };

    /* Utilisation form templates created by the user (the built-in form lives in app code) */
    var templates = {
      all: function () { return st().utTpls || []; },
      add: function (tpl) { var s = st(); if (!s.utTpls) s.utTpls = []; s.utTpls.push(tpl); return tpl; },
      replace: function (tpl) {
        var s = st(); if (!s.utTpls) s.utTpls = [];
        s.utTpls = s.utTpls.map(function (x) { return x.id === tpl.id ? tpl : x; });
      },
      remove: function (id) { var s = st(); s.utTpls = (s.utTpls || []).filter(function (x) { return x.id !== id; }); }
    };

    /* Sub-division and division names printed on reports */
    var org = {
      ensure: function (defaults) { var s = st(); if (!s.org) s.org = defaults; },
      sub: function () { return st().org.sub; },
      div: function () { return st().org.div; },
      set: function (field, value) { st().org[field] = value; },
      setBoth: function (div, sub) { var o = st().org; o.div = div; o.sub = sub; }
    };

    /* Local clean-up of old months. Returns [kind, id] pairs. */
    var retention = {
      before: function (cutoffMonth) {
        var s = st(), o = [];
        Object.keys(s.data).forEach(function (key) { if (key.split('|')[1] < cutoffMonth) o.push(['data', key]); });
        Object.keys(s.util).forEach(function (key) { if (key.split('|')[1] < cutoffMonth) o.push(['util', key]); });
        return o;
      },
      remove: function (pair) { delete st()[pair[0]][pair[1]]; }
    };

    /* Persistence asks for (and clears) the set of records handed out since last time. */
    function takeTouched() { var o = touched; touched = { dpo: {}, util: {} }; return o; }
    function retouch(o) { Object.keys(o.dpo).forEach(function (x) { touched.dpo[x] = 1; }); Object.keys(o.util).forEach(function (x) { touched.util[x] = 1; }); }

    return { dpo: dpo, util: util, schemes: schemes, templates: templates, org: org, retention: retention, takeTouched: takeTouched, retouch: retouch };
  };
})(window);
