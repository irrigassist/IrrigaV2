"""Real-browser tests of the IndexedDB store. Usage: python3 tests/idb_store_test.py http://localhost:PORT"""
import sys
from playwright.sync_api import sync_playwright
base = sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(base + '/tests/fixtures/idb-test.html'); pg.wait_for_timeout(300)
    res = pg.evaluate("runIdbTests()")
    bad = 0
    for name, r in res['results']:
        print(('  ok   ' if r == 'ok' else '  FAIL ') + name + ('' if r == 'ok' else '\n       ' + r)); bad += r != 'ok'
    print('%d tests, %d failed%s' % (len(res['results']), bad, ('   timing: ' + str(res['timing'])) if res['timing'] else ''))
    if errs: print('page errors:', errs[:3]); bad += 1
    b.close(); sys.exit(1 if bad else 0)
