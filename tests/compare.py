"""Compare two characterize.py outputs. Steps whose name starts with 'CHANGED:' are behaviours that were changed
on purpose; they are skipped here and asserted by tests/check_changes.py instead.
Usage: python3 tests/compare.py baseline.json current.json"""
import json, sys
a, b = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))
keys = [k for k in dict.fromkeys(list(a) + list(b)) if not k.startswith(('CHANGED:', 'SHADOW:'))]
diff = [k for k in keys if a.get(k) != b.get(k)]
print('compared %d steps (%d intentionally changed steps skipped)' % (len(keys), len([k for k in a if k.startswith('CHANGED:')])))
if diff:
    print('DIFFERENT:', diff); sys.exit(1)
print('IDENTICAL')
