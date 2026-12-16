"""Account (test) panel in Settings, against the Firebase stand-in. Usage: python3 tests/account_test.py http://localhost:PORT"""
import sys, json, hashlib
from playwright.sync_api import sync_playwright
base = sys.argv[1]
salt = 'ts'; H = hashlib.sha256((salt + ':1234').encode()).hexdigest()
SEED = {'schemes': [{'id': 'A', 'name': 'Alpha', 'type': 'STW', 'cap': 10, 'power': 'electric', 'uin': 'U1', 'points': [{'id': 'p1', 'name': 'P1', 'link': '', 'co': ''}]}],
        'cur': 'A', 'pt': 'p1', 'month': '2026-10', 'data': {}, 'util': {}, 'rv': {'s': 'A', 'm': '2026-10'}, 'ut': {'s': 'A', 'm': '2026-10'},
        'prefs': {'accent': 'teal', 'mode': 'light', 'lock': '5'}, 'org': {'sub': 'S', 'div': 'D'},
        'profile': {'name': 'T', 'role': 'SA', 'phone': '9876543210', 'salt': salt, 'alg': 's256', 'hash': H, 'fails': 0, 'until': 0, 'rfails': 0, 'runtil': 0}}
MOCK = open('tests/fixtures/mock-firebase.js').read()
DATA = """window.__fb = {users:{'aee@x.in':{uid:'U-AEE',password:'pw-aee'},'so@x.in':{uid:'U-SO',password:'pw-so'},'sa@x.in':{uid:'U-SA',password:'pw-sa'},'new@x.in':{uid:'U-NEW',password:'pw'},'off@x.in':{uid:'U-OFF',password:'pw',disabled:true}},
 staff:{'subdivisions/duliajan/staff/U-AEE':{name:'Test AEE',role:'AEE',active:true},'subdivisions/duliajan/staff/U-SO':{name:'Test SO',role:'SO',active:true},'subdivisions/duliajan/staff/U-SA':{name:'Test SA',role:'SA',active:true}},
 offline:false,rulesClosed:false,signedIn:SIGNED,log:[]};"""
results = []
def check(name, cond, detail=''):
    results.append(bool(cond)); print(('  ok   ' if cond else '  FAIL ') + name + ('' if cond else '   ' + str(detail)))
def page(b, url, mock=True, signed='null'):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/*', lambda r: r.continue_() if 'localhost' in r.request.url else r.abort())
    init = "if(!localStorage.getItem('dpo.v1')&&!localStorage.getItem('dpo.v1.legacy')&&!localStorage.getItem('irriga.idbReady'))localStorage.setItem('dpo.v1',%s);" % json.dumps(json.dumps(SEED))
    if mock: init += DATA.replace('SIGNED', signed) + MOCK
    pg.add_init_script(init); pg.goto(base + url); pg.wait_for_timeout(800)
    for k in '1234': pg.click('.k[data-k="%s"]' % k)
    pg.wait_for_timeout(400); return ctx, pg, errs
def settings(pg): pg.evaluate("document.querySelector('[data-go=settings]').click()"); pg.wait_for_timeout(500)
def signin(pg, e, pw): pg.fill('#acEmail', e); pg.fill('#acPw', pw); pg.click('#acIn'); pg.wait_for_timeout(500)
def txt(pg): return pg.evaluate("document.getElementById('stAcct').innerText")

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg, errs = page(b, '/index.html', mock=False); reqs = []; pg.on('request', lambda r: reqs.append(r.url) if 'gstatic.com/firebasejs' in r.url else None)
    settings(pg); pg.wait_for_timeout(800)
    check('without ?account=1 the panel is not there and the Firebase SDK is never requested', pg.evaluate("document.getElementById('stAcct').innerHTML") == '' and not reqs and pg.evaluate("document.querySelectorAll('script[src*=gstatic]').length") == 0 and not errs, reqs); ctx.close()
    ctx, pg, errs = page(b, '/index.html?account=1', mock=False); reqs = []; pg.on('request', lambda r: reqs.append(r.url) if 'gstatic.com/firebasejs/9.23.0/firebase-app-compat.js' in r.url else None)
    check('with ?account=1 the SDK is requested only once Settings is opened, from the pinned version', not reqs); settings(pg); pg.wait_for_timeout(800)
    check('...and then it is requested (firebase-app-compat 9.23.0)', len(reqs) >= 1, reqs); ctx.close()

    for email, pw, role, shows in [('aee@x.in', 'pw-aee', 'AEE', 'AEE administration panel'), ('so@x.in', 'pw-so', 'SO', 'SO review panel'), ('sa@x.in', 'pw-sa', 'SA', 'SA panel')]:
        ctx, pg, errs = page(b, '/index.html?account=1'); settings(pg)
        check('%s: the form is shown, password field is masked' % role, pg.evaluate("document.getElementById('acPw').type") == 'password')
        signin(pg, email, pw); t = txt(pg)
        check('%s: signed in, role and panel shown' % role, ('Signed in as' in t) and email in t and ('Role' in t) and shows in t, t)
        check('%s: the app screens are NOT changed by signing in (home is still the SA home)' % role, pg.evaluate("document.querySelector('[data-go=report]')!==null") and not errs, errs)
        pg.click('#acOut'); pg.wait_for_timeout(400)
        check('%s: signing out brings the form back, password empty' % role, pg.evaluate("document.getElementById('acPw').value") == '' and 'Signed in as' not in txt(pg)); ctx.close()

    ctx, pg, errs = page(b, '/index.html?account=1'); settings(pg)
    signin(pg, 'aee@x.in', 'wrong')
    check('wrong password: clear message shown as an alert, email kept, password cleared', 'Email or password is not correct.' in txt(pg) and pg.evaluate("document.getElementById('acEmail').value") == 'aee@x.in' and pg.evaluate("document.getElementById('acPw').value") == '' and pg.evaluate("document.getElementById('acErr').getAttribute('role')") == 'alert')
    signin(pg, 'nobody@x.in', 'x'); check('unknown email shows the same message', 'Email or password is not correct.' in txt(pg))
    signin(pg, 'new@x.in', 'pw'); t = txt(pg)
    check('a valid login with no staff record shows "none" and a plain explanation, no role', 'Role' in t and 'none' in t and 'has not given this account access' in t and 'AEE administration' not in t, t); pg.click('#acOut'); pg.wait_for_timeout(300)
    pg.fill('#acEmail', 'sa@x.in'); pg.fill('#acPw', 'pw-sa'); pg.press('#acPw', 'Enter'); pg.wait_for_timeout(500)
    check('pressing Enter in the password box signs in', 'Signed in as' in txt(pg)); ctx.close()

    ctx, pg, errs = page(b, '/index.html?account=1'); pg.evaluate("window.__fb.rulesClosed = true; 0"); settings(pg); signin(pg, 'so@x.in', 'pw-so'); t = txt(pg)
    check('rules blocking the staff read: signed in but no role, with an explanation', 'none' in t and 'could not be read' in t, t); ctx.close()

    ctx, pg, errs = page(b, '/index.html?account=1', signed="{uid:'U-SO',email:'so@x.in'}"); settings(pg); pg.wait_for_timeout(500)
    check('an earlier session is picked up when Settings opens (no typing needed)', 'Signed in as' in txt(pg) and 'so@x.in' in txt(pg), txt(pg)); ctx.close()

    ctx, pg, errs = page(b, '/index.html?account=1', mock=False); settings(pg); signin(pg, 'aee@x.in', 'x'); pg.wait_for_timeout(1200)
    check('Firebase files cannot be loaded (no internet): plain message, the app keeps working', 'Could not load the sign-in service' in txt(pg) and not errs, txt(pg))
    pg.evaluate("document.querySelector('[data-go=home]') && document.querySelector('[data-go=home]').click()"); pg.wait_for_timeout(200)
    check('...and the SA screens still open', pg.evaluate("document.querySelector('[data-go=report]')!==null")); ctx.close()
    b.close()
bad = results.count(False); print('\n%d checks, %d failed' % (len(results), bad)); sys.exit(1 if bad else 0)
