"""Startup, migration and failure-handling tests (real Chromium). Usage: python3 tests/boot_test.py http://localhost:PORT"""
import sys, json, hashlib
from playwright.sync_api import sync_playwright
base = sys.argv[1]
salt = 'ts'; H = hashlib.sha256((salt + ':1234').encode()).hexdigest()
SEED = {'schemes': [{'id': 'A', 'name': 'Alpha', 'type': 'STW', 'cap': 10, 'power': 'electric', 'uin': 'U1', 'points': [{'id': 'p1', 'name': 'P1', 'link': '', 'co': ''}]}],
        'cur': 'A', 'pt': 'p1', 'month': '2026-10', 'data': {'p1|2026-10': {'1': {'t': [['06:00', '09:00'], ['', ''], ['', '']], 'r': '', 'm': ''}}}, 'util': {},
        'rv': {'s': 'A', 'm': '2026-10'}, 'ut': {'s': 'A', 'm': '2026-10'}, 'prefs': {'accent': 'teal', 'mode': 'light', 'lock': '5'}, 'org': {'sub': 'S', 'div': 'D'},
        'profile': {'name': 'T', 'role': 'SA', 'phone': '9876543210', 'salt': salt, 'alg': 's256', 'hash': H, 'fails': 0, 'until': 0, 'rfails': 0, 'runtil': 0}}
TEXT = json.dumps(SEED)
def seed_js(text):
    if text is None: return "window.__IRRIGA_SHADOW__=true;"
    return ("if(!localStorage.getItem('dpo.v1')&&!localStorage.getItem('dpo.v1.legacy')&&!localStorage.getItem('irriga.idbReady'))localStorage.setItem('dpo.v1',%s);window.__IRRIGA_SHADOW__=true;" % json.dumps(text))
results = []
def check(name, cond, detail=''):
    results.append(bool(cond)); print(('  ok   ' if cond else '  FAIL ') + name + ('' if cond else '   ' + str(detail)))

def page(b, url, init='', text=TEXT):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/*', lambda r: r.continue_() if 'localhost' in r.request.url else r.abort())
    pg.add_init_script(seed_js(text) + init); pg.goto(base + url); pg.wait_for_timeout(900); return ctx, pg, errs
def unlock(pg):
    for k in '1234': pg.click('.k[data-k="%s"]' % k)
    pg.wait_for_timeout(400)
def ev(pg, js): return pg.evaluate(js)
def backend(pg): return ev(pg, "Irriga.boot.backend")
def db_state(pg): return json.loads(ev(pg, "Irriga.boot.store.readAll().then(function(s){return JSON.stringify(Irriga.Persistence.rebuild(s))})"))
def ls(pg, k): return ev(pg, "localStorage.getItem(%s)" % json.dumps(k))
def dbnames(pg): return [d['name'] for d in ev(pg, "indexedDB.databases()")]

with sync_playwright() as p:
    b = p.chromium.launch()

    # ---- default start = IndexedDB, with the verified migration of the old data
    ctx, pg, errs = page(b, '/index.html')
    check('default backend is IndexedDB', backend(pg) == 'idb')
    check('old data was migrated: data is in the database', 'p1|2026-10' in db_state(pg)['data'] and db_state(pg)['schemes'][0]['id'] == 'A')
    check('old key renamed to dpo.v1.legacy (not deleted) and dpo.v1 is gone', ls(pg, 'dpo.v1') is None and ls(pg, 'dpo.v1.legacy') == TEXT)
    check('raw pre-migration backup is stored inside the database', ev(pg, "Irriga.boot.store.get('backups','pre-migration').then(function(x){return x&&x.json})") == TEXT)
    mk = ev(pg, "Irriga.boot.migration")
    check('migration mark is verified and counts the records', mk.get('verified') is True and mk['counts']['dpo'] == 1 and mk['counts']['schemes'] == 1, mk)
    check('this device is remembered as moved over', ls(pg, 'irriga.idbReady') == '1')
    first_at = mk['at']
    pg.reload(); pg.wait_for_timeout(900)
    check('second start does not migrate again (same mark, same data)', ev(pg, "Irriga.boot.migration.at") == first_at and 'p1|2026-10' in db_state(pg)['data'])
    unlock(pg); check('app works after migration', ev(pg, "document.getElementById('gate').classList.contains('hide')") and not errs, errs)
    # Settings rows
    ev(pg, "document.querySelector('[data-go=settings]').click()"); pg.wait_for_timeout(300); txt = ev(pg, "document.getElementById('stBot').innerText")
    check('Settings shows where data is saved and the kept old copy', 'Device database' in txt and 'Old copy kept' in txt and 'Moved from old storage' in txt, txt)
    check('no delete button before 30 days', ev(pg, "!document.getElementById('legacyDel')"))
    ev(pg, "var m=Object.assign({},Irriga.boot.migration,{at:new Date(Date.now()-40*864e5).toISOString()});Irriga.boot.store.write({puts:[{store:'meta',key:'migration',value:m}],deletes:[]}).then(function(){location.reload()});0"); pg.wait_for_timeout(1200)
    unlock(pg); ev(pg, "document.querySelector('[data-go=settings]').click()"); pg.wait_for_timeout(300)
    check('after 30 days a "Delete old copy" button appears', ev(pg, "!!document.getElementById('legacyDel')"))
    ev(pg, "document.getElementById('legacyDel').click()"); pg.wait_for_timeout(100); ev(pg, "document.getElementById('legacyDel').click()"); pg.wait_for_timeout(300)
    check('tapping it twice deletes the old copy', ls(pg, 'dpo.v1.legacy') is None); ctx.close()

    # ---- explicit localStorage backend
    ctx, pg, errs = page(b, '/index.html?store=local')
    check('?store=local uses localStorage and creates no database', backend(pg) == 'local' and 'irriga' not in dbnames(pg) and ls(pg, 'dpo.v1') == TEXT); ctx.close()

    # ---- an unmarked database next to old data is a half-finished attempt: redo it from the old data
    ctx, pg, errs = page(b, '/index.html?store=local')
    ev(pg, """(function(){var S=JSON.parse(localStorage.getItem('dpo.v1'));S.org={sub:'STALE',div:'STALE'};
      var repo=Irriga.createRepo(function(){return S},{blankDay:function(){return{}}});
      window.__prep=Irriga.IdbStore.open('irriga').then(function(st){return Irriga.createPersistence({getState:function(){return S},repo:repo,store:st}).flush().then(function(){st.close()})}).then(function(){return 1})})()""")
    ev(pg, "window.__prep"); pg.goto(base + '/index.html'); pg.wait_for_timeout(1000)
    check('half-finished earlier attempt is replaced by a fresh verified migration from the old data', backend(pg) == 'idb' and db_state(pg)['org']['sub'] == 'S' and ev(pg, "!!Irriga.boot.migration.verified") and ls(pg, 'dpo.v1.legacy') == TEXT); ctx.close()

    # ---- failures during migration: fall back, old data untouched, no half-built database
    for label, init, want in [
        ('a write fails (storage full)', "var op=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,k){if(this.name==='dpo')throw new DOMException('injected','DataError');return op.apply(this,arguments)};", None),
        ('a record is silently corrupted while saving', "var op=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,k){if(this.name==='dpo'){v=JSON.parse(JSON.stringify(v));var d=v.days;d[Object.keys(d)[0]].t[0][0]='23:59'}return op.apply(this,arguments)};", 'differs')]:
        ctx, pg, errs = page(b, '/index.html', init)
        err = ev(pg, "Irriga.boot.upgradeError")
        check('migration failure (%s): detected' % label, err and err['status'] == 'failed' and (want is None or want in err['message']), err)
        check('  ...old data untouched, app runs on the old storage, nothing half-built left behind', backend(pg) == 'local' and ls(pg, 'dpo.v1') == TEXT and ls(pg, 'dpo.v1.legacy') is None and 'irriga' not in dbnames(pg) and ls(pg, 'irriga.idbReady') is None)
        check('  ...and the user is told, in Settings', 'failed' in ev(pg, "Irriga.boot.note"))
        unlock(pg); check('  ...and the app works with the old data', ev(pg, "Irriga.__state().data['p1|2026-10']") is not None and not errs, errs); ctx.close()

    # ---- database cannot be opened AFTER the move: refuse to start (no blank app, no new data)
    ctx, pg, errs = page(b, '/index.html'); pg.close()
    pg2 = ctx.new_page(); pg2.route('**/*', lambda r: r.continue_() if 'localhost' in r.request.url else r.abort())
    pg2.add_init_script("window.indexedDB.open=function(){throw new Error('blocked by policy')};"); pg2.goto(base + '/index.html'); pg2.wait_for_timeout(900)
    check('database fails after the move: a clear message is shown', 'Cannot open your saved data' in pg2.evaluate("document.body.innerText"))
    check('...the app did not start and created no empty data', pg2.evaluate("Irriga.boot.state") is None and pg2.evaluate("localStorage.getItem('dpo.v1')") is None and pg2.evaluate("localStorage.getItem('dpo.v1.legacy')") == TEXT)
    ctx.close()

    # ---- one window at a time
    for url in ('/index.html', '/index.html?store=local'):
        ctx, pg, errs = page(b, url); unlock(pg)
        pg2 = ctx.new_page(); pg2.route('**/*', lambda r: r.continue_() if 'localhost' in r.request.url else r.abort()); pg2.goto(base + url); pg2.wait_for_timeout(3000)
        check('second window (%s) is not started and says Irriga is already open' % url, 'Irriga is already open' in pg2.evaluate("document.body.innerText") and pg2.evaluate("Irriga.boot.state") is None and pg2.evaluate("typeof Irriga.persist") == 'undefined')
        pg.evaluate("Irriga.__state().prefs.accent = 'green'; (Irriga.persist ? Irriga.persist.schedule(0) : 0)"); pg.wait_for_timeout(300)
        check('...and the first window keeps working', not pg.evaluate("document.body.innerText").count('already open') and pg.evaluate("Irriga.__state().prefs.accent") == 'green')
        pg.close(); pg3 = ctx.new_page(); pg3.route('**/*', lambda r: r.continue_() if 'localhost' in r.request.url else r.abort()); pg3.goto(base + url); pg3.wait_for_timeout(1500)
        check('closing the first window lets the next one start (%s)' % url, pg3.evaluate("Irriga.boot.state") is not None and 'already open' not in pg3.evaluate("document.body.innerText"))
        ctx.close()
    ctx, pg, errs = page(b, '/index.html')
    for i in range(3): pg.reload(); pg.wait_for_timeout(900)
    check('reloading a window three times in a row is never mistaken for a second window', 'already open' not in pg.evaluate("document.body.innerText") and backend(pg) == 'idb' and not errs, errs); ctx.close()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}); holder = ctx.new_page(); holder.goto(base + '/tests/fixtures/idb-test.html')
    holder.evaluate("navigator.locks.request('irriga-main', function(){ return new Promise(function(r){ setTimeout(r, 700) }) }); 0"); holder.wait_for_timeout(150)
    pg = ctx.new_page(); pg.route('**/*', lambda r: r.continue_() if 'localhost' in r.request.url else r.abort()); pg.add_init_script(seed_js(TEXT)); pg.goto(base + '/index.html'); pg.wait_for_timeout(2500)
    check('a lock released within a second (the reload race) lets the new window start', pg.evaluate("Irriga.boot.state") is not None and 'already open' not in pg.evaluate("document.body.innerText")); ctx.close()
    ctx, pg, errs = page(b, '/index.html', "Object.defineProperty(navigator,'locks',{value:undefined,configurable:true});")
    check('no Web Locks in this browser: the app still starts', backend(pg) == 'idb' and 'already open' not in pg.evaluate("document.body.innerText")); ctx.close()
    ctx, pg, errs = page(b, '/index.html', "LockManager.prototype.request=function(){return Promise.reject(new Error('boom'))};")
    check('the lock API failing never blocks the user', backend(pg) == 'idb' and 'already open' not in pg.evaluate("document.body.innerText")); ctx.close()
    ctx, pg, errs = page(b, '/index.html', "LockManager.prototype.request=function(){throw new Error('boom')};")
    check('the lock API throwing never blocks the user', backend(pg) == 'idb'); ctx.close()

    # ---- fallbacks for a device that never moved over
    ctx, pg, errs = page(b, '/index.html', "Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true});")
    check('IndexedDB missing (never used): falls back to localStorage with the old data', backend(pg) == 'local' and 'unavailable' in ev(pg, "Irriga.boot.note") and ls(pg, 'dpo.v1') == TEXT)
    unlock(pg); check('...and the app works', ev(pg, "Irriga.__state().data['p1|2026-10']") is not None and not errs, errs); ctx.close()
    ctx, pg, errs = page(b, '/index.html', "window.indexedDB.open=function(){throw new Error('blocked by policy')};")
    check('IndexedDB throws on open (never used): falls back to localStorage', backend(pg) == 'local' and not errs, errs); ctx.close()

    # ---- unreadable old data is preserved untouched and the app starts fresh
    ctx, pg, errs = page(b, '/index.html', text='{ not json')
    check('unreadable old data: left exactly as it was, app starts fresh on the database', backend(pg) == 'idb' and ls(pg, 'dpo.v1') == '{ not json' and 'untouched' in ev(pg, "Irriga.boot.note"), ev(pg, "Irriga.boot.note")); ctx.close()

    # ---- brand-new phone: nothing to migrate
    ctx, pg, errs = page(b, '/index.html', text=None)
    check('brand-new install starts on IndexedDB with a fresh mark', backend(pg) == 'idb' and ev(pg, "Irriga.boot.migration.kind") == 'fresh' and ls(pg, 'irriga.idbReady') == '1' and not errs, errs); ctx.close()

    # ---- failed-save banner, retry, flush on hide / close
    ctx, pg, errs = page(b, '/index.html'); unlock(pg)
    ev(pg, "window.__realWrite = Irriga.boot.store.write; Irriga.boot.store.write = function(){ return Promise.reject(new Error('QuotaExceededError')) }; 0")
    ev(pg, "Irriga.__state().prefs.accent = 'green'; Irriga.persist.schedule(0)"); pg.wait_for_timeout(300)
    check('failed save: the "not saved" banner appears', ev(pg, "document.getElementById('saveFail').classList.contains('on')"))
    ev(pg, "Irriga.boot.store.write = window.__realWrite; 0"); pg.click('#saveRetry'); pg.wait_for_timeout(400)
    check('retry saves, the banner goes away, the edit reached the database', not ev(pg, "document.getElementById('saveFail').classList.contains('on')") and db_state(pg)['prefs']['accent'] == 'green')
    check('hidden banner does not take taps', ev(pg, "getComputedStyle(document.getElementById('saveFail')).pointerEvents==='none'")); ctx.close()
    for how, js in [('hiding the page', "Object.defineProperty(document,'hidden',{value:true,configurable:true}); document.dispatchEvent(new Event('visibilitychange'))"), ('closing the page (pagehide)', "window.dispatchEvent(new Event('pagehide'))")]:
        ctx, pg, errs = page(b, '/index.html'); unlock(pg); pg.wait_for_timeout(300)
        ev(pg, "Irriga.__state().prefs.accent = 'green'; Irriga.persist.schedule(5000)"); ev(pg, js); pg.wait_for_timeout(250)
        check('%s saves immediately, not after the delay' % how, db_state(pg)['prefs']['accent'] == 'green'); ctx.close()
    b.close()
bad = results.count(False); print('\n%d checks, %d failed' % (len(results), bad)); sys.exit(1 if bad else 0)
