"""Every UI step must leave the shadow record store equal to the app state. Usage: python3 tests/check_shadow.py current.json"""
import json, sys
d = json.load(open(sys.argv[1])); s = {k: v for k, v in d.items() if k.startswith('SHADOW:')}
bad = {k: v for k, v in s.items() if not str(v).startswith('ok')}
print('%d steps checked, %d mismatched' % (len(s), len(bad)))
for k, v in bad.items(): print('  FAIL', k, '->', v)
last = [v for v in s.values() if 'history: ' in str(v)][-1]
h = json.loads(last.split('history: ')[1])
print('over the whole run: %d batches written, largest batch %d records, records written by store: %s' % (h['batches'], h['largest'], h['putsByStore']))
sys.exit(1 if bad or not s else 0)
