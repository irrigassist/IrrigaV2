"""Characterization test: drives the real UI with seeded data and records what the app produces.
Usage: python3 tests/characterize.py <url> <out.json>
Run against original/index.html and index.html, then diff the JSON: they must be identical."""
import sys, os, json, hashlib, datetime
from playwright.sync_api import sync_playwright

URL, OUT = sys.argv[1], sys.argv[2]
salt = 'testsalt'
pinhash = hashlib.sha256((salt + ':1234').encode()).hexdigest()

def day(*runs, r='', m='', a=False, x=False):
    t = [[a_, b_] for a_, b_ in runs] + [['', '']] * (3 - len(runs))
    d = {'t': t, 'r': r, 'm': m}
    if a: d['a'] = True
    if x: d['x'] = True
    return d

def month(spec):
    return {str(k): v for k, v in spec.items()}

DATA = {
    'p1|2026-09': month({1: day(('06:00', '09:00')), 2: day(('06:00', '08:00'), ('15:00', '16:30')), 3: day(r='Power cut'), 4: day(('07:00', '10:30'), a=True)}),
    'p2|2026-09': month({1: day(('05:30', '08:00')), 2: day(('05:30', '07:30'), ('14:00', '15:00'), ('17:00', '18:00'))}),
    'p1|2026-10': month({1: day(('06:00', '09:00')), 2: day(('06:00', '08:15'), ('15:00', '16:45')), 3: day(r='Pump repair', m='Bearing'), 4: day(('07:00', '10:30'), a=True), 5: day(r='Off day', x=True), 6: day(('06:30', '09:30')), 7: day(('06:30', '09:30')), 8: day(('06:30', '09:30'))}),
    'p2|2026-10': month({1: day(('05:30', '08:00')), 2: day(('05:30', '07:30'), ('14:00', '15:00')), 3: day(('06:00', '08:00'))}),
    'p3|2026-10': month({1: day(('08:00', '12:00'), ('13:00', '16:00')), 2: day(('07:30', '11:00'))}),
    'p1|2026-11': month({1: day(('06:00', '09:00')), 2: day(('06:15', '09:15')), 3: day(('06:00', '08:30'), ('15:00', '16:00'))}),
    'p1|2025-02': month({1: day(('06:00', '09:00'))}),   # older than 12 months
    'p2|2025-11': month({1: day(('06:00', '09:00'))}),   # older than 12 months
    'p2|2025-12': month({1: day(('06:00', '09:00'))}),   # exactly on the cutoff: must be kept
}
UTIL = {
    'A|2026-09': {'date': '2026-10-02', 'pot': '120', 'prog': '100', 'volo': '', 'f': {'0': '10.5', '2': '4'}, 'r': {'0': '2'}, 'c': {'gen': '10', 'sc': '3', 'st': '2', 'obc': '5'}, 'tpl': 'kharif'},
    'A|2025-12': {'date': '2026-01-02', 'pot': '95', 'prog': '85', 'volo': '', 'f': {'3': '2'}, 'r': {}, 'c': {'gen': '2', 'sc': '', 'st': '', 'obc': ''}, 'tpl': 'kharif'},
    'A|2025-02': {'date': '2025-03-02', 'pot': '90', 'prog': '80', 'volo': '', 'f': {'1': '3'}, 'r': {}, 'c': {'gen': '1', 'sc': '', 'st': '', 'obc': ''}, 'tpl': 'kharif'},
    'B|2026-10': {'date': '', 'pot': '60', 'prog': '55', 'volo': '5000', 'f': {'4': '6'}, 'r': {}, 'c': {'gen': '4', 'sc': '', 'st': '', 'obc': ''}, 'tpl': 'kharif'},
}
SEED = {
    'schemes': [
        {'id': 'A', 'name': 'Alpha Lift Irrigation Scheme', 'type': 'STW', 'cap': 10, 'power': 'electric', 'uin': 'UIN-A-001',
         'points': [{'id': 'p1', 'name': 'Point 1', 'link': '', 'co': ''}, {'id': 'p2', 'name': 'Point 2', 'link': '', 'co': ''}]},
        {'id': 'B', 'name': 'Beta Solar Scheme', 'type': 'Other', 'cap': 20, 'power': 'solar', 'uin': 'UIN-B-002',
         'points': [{'id': 'p3', 'name': 'Solar 1', 'link': '', 'co': ''}]},
        {'id': 'L', 'name': 'Legacy Scheme', 'type': 'LIS', 'cap': 30, 'solar': True},                       # oldest format: no points
        {'id': 'M', 'name': 'Older Scheme', 'points': [{'id': 'M', 'name': 'Point 1', 'type': 'DTW', 'cap': 25, 'power': 'electric', 'uin': 'U-M', 'link': 'https://maps.app.goo.gl/abc123', 'co': '26.7271, 94.6372'}]},  # points carry the scheme fields
    ],
    'cur': 'A', 'pt': 'p1', 'month': '2026-10', 'data': DATA, 'util': UTIL,
    'rv': {'s': 'A', 'm': '2026-10'}, 'ut': {'s': 'A', 'm': '2026-10'},
    'prefs': {'accent': 'teal', 'mode': 'light', 'lock': '5'},
    'org': {'sub': 'Test Sub Division', 'div': 'Test Division'},
    'profile': {'name': 'Test User', 'role': 'SA', 'division': 'Test Division', 'sub': 'Test Sub Division', 'phone': '9876543210',
                'salt': salt, 'alg': 's256', 'hash': pinhash, 'fails': 0, 'until': 0, 'rfails': 0, 'runtil': 0},
    'weather': {'2026-11-02': 'rainy'},
}

EXCEL_STUB = r"""
(function(){var log=[];
function ser(v){try{return JSON.stringify(v,function(k,x){return typeof x==='function'?'[fn]':x})}catch(e){return '[unser]'}}
function mk(path){var f=function(){};return new Proxy(f,{
 get:function(t,k){
  if(k==='then')return function(cb){return Promise.resolve(cb?cb(new ArrayBuffer(0)):undefined)};
  if(k===Symbol.toPrimitive)return function(){return 0};
  if(k==='length')return 0;
  if(typeof k==='symbol')return undefined;
  return mk(path+'.'+k)},
 set:function(t,k,v){log.push(['set',path+'.'+String(k),ser(v)]);return true},
 apply:function(t,th,a){log.push(['call',path,ser(a)]);return mk(path+'()')},
 construct:function(t,a){log.push(['new',path,ser(a)]);return mk(path+'#new')}})}
window.ExcelJS=mk('X');window.__xl=log})();
"""
INIT = """
(function(){
 var s=1337;Math.random=function(){s=(s*1664525+1013904223)%4294967296;return s/4294967296};
 window.__IRRIGA_SHADOW__=true; window.__clip=[];
 try{Object.defineProperty(navigator,'clipboard',{value:{writeText:function(t){window.__clip.push(t);return Promise.resolve()}},configurable:true})}catch(e){}
 window.print=function(){window.__printed=(window.__printed||0)+1};
 window.__dl=[];
 var oc=URL.createObjectURL;URL.createObjectURL=function(b){window.__dl.push(b&&b.size);return oc.call(URL,b)};
 try{if(!localStorage.getItem('dpo.v1')&&!localStorage.getItem('dpo.v1.legacy')&&!localStorage.getItem('irriga.idbReady'))localStorage.setItem('dpo.v1',__SEED__)}catch(e){}
})();
""".replace("__SEED__", json.dumps(json.dumps(SEED)))

snaps = {}
STEP = [0]
def tick(pg):
    STEP[0] += 1
    pg.clock.set_fixed_time(datetime.datetime(2026, 12, 8, 10, 0, 0) + datetime.timedelta(seconds=7 * STEP[0]))

def rec(pg, name, fn):
    tick(pg)
    try:
        snaps[name] = fn()
    except Exception as e:
        snaps[name] = 'ERROR: ' + str(e).split('\n')[0][:200]
    try:   # shadow persistence check (only exists in the current app): rebuild the state from the record store and compare
        v = pg.evaluate("window.Irriga && Irriga.shadowVerify ? Irriga.shadowVerify() : null")
        if v is not None: snaps['SHADOW: ' + name] = v
    except Exception as e:
        snaps['SHADOW: ' + name] = 'ERROR: ' + str(e).split('\n')[0][:200]

def go(pg, v):
    pg.evaluate("v=>{var b=document.querySelector('[data-go=\"'+v+'\"]');if(!b)throw new Error('no nav '+v);b.click()}", v)
    pg.wait_for_timeout(120)

def setval(pg, sel, val):
    pg.evaluate("([s,v])=>{var e=document.querySelector(s);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}", [sel, val])
    pg.wait_for_timeout(100)

def strip_profile(st):
    if st and st.get('profile'):
        st['profile'].pop('division', None); st['profile'].pop('sub', None)
    return st

def ls(pg):
    # localStorage backend: what is saved in localStorage. IndexedDB backend: the live state (the database is checked separately, every step)
    if pg.evaluate("!!(window.Irriga && Irriga.boot && Irriga.boot.backend === 'idb')"):
        pg.wait_for_timeout(250)    # let the 100 ms debounced save land; then read the database itself, like reading localStorage
        return json.loads(pg.evaluate("Irriga.boot.store.readAll().then(function(s){return JSON.stringify(Irriga.Persistence.rebuild(s))})"))
    return json.loads(pg.evaluate("localStorage.getItem('dpo.v1')") or 'null')

def html(pg, sel):
    return pg.evaluate("s=>{var e=document.querySelector(s);return e?e.innerHTML:null}", sel)

def text(pg, sel):
    return pg.evaluate("s=>{var e=document.querySelector(s);return e?e.innerText:null}", sel)

def report_view(pg):
    return {'stats': [text(pg, '#' + i) for i in ('sH', 'sW', 'sR', 'sO')], 'info': text(pg, '#info'),
            'list': html(pg, '#list'), 'sheet': html(pg, '#sheet')}

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True)
    ctx.set_default_timeout(4000)
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.clock.set_fixed_time(datetime.datetime(2026, 12, 8, 10, 0, 0))
    pg.route('**/*', lambda r: r.continue_() if 'localhost' in r.request.url else r.abort())
    pg.route('**/exceljs*', lambda r: r.fulfill(status=200, content_type='application/javascript', body=EXCEL_STUB))  # later routes win
    pg.add_init_script(INIT)
    pg.goto(URL); pg.wait_for_timeout(500)
    for k in '1234':
        pg.click('.k[data-k="%s"]' % k)
    pg.wait_for_timeout(500)
    snaps['unlocked'] = pg.evaluate("document.getElementById('gate').classList.contains('hide')")

    # --- DPO report view
    go(pg, 'report')
    rec(pg, 'dpo A p1 2026-10', lambda: report_view(pg))
    pg.select_option('#point', 'p2'); pg.wait_for_timeout(100)
    rec(pg, 'dpo A p2 2026-10', lambda: report_view(pg))
    setval(pg, '#month', '2026-09')
    rec(pg, 'dpo A p2 2026-09', lambda: report_view(pg))
    pg.select_option('#scheme', 'B'); pg.wait_for_timeout(100)
    setval(pg, '#month', '2026-10')
    rec(pg, 'dpo B p3 2026-10', lambda: report_view(pg))
    pg.select_option('#scheme', 'A'); pg.wait_for_timeout(100)
    pg.select_option('#point', 'p1'); pg.wait_for_timeout(100)

    # --- day editing: open day 9, set a run, then off/remove actions
    def edit_day():
        pg.click('[data-open="9"]'); pg.wait_for_timeout(100)
        inputs = pg.evaluate("Array.from(document.querySelectorAll('#list [data-f]')).map(e=>e.dataset.f)")
        setval(pg, '#list [data-f="0.0"]', '06:00')
        setval(pg, '#list [data-f="0.1"]', '08:45')
        setval(pg, '#list [data-f="2.0"]', '16:00')   # skipped slot -> expect validation behaviour
        return {'fields': inputs, 'view': report_view(pg), 'state': ls(pg)['data'].get('p1|2026-10', {}).get('9')}
    rec(pg, 'edit day 9', edit_day)
    def day_actions():
        pg.click('[data-open="3"]'); pg.wait_for_timeout(100)
        pg.click('[data-removeday="3"]'); pg.wait_for_timeout(100)
        s1 = ls(pg)['data']['p1|2026-10']['3']
        pg.click('[data-restore="3"]'); pg.wait_for_timeout(100)
        s2 = ls(pg)['data']['p1|2026-10']['3']
        return {'removed': s1, 'restored': s2, 'view': report_view(pg)}
    rec(pg, 'day remove/restore', day_actions)
    def rm_off():
        pg.click('#rmOff'); pg.wait_for_timeout(100)
        return {'view': report_view(pg), 'month': ls(pg)['data']['p1|2026-10']}
    rec(pg, 'remove off days', rm_off)

    # --- autofill + undo + shuffle
    def autofill():
        setval(pg, '#month', '2026-11')
        out = {'before': report_view(pg)}
        pg.click('#autoBtn'); pg.wait_for_timeout(150)
        out['chips'] = html(pg, '#chips')
        pg.click('input[name=rng][value=all]'); pg.wait_for_timeout(100)
        out['count'] = text(pg, '#autoCount')
        pg.click('#autoGo'); pg.wait_for_timeout(200)
        out['after'] = report_view(pg)
        out['state'] = ls(pg)['data']['p1|2026-11']
        pg.click('#shufBtn'); pg.wait_for_timeout(150)
        out['shuffled'] = ls(pg)['data']['p1|2026-11']
        pg.click('#undoBtn'); pg.wait_for_timeout(150)
        out['undone'] = ls(pg)['data']['p1|2026-11']
        out['undone_view'] = report_view(pg)
        return out
    rec(pg, 'autofill', autofill)

    # --- copy for Excel + xlsx export (all points / one point)
    setval(pg, '#month', '2026-10')
    def copy():
        pg.evaluate("window.__clip=[]"); pg.click('#copyBtn'); pg.wait_for_timeout(150)
        return pg.evaluate("window.__clip")
    rec(pg, 'copy text A p1 2026-10', copy)
    def xl(allpts):
        pg.evaluate("window.__xl.length=0")
        pg.click('input[name=xs][value=%s]' % ('all' if allpts else 'one'))
        pg.click('#xlsxBtn'); pg.wait_for_timeout(400)
        return pg.evaluate("window.__xl")
    rec(pg, 'xlsx one point', lambda: xl(False))
    rec(pg, 'xlsx all points', lambda: xl(True))

    # --- review view and history
    go(pg, 'review')
    def review(s, m):
        pg.select_option('#rvScheme', s); setval(pg, '#rvMonth', m)
        return html(pg, '#rvBody')
    rec(pg, 'review A 2026-10', lambda: review('A', '2026-10'))
    rec(pg, 'review A 2026-09', lambda: review('A', '2026-09'))
    rec(pg, 'review B 2026-10', lambda: review('B', '2026-10'))

    # --- utilisation
    go(pg, 'util')
    def ut(s, m):
        pg.select_option('#utScheme', s); setval(pg, '#utMonth', m)
        return html(pg, '#utBody')
    rec(pg, 'util A 2026-09 (saved)', lambda: ut('A', '2026-09'))
    rec(pg, 'util A 2026-10 (carried)', lambda: ut('A', '2026-10'))
    rec(pg, 'util A 2026-11 (carried)', lambda: ut('A', '2026-11'))
    rec(pg, 'util B 2026-10 (override volume)', lambda: ut('B', '2026-10'))
    rec(pg, 'util B 2026-11 (none)', lambda: ut('B', '2026-11'))
    def ut_edit():
        ut('A', '2026-10')
        setval(pg, '#utBody [data-u="f.0"]', '7.25')
        setval(pg, '#utBody [data-u="r.0"]', '1.5')
        setval(pg, '#utBody [data-u="c.gen"]', '6')
        st = ls(pg)
        return {'saved': st['util'].get('A|2026-10'), 'keys': sorted(st['util'].keys()), 'body': html(pg, '#utBody')}
    rec(pg, 'util edit creates record', ut_edit)
    rec(pg, 'util A 2026-11 (carried after edit)', lambda: ut('A', '2026-11'))
    rec(pg, 'util A 2025-06 (carried from older)', lambda: ut('A', '2025-06'))
    def ut_print():
        pg.click('#utPrint'); pg.wait_for_timeout(200)
        return html(pg, '#usheet')
    rec(pg, 'util print sheet', ut_print)
    def ut_xl():
        pg.evaluate("window.__xl.length=0"); pg.click('#utXlsx'); pg.wait_for_timeout(400)
        return pg.evaluate("window.__xl")
    rec(pg, 'util xlsx', ut_xl)

    # --- settings counts, prune
    go(pg, 'settings')
    rec(pg, 'CHANGED: settings storage panel', lambda: text(pg, '#stBot'))
    go(pg, 'home'); go(pg, 'review')
    def prune():
        before = sorted(ls(pg)['data'].keys()) + sorted(ls(pg)['util'].keys())
        pg.evaluate("document.getElementById('rvPrune').click()"); pg.wait_for_timeout(100); pg.evaluate("document.getElementById('rvPrune').click()"); pg.wait_for_timeout(200)
        st = ls(pg)
        return {'before': before, 'after': sorted(st['data'].keys()) + sorted(st['util'].keys())}
    rec(pg, 'prune old', prune)


    # --- schemes, points, import, forms, organisation names
    go(pg, 'manage')
    rec(pg, 'manage list (after legacy migration)', lambda: {'count': text(pg, '#sCount'), 'list': html(pg, '#sList'), 'schemes': ls(pg)['schemes']})
    def new_scheme():
        pg.click('#newScheme'); pg.wait_for_timeout(100)
        setval(pg, '#eName', '  Gamma Scheme  '); setval(pg, '#eUin', 'UIN-G-003')
        pg.select_option('#eType', 'MDTW'); pg.wait_for_timeout(50)
        setval(pg, '#eCap', '22'); pg.click('input[name=ePw][value=electric]')
        setval(pg, '#mEdit [data-pi="0"] [data-k="pname"]', 'North')
        pg.click('#addPt'); pg.wait_for_timeout(80)
        setval(pg, '#mEdit [data-pi="1"] [data-k="pname"]', 'South')
        pg.click('#eSave'); pg.wait_for_timeout(250)
        st = ls(pg)
        return {'schemes': st['schemes'], 'cur': st['cur'], 'pt': st['pt'], 'say': text(pg, '#mMsg')}
    rec(pg, 'new scheme via editor', new_scheme)
    def clash():
        pg.click('#newScheme'); pg.wait_for_timeout(100)
        setval(pg, '#eName', 'Clash'); setval(pg, '#eUin', 'uin-a-001'); pg.click('#eSave'); pg.wait_for_timeout(100)
        e1 = text(pg, '#eErr')
        setval(pg, '#eUin', ''); setval(pg, '#mEdit [data-pi="0"] [data-k="pname"]', ' '); pg.click('#eSave'); pg.wait_for_timeout(100)
        e2 = text(pg, '#eErr')
        pg.click('#addPt'); setval(pg, '#mEdit [data-pi="0"] [data-k="pname"]', 'Dup'); setval(pg, '#mEdit [data-pi="1"] [data-k="pname"]', 'dup'); pg.click('#eSave'); pg.wait_for_timeout(100)
        e3 = text(pg, '#eErr')
        pg.click('#eCancel'); pg.wait_for_timeout(100)
        return {'uin_clash': e1, 'blank_point': e2, 'dup_point': e3, 'count': len(ls(pg)['schemes'])}
    rec(pg, 'editor validation', clash)
    def edit_scheme():
        pg.click('#sList [data-edit="A"]'); pg.wait_for_timeout(100)
        setval(pg, '#eName', 'Alpha Renamed'); setval(pg, '#eCap', '17')
        pg.click('#addPt'); pg.wait_for_timeout(80); setval(pg, '#mEdit [data-pi="2"] [data-k="pname"]', 'Point 3')
        pg.click('#eSave'); pg.wait_for_timeout(250)
        st = ls(pg); a = [s for s in st['schemes'] if s['id'] == 'A'][0]
        return {'A': a, 'cur': st['cur'], 'pt': st['pt']}
    rec(pg, 'edit scheme A', edit_scheme)
    csv = "\n".join([
        "Scheme name,UIN,Pump type,Power source,Capacity (m3/h),Number of points,Point names",
        "Delta New Scheme,UIN-D-004,LIS,solar,45,2,Alpha;Beta",
        "Beta Solar Scheme,UIN-B-002,,electric,25,,",     # update existing by UIN
        "gamma scheme,,,,,3,",                              # update existing by name
        "Delta New Scheme,,,,,,",                           # repeated row -> skipped
        ",,,,,,",
        "Epsilon,,Weird,magic,abc,x,",
    ])
    def imp():
        pg.evaluate("document.getElementById('impDet').open=true")
        setval(pg, '#impText', csv)
        pg.evaluate("document.getElementById('impPaste').click()"); pg.wait_for_timeout(200)
        prev = html(pg, '#impBox')
        pg.evaluate("document.getElementById('impGo').click()"); pg.wait_for_timeout(250)
        st = ls(pg)
        return {'preview': prev, 'schemes': st['schemes'], 'cur': st['cur'], 'say': text(pg, '#mMsg')}
    rec(pg, 'import schemes (paste)', imp)
    def forms():
        go(pg, 'util'); pg.select_option('#utScheme', 'A'); setval(pg, '#utMonth', '2026-11')
        out = {}
        pg.click('#utCust'); pg.wait_for_timeout(200)
        setval(pg, '#tpName', 'Rabi form'); pg.click('#tpSave'); pg.wait_for_timeout(250)
        st = ls(pg); out['after_new'] = {'tpls': st['utTpls'], 'rec': st['util'].get('A|2026-11')}
        pg.click('#utCust'); pg.wait_for_timeout(200)
        setval(pg, '#tpName', 'Rabi form v2'); pg.click('#tpSave'); pg.wait_for_timeout(250)
        out['after_edit'] = ls(pg)['utTpls']
        return out
    rec(pg, 'custom forms: create, edit', forms)
    def org():
        go(pg, 'util'); pg.select_option('#utScheme', 'A'); setval(pg, '#utMonth', '2026-10')
        setval(pg, '#utBody [data-u="sub"]', 'Edited Sub Division'); setval(pg, '#utBody [data-u="div"]', 'Edited Division')
        pg.click('#utPrint'); pg.wait_for_timeout(200)
        return {'org': ls(pg)['org'], 'sheet': html(pg, '#usheet')}
    rec(pg, 'org names edited in utilisation', org)
    def profile_edit():
        go(pg, 'settings'); go(pg, 'profile')
        pg.wait_for_selector('#pfEdit', state='attached'); pg.evaluate("document.getElementById('pfEdit').click()"); pg.wait_for_selector('#pfAGo', state='attached')
        setval(pg, '#pfAuth', '1234'); pg.wait_for_selector('#pfName', state='attached')   # the PIN box submits itself at 4 digits
        setval(pg, '#pfName', 'Edited Name'); setval(pg, '#pfPhone', '9123456780')
        setval(pg, '#pfDiv', 'Profile Division'); setval(pg, '#pfSub', 'Profile Sub Division')
        pg.evaluate("document.getElementById('pfSave').click()"); pg.wait_for_timeout(300)
        st = ls(pg); pr = dict(st['profile']); pr.pop('hash', None); pr.pop('salt', None); pr.pop('division', None); pr.pop('sub', None)
        go(pg, 'util'); pg.select_option('#utScheme', 'A'); setval(pg, '#utMonth', '2026-10')
        return {'profile': pr, 'org': st['org'], 'util_inputs': pg.evaluate("[document.querySelector('#utBody [data-u=sub]').value, document.querySelector('#utBody [data-u=div]').value]")}
    rec(pg, 'profile edit updates org names', profile_edit)
    go(pg, 'home'); go(pg, 'manage')

    # --- delete a point and a scheme (dropData / util cleanup)
    go(pg, 'home'); go(pg, 'manage')
    def del_scheme():
        pg.click('#sList [data-edit="B"]'); pg.wait_for_timeout(150)
        pg.click('#eDel'); pg.wait_for_timeout(100); pg.click('#eDel'); pg.wait_for_timeout(200)
        st = ls(pg)
        return {'schemes': [s['id'] for s in st['schemes']], 'data': sorted(st['data'].keys()), 'util': sorted(st['util'].keys())}
    rec(pg, 'delete scheme B', del_scheme)
    def del_point():
        pg.click('#sList [data-edit="A"]'); pg.wait_for_timeout(150)
        pg.click('#mEdit [data-rm="1"]'); pg.wait_for_timeout(100)
        pg.click('#eSave'); pg.wait_for_timeout(250)
        st = ls(pg)
        return {'points': [q['id'] for q in st['schemes'][0]['points']], 'data': sorted(st['data'].keys()), 'util': sorted(st['util'].keys())}
    rec(pg, 'remove point p2 from A', del_point)
    go(pg, 'home')
    def delete_current():
        cur = ls(pg)['cur']
        go(pg, 'manage'); pg.click('#sList [data-edit="%s"]' % cur); pg.wait_for_timeout(150)
        pg.evaluate("document.getElementById('eDel').click()"); pg.wait_for_timeout(100)
        pg.evaluate("document.getElementById('eDel').click()"); pg.wait_for_timeout(250)
        after = ls(pg)
        out = {'deleted': cur, 'cur_after': after['cur'], 'schemes': [s['id'] for s in after['schemes']]}
        go(pg, 'home'); go(pg, 'report'); out['report'] = {'scheme_select': html(pg, '#scheme'), 'state_cur': ls(pg)['cur'], 'stats': [text(pg, '#' + i) for i in ('sH', 'sW')]}
        go(pg, 'review'); out['review_select'] = html(pg, '#rvScheme')
        go(pg, 'util'); out['util_select'] = html(pg, '#utScheme')
        return out
    rec(pg, 'delete current scheme -> falls back to first', delete_current)
    go(pg, 'home')

    # --- backup export / restore (S is replaced wholesale)
    go(pg, 'settings')
    def backup():
        with pg.expect_download() as d:
            pg.click('#bkExport')
        path = d.value.path()
        raw = json.load(open(path))
        raw['exported'] = 'X'
        mod = json.loads(json.dumps(raw))
        mod['state']['data'] = {'p1|2026-10': {'1': day(('01:00', '02:00'))}}   # distinctive restored data
        mod['state']['util'] = {}
        open('/tmp/_bk_%d.json' % os.getpid(), 'w').write(json.dumps(mod))
        pg.set_input_files('#bkFile', '/tmp/_bk_%d.json' % os.getpid()); pg.wait_for_timeout(300)
        pg.click('#bkApply'); pg.wait_for_timeout(300)
        st = ls(pg)
        go(pg, 'home'); go(pg, 'report')
        setval(pg, '#month', '2026-10')
        return {'export_keys': sorted(raw['state'].keys()), 'data_keys_in_export': sorted(raw['state']['data'].keys()),
                'after_restore_data': st['data'], 'after_restore_util': st['util'], 'view': report_view(pg)}
    rec(pg, 'backup export+restore', backup)

    snaps['final_state'] = strip_profile(ls(pg))

    # ===== behaviours changed on purpose in Phase 3c (recorded raw; checked by tests/check_changes.py) =====
    def ch_ids():
        # two schemes saved within the same millisecond (clock frozen): the original gives both the same id
        pg.clock.set_fixed_time(datetime.datetime(2026, 12, 8, 23, 0, 0))
        go(pg, 'home'); go(pg, 'manage')
        for nm in ('Twin One', 'Twin Two'):
            pg.click('#newScheme'); pg.wait_for_timeout(80)
            setval(pg, '#eName', nm); setval(pg, '#mEdit [data-pi="0"] [data-k="pname"]', 'Only point'); pg.click('#eSave'); pg.wait_for_timeout(200)
        st = ls(pg); tw = [s for s in st['schemes'] if s['name'].startswith('Twin')]
        return {'scheme_ids': [s['id'] for s in tw], 'point_ids': [s['points'][0]['id'] for s in tw]}
    try: snaps['CHANGED: ids of two schemes saved in the same millisecond'] = ch_ids()
    except Exception as e: snaps['CHANGED: ids of two schemes saved in the same millisecond'] = 'ERROR: ' + str(e).split('\n')[0][:200]
    def ch_forms():
        pg.clock.set_fixed_time(datetime.datetime(2026, 12, 8, 23, 30, 0))
        go(pg, 'util')
        out = {}
        sid = pg.evaluate("document.getElementById('utScheme').options[0].value")
        pg.select_option('#utScheme', sid); setval(pg, '#utMonth', '2026-11')
        pg.click('#utCust'); pg.wait_for_timeout(200)
        setval(pg, '#tpName', 'Delete-test form'); pg.click('#tpSave'); pg.wait_for_timeout(250)
        tid = ls(pg)['utTpls'][-1]['id']
        out['form_id'] = tid
        out['stmt_uses_new_form'] = ls(pg)['util'][sid + '|2026-11']['tpl'] == tid
        # a second saved statement also uses the form
        setval(pg, '#utMonth', '2026-12'); pg.select_option('#utTpl', tid); pg.wait_for_timeout(150)
        out['second_uses_form'] = ls(pg)['util'][sid + '|2026-12']['tpl'] == tid
        def try_delete():
            setval(pg, '#utMonth', '2026-11')
            pg.click('#utCust'); pg.wait_for_timeout(200)
            pg.evaluate("document.getElementById('tpDel').click()"); pg.wait_for_timeout(100)
            pg.evaluate("document.getElementById('tpDel').click()"); pg.wait_for_timeout(250)
            st = ls(pg)
            return {'toast': text(pg, '#toast'), 'form_still_exists': any(x['id'] == tid for x in st['utTpls']),
                    'stmt_form_is_kharif': st['util'][sid + '|2026-11']['tpl'] == 'kharif',
                    'editor_still_open': pg.evaluate("!document.getElementById('vTpl').classList.contains('hide')")}
        out['while_another_statement_uses_it'] = try_delete()
        if out['while_another_statement_uses_it']['editor_still_open']:
            pg.evaluate("document.querySelector('#tpCancel').click()"); pg.wait_for_timeout(150)
        setval(pg, '#utMonth', '2026-12'); pg.select_option('#utTpl', 'kharif'); pg.wait_for_timeout(150)
        out['when_only_this_statement_uses_it'] = try_delete()
        out['form_choices_now'] = pg.evaluate("Array.from(document.getElementById('utTpl').options).map(o=>o.value)") if out['when_only_this_statement_uses_it']['form_still_exists'] is False else 'n/a'
        return out
    try: snaps['CHANGED: delete a custom form'] = ch_forms()
    except Exception as e: snaps['CHANGED: delete a custom form'] = 'ERROR: ' + str(e).split('\n')[0][:200]
    def ch_org():
        go(pg, 'util'); setval(pg, '#utBody [data-u="sub"]', 'Header Sub'); setval(pg, '#utBody [data-u="div"]', 'Header Div')
        go(pg, 'home'); hs = text(pg, '#hSub')
        go(pg, 'settings'); go(pg, 'profile')
        return {'org': ls(pg)['org'], 'home_subtitle': hs, 'profile_page': text(pg, '#pfBody'), 'profile_has_copy': [k for k in ('division', 'sub') if k in ls(pg)['profile']]}
    try: snaps['CHANGED: profile shows the organisation names'] = ch_org()
    except Exception as e: snaps['CHANGED: profile shows the organisation names'] = 'ERROR: ' + str(e).split('\n')[0][:200]
    # IndexedDB backend only: the state loaded again after a page reload must equal the state before it
    try:
        if pg.evaluate("window.Irriga && Irriga.boot ? Irriga.boot.backend : null") == 'idb':
            before = pg.evaluate("Irriga.persist.flushNow().then(function(){var s=JSON.parse(JSON.stringify(Irriga.__state()));Irriga.Migrations.normalizeSchemes(s,{});return Irriga.Persistence.canon(s)})")
            pg.reload(); pg.wait_for_selector('#gate', state='attached'); pg.wait_for_timeout(600)
            after = pg.evaluate("Irriga.Persistence.canon(Irriga.__state())")
            snaps['SHADOW: reload round trip (state read back from IndexedDB)'] = 'ok' if before == after else 'MISMATCH at char %d: before=%r after=%r' % (next((i for i in range(min(len(before), len(after))) if before[i] != after[i]), min(len(before), len(after))), before[max(0, next((i for i in range(min(len(before), len(after))) if before[i] != after[i]), 0) - 40):][:110], after[max(0, next((i for i in range(min(len(before), len(after))) if before[i] != after[i]), 0) - 40):][:110])
            snaps['SHADOW: backend'] = 'ok idb'
    except Exception as e:
        snaps['SHADOW: reload round trip (state read back from IndexedDB)'] = 'ERROR: ' + str(e).split('\n')[0][:200]
    ctx2 = b.new_context(viewport={'width': 390, 'height': 844}); ctx2.set_default_timeout(4000)
    p2 = ctx2.new_page(); e2 = []; p2.on('pageerror', lambda e: e2.append(str(e)))
    p2.clock.set_fixed_time(datetime.datetime(2026, 12, 8, 10, 0, 0))
    p2.route('**/*', lambda r: r.continue_() if 'localhost' in r.request.url else r.abort())
    p2.add_init_script(INIT.replace(json.dumps(json.dumps(SEED)), "null").replace("if(!localStorage.getItem('dpo.v1')&&!localStorage.getItem('dpo.v1.legacy')&&!localStorage.getItem('irriga.idbReady'))localStorage.setItem('dpo.v1',null)", ""))
    p2.goto(URL); p2.wait_for_timeout(500)
    def first_run():
        p2.fill('#gName', 'New User'); p2.fill('#gPhone', '9876501234'); p2.fill('#gDiv', 'Fresh Division'); p2.fill('#gSub', 'Fresh Sub')
        p2.click('#gNext'); p2.wait_for_timeout(150)
        for _ in range(2):
            for k in '4321': p2.click('.k[data-k="%s"]' % k)
            p2.wait_for_timeout(450)
        p2.wait_for_timeout(300); st = ls(p2)
        pr = dict(st['profile']); pr.pop('hash', None); pr.pop('salt', None); pr.pop('division', None); pr.pop('sub', None)
        return {'profile': pr, 'org': st['org'], 'schemes': st['schemes'], 'keys': sorted(st.keys())}
    try: snaps['first-run setup'] = first_run()
    except Exception as e: snaps['first-run setup'] = 'ERROR: ' + str(e).split('\n')[0][:200]
    snaps['page_errors_first_run'] = e2
    snaps['page_errors'] = errs
    b.close()

import re
ID_RE = re.compile(r'(?<![A-Za-z0-9_])(s|p|tpl)(?:\d{13}(?:_\d+)?|_[0-9a-f]{20})(?![A-Za-z0-9_])')
def canon(obj, seen):
    def sub(m):
        if m.group(0) not in seen: seen[m.group(0)] = '<%s%d>' % (m.group(1), 1 + sum(1 for v in seen.values() if v.startswith('<' + m.group(1))))
        return seen[m.group(0)]
    if isinstance(obj, str): return ID_RE.sub(sub, obj)
    if isinstance(obj, list): return [canon(x, seen) for x in obj]
    if isinstance(obj, dict): return {canon(k, seen): canon(v, seen) for k, v in obj.items()}
    return obj
seen = {}
out = {}
for k in snaps:                       # insertion order is deterministic, so numbering is too
    out[k] = snaps[k] if (k.startswith(('CHANGED:', 'SHADOW:')) or os.environ.get('IRRIGA_RAW')) else canon(snaps[k], seen)
json.dump(out, open(OUT, 'w'), indent=1, ensure_ascii=False)
print('steps:', len(snaps), ' errors:', [k for k, v in snaps.items() if isinstance(v, str) and v.startswith('ERROR')], ' pageerrors:', errs)
