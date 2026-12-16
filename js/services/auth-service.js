/* Irriga.createAuthService - sign-in and "who is this person" (the staff record). All Firebase access sits behind this module.
   The Firebase SDK is loaded only when someone signs in (never at startup), so the offline app does not depend on it.
   Authorisation comes ONLY from subdivisions/{sd}/staff/{uid} (written by the AEE): a valid login with no active staff record gets no role.

   deps = { config, subdivisionId, loadSdk(): Promise, firebase(): the firebase global }
   Staff states: ok | no-record | inactive | invalid-role | unreadable (rules or permissions) | offline */
(function (g) {
  var I = g.Irriga = g.Irriga || {};
  var ROLES = ['SA', 'SO', 'AEE'], SDK = '9.23.0', FILES = ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js'];

  function loadScript(url) {
    return new Promise(function (resolve, reject) {
      var s = g.document.createElement('script'); s.src = url; s.async = false; s.onload = resolve;
      s.onerror = function () { reject(new Error('Could not load ' + url)); }; g.document.head.appendChild(s);
    });
  }
  function defaultLoadSdk() {
    if (g.firebase && g.firebase.apps) return Promise.resolve();
    return FILES.reduce(function (p, f) { return p.then(function () { return loadScript('https://www.gstatic.com/firebasejs/' + SDK + '/' + f); }); }, Promise.resolve());
  }

  /* plain-language messages; never shows raw error codes to staff */
  function describeError(err) {
    var c = (err && err.code) || '';
    if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return 'Email or password is not correct.';
    if (/invalid-email/.test(c)) return 'That does not look like an email address.';
    if (/user-disabled/.test(c)) return 'This account has been switched off. Ask the AEE.';
    if (/too-many-requests/.test(c)) return 'Too many tries. Wait a few minutes and try again.';
    if (/network-request-failed|unavailable/.test(c)) return 'No internet connection. Sign-in needs internet the first time.';
    if (/Could not load/.test((err && err.message) || '')) return 'Could not load the sign-in service. Check your internet connection and try again.';
    return 'Sign-in failed. Please try again.';
  }

  function classify(snap) {
    if (!snap.exists) return { state: 'no-record' };
    var d = snap.data() || {};
    if (d.active !== true) return { state: 'inactive', name: d.name };
    if (ROLES.indexOf(d.role) < 0) return { state: 'invalid-role', name: d.name };
    return { state: 'ok', role: d.role, name: d.name || '' };
  }

  I.createAuthService = function (deps) {
    var fb = deps.firebase || function () { return g.firebase; }, loadSdk = deps.loadSdk || defaultLoadSdk, app = null, listeners = [];
    var st = { status: 'signed-out', email: null, uid: null, staff: null, message: '' };
    function emit() { listeners.forEach(function (f) { f(st); }); }
    function set(o) { Object.keys(o).forEach(function (k) { st[k] = o[k]; }); emit(); }
    function ready() {
      return loadSdk().then(function () {
        var F = fb(); if (!F) throw new Error('Could not load the sign-in service');
        if (!app) app = F.apps && F.apps.length ? F.apps[0] : F.initializeApp(deps.config);
        return F;
      });
    }
    function staffOf(F, uid) {
      return F.firestore().doc('subdivisions/' + deps.subdivisionId + '/staff/' + uid).get().then(classify, function (e) {
        var c = (e && e.code) || '';
        return { state: /unavailable/.test(c) ? 'offline' : 'unreadable' };
      });
    }
    function afterLogin(F, user) {
      return staffOf(F, user.uid).then(function (staff) { set({ status: 'signed-in', email: user.email, uid: user.uid, staff: staff, message: '' }); return st; });
    }
    return {
      state: function () { return st; },
      onChange: function (f) { listeners.push(f); },
      /* reconnect an existing session (the SDK remembers it); resolves quietly when there is none or the SDK is not available */
      resume: function () {
        return ready().then(function (F) { return new Promise(function (resolve) {
          var off = F.auth().onAuthStateChanged(function (u) { off(); if (u) afterLogin(F, u).then(resolve, resolve); else resolve(st); });
        }); }, function () { return st; });
      },
      signIn: function (email, password) {
        set({ status: 'signing-in', message: '' });
        return ready().then(function (F) {
          return F.auth().signInWithEmailAndPassword(String(email || '').trim(), String(password || '')).then(function (cred) { return afterLogin(F, cred.user); });
        }).catch(function (e) { set({ status: 'signed-out', email: null, uid: null, staff: null, message: describeError(e) }); return st; });
      },
      signOut: function () {
        return ready().then(function (F) { return F.auth().signOut(); }).catch(function () {}).then(function () { set({ status: 'signed-out', email: null, uid: null, staff: null, message: '' }); return st; });
      }
    };
  };
  I.AuthText = { describeError: describeError, ROLES: ROLES };
  I.Auth = null;   // created on first use by the account panel (needs Irriga.firebaseConfig)
})(window);
