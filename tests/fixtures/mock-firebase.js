/* A small stand-in for the Firebase compat SDK (Auth + Firestore doc().get()), controlled through window.__fb.
   Behaves like the real thing for the cases Irriga depends on. It is NOT Firebase: real behaviour must still be confirmed against the live project. */
(function (g) {
  var fb = g.__fb = g.__fb || { users: {}, staff: {}, offline: false, rulesClosed: false, signedIn: null, log: [] };
  function err(code) { var e = new Error(code); e.code = code; return e; }
  g.firebase = {
    apps: [],
    initializeApp: function (cfg) { fb.log.push('init:' + cfg.projectId); g.firebase.apps.push({ cfg: cfg }); return {}; },
    auth: function () {
      return {
        signInWithEmailAndPassword: function (email, pw) {
          fb.log.push('signin:' + email);
          if (fb.offline) return Promise.reject(err('auth/network-request-failed'));
          if (!/^[^@\s]+@[^@\s]+$/.test(email)) return Promise.reject(err('auth/invalid-email'));
          var u = fb.users[email];
          if (fb.specificErrors) { if (!u) return Promise.reject(err('auth/user-not-found')); if (u.password !== pw) return Promise.reject(err('auth/wrong-password')); }
          if (!u || u.password !== pw) return Promise.reject(err('auth/invalid-credential'));
          if (u.disabled) return Promise.reject(err('auth/user-disabled'));
          fb.signedIn = { uid: u.uid, email: email }; return Promise.resolve({ user: { uid: u.uid, email: email } });
        },
        signOut: function () { fb.log.push('signout'); fb.signedIn = null; return Promise.resolve(); },
        onAuthStateChanged: function (cb) { setTimeout(function () { cb(fb.signedIn); }, 0); return function () {}; }
      };
    },
    firestore: function () {
      return { doc: function (path) { return { get: function () {
        fb.log.push('get:' + path);
        if (fb.offline) return Promise.reject(err('unavailable'));
        if (fb.rulesClosed) return Promise.reject(err('permission-denied'));
        var d = fb.staff[path]; return Promise.resolve({ exists: d !== undefined, data: function () { return d; } });
      } }; } };
    }
  };
})(typeof window !== 'undefined' ? window : global);
