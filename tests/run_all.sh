#!/usr/bin/env bash
# Runs every automated check. Needs: node 18+, python3 + playwright (chromium). Usage: bash tests/run_all.sh
set -e
cd "$(dirname "$0")/.."
PORT=${PORT:-8125}
python3 -m http.server "$PORT" >/dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1
U="http://localhost:$PORT"
echo "== unit tests =="; for t in repo calc persistence migrate auth; do timeout 60 node tests/$t.test.js | tail -1; done
python3 tools/build_standalone.py >/dev/null
# current = localStorage backend (?store=local); idb = the DEFAULT (runs the real verified migration of the test data first); standalone = single file, default backend
# the four slow UI runs are independent: run them side by side
python3 tests/characterize.py "$U/original/index.html"            /tmp/irriga_baseline.json   >/tmp/irriga_l1.log 2>&1 &
python3 tests/characterize.py "$U/index.html?store=local"          /tmp/irriga_current.json    >/tmp/irriga_l2.log 2>&1 &
python3 tests/characterize.py "$U/dist/Irriga-standalone.html"     /tmp/irriga_standalone.json >/tmp/irriga_l3.log 2>&1 &
python3 tests/characterize.py "$U/index.html"                      /tmp/irriga_idb.json        >/tmp/irriga_l4.log 2>&1 &
wait %2 %3 %4 %5 %6 2>/dev/null || true
for i in 1 2 3 4; do tail -1 /tmp/irriga_l$i.log; done
for v in current standalone idb; do
  echo "== $v: same behaviour as the original app =="; python3 tests/compare.py /tmp/irriga_baseline.json /tmp/irriga_$v.json
  echo "   intentional changes:"; python3 tests/check_changes.py /tmp/irriga_$v.json | tail -1
  echo "   state rebuilt from the record store after every step:"; python3 tests/check_shadow.py /tmp/irriga_$v.json | sed -n 1p
done
echo "== IndexedDB store (real browser) =="; python3 tests/idb_store_test.py "$U" | tail -1
echo "== startup, migration, failures, failed-save banner, flush on hide =="; python3 tests/boot_test.py "$U" | tail -1
echo "== account panel (Firebase stand-in) =="; python3 tests/account_test.py "$U" | tail -1
