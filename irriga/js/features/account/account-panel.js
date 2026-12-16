/* Irriga.AccountPanel - a small "Account (test)" panel in Settings for trying sign-in with the department's test accounts.
   Hidden unless the address has ?account=1 (or localStorage irriga.account = "1"). It does NOT change any screen yet: it only shows who is
   signed in and which panel that account would open. Uses the app's existing panel/label/input/button styles. */
(function (g) {
  var I = g.Irriga = g.Irriga || {}, host = null, svc = null, emailKept = '', resumed = false;
  function enabled() {
    if (/[?&]account=1\b/.test(g.location.search)) return true;
    try { return g.localStorage.getItem('irriga.account') === '1'; } catch (e) { return false; }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function service() {
    if (!svc) { svc = I.createAuthService({ config: I.firebaseConfig, subdivisionId: I.subdivisionId }); svc.onChange(function () { render(); }); }
    return svc;
  }
  var WOULD = { SA: 'SA panel (the screens you already have)', SO: 'SO review panel (not built yet, you will still see the SA screens)', AEE: 'AEE administration panel (not built yet, you will still see the SA screens)' };
  var NOTE = {
    'no-record': 'You are signed in, but the AEE has not given this account access yet.',
    'inactive': 'This account has been switched off.',
    'invalid-role': 'This account has no valid role. Ask the AEE.',
    'unreadable': 'You are signed in, but your access record could not be read. The database rules may not be published yet.',
    'offline': 'You are signed in, but your access record could not be read because there is no internet.'
  };
  function row(k, v) { return '<div class="kv"><span>' + k + '</span>' + esc(v) + '</div>'; }

  function render() {
    if (!host) return;
    var s = service().state(), h = '<div class="panel"><b class="ct">Account (test)</b><p class="note">For trying sign-in with the department’s test accounts. It does not change your screens yet.</p>';
    if (s.status === 'signed-in') {
      var st = s.staff || {}, ok = st.state === 'ok';
      h += row('Signed in as', s.email) + (st.name ? row('Name', st.name) : '') + row('Role', ok ? st.role : 'none') + row('This account would open', ok ? WOULD[st.role] : 'no panel');
      if (!ok && NOTE[st.state]) h += '<p class="note" role="status">' + esc(NOTE[st.state]) + '</p>';
      h += '<div class="actions"><button type="button" id="acOut">Sign out</button></div>';
    } else {
      var busy = s.status === 'signing-in';
      h += '<label for="acEmail">Email</label><input id="acEmail" type="email" inputmode="email" autocomplete="username" value="' + esc(emailKept) + '">'
        + '<label for="acPw" style="margin-top:8px">Password</label><input id="acPw" type="password" autocomplete="current-password">'
        + '<p class="err' + (s.message ? '' : ' hide') + '" id="acErr" role="alert">' + esc(s.message) + '</p>'
        + '<div class="actions"><button type="button" class="pri" id="acIn"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Signing in…' : 'Sign in') + '</button></div>';
    }
    host.innerHTML = h + '</div>';
  }
  function doSignIn() {
    var e = g.document.getElementById('acEmail'), p = g.document.getElementById('acPw');
    emailKept = e ? e.value : emailKept; service().signIn(emailKept, p ? p.value : '');
  }
  function wire(el) {
    el.addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('button'); if (!b) return;
      if (b.id === 'acIn') doSignIn(); else if (b.id === 'acOut') service().signOut();
    });
    el.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target && ev.target.id === 'acPw') doSignIn(); });
  }
  I.AccountPanel = {
    enabled: enabled,
    mount: function (el) {
      if (!el) return;
      if (!enabled()) { el.innerHTML = ''; return; }
      host = el; if (!el.__wired) { wire(el); el.__wired = true; }
      render();
      if (!resumed) { resumed = true; service().resume(); }       // pick up a session from an earlier visit; quiet if there is none
    }
  };
})(window);
