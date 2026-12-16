# Tests

Quickest: `bash tests/run_all.sh` runs everything below with its own web server.

Run from the project root. Needs Python 3 + Playwright (Chromium) and Node 18+.

```
python3 -m http.server 8125 &                       # serve over HTTP, never file://

# 1. Fast unit tests for the data layer (no browser)
node tests/repo.test.js

# 2. Characterization test: record what the ORIGINAL app does, then compare any new version
python3 tests/characterize.py http://localhost:8125/original/index.html /tmp/baseline.json
python3 tests/characterize.py http://localhost:8125/index.html          /tmp/current.json
cmp /tmp/baseline.json /tmp/current.json && echo IDENTICAL
```

The characterization test seeds two schemes (a 2-point electric scheme and a solar scheme), months from
2025-02 to 2026-11 including one exactly on the 12-month retention boundary, saved and carried-over
Utilisation statements, then drives the real UI with a frozen date (8 Dec 2026) and a seeded
Math.random. It records: DPO views and totals, printed sheet HTML, day editing/removal, autofill + shuffle
+ undo, copy-for-Excel text, every call the Excel exporter makes (ExcelJS is replaced by a recording stub,
so .xlsx *contents* are compared as a call log, not as a file), review/history pages, all Utilisation
views and edits, print sheet, prune, backup export + restore, startup migration of two legacy scheme shapes, scheme
editor and its validation, CSV import, custom forms, org names, profile edit, a first-run setup in a clean browser,
scheme and point deletion, fallback when the current scheme is deleted, and the final stored state (43 steps).

Mutation check (Phase 3): 13 deliberate bugs in the repository and migration code were each detected. Three gaps in
the first version of the test (boundary month, delete-before-restore, first-scheme fallback) were found this way and fixed.
When you change report or storage code, run both tests before committing.

Not covered: real Excel file layout, real printing/PDF, PIN lock rules, notes/tasks/beneficiaries/weather
screens, the send-to-officials sheet, and anything on a real phone.

## Files
- `characterize.py` - drives the UI and records what the app produces (ids are normalised so clock-based and random ids compare equal; the clock advances between steps).
- `compare.py` - original vs current; steps named `CHANGED:` are skipped.
- `check_changes.py` - asserts the behaviours changed on purpose (random ids, deletable forms, one source for division names). It FAILS on the original, which documents what was wrong.
- `repo.test.js` - unit tests for ids, policy, repository, migrations.
- `persistence.test.js` - record-level save: only changed records written, deletions, ordering, failure and retry, stale-reference detection.
- `check_shadow.py` - after every UI step the state rebuilt from the shadow record store must equal the app state.
- `idb_store_test.py` + `fixtures/idb*.js` - the real IndexedDB store in Chromium (atomic writes, reopen, priming, failure, AEE-sized data).
- `migrate.test.js` - the verified migration: failure injection, corruption detection, 300-dataset fuzz.
- `boot_test.py` - startup and migration in Chromium: default backend, first/second start, interrupted attempt, injected failures, database failing after the move, unreadable old data, Settings rows, failed-save banner, saving on hide/close.
- `auth.test.js` + `fixtures/mock-firebase.js` - sign-in service against a stand-in for Firebase (roles, no-record, inactive, JA/EE refused, error messages). The stand-in is not Firebase.
- `account_test.py` - the Account (test) panel in Settings: three roles, wrong password, no access record, Enter key, SDK loaded only on demand, SDK failing to load.
- `calc.test.js` - calculator tests with no browser; includes numbers pinned to what the original app displayed. `fixtures/seed_state.json` is the shared test data.

## Mutation checks done so far
84 planted bugs across the data layer, ids, form deletion, policy, organisation names and the calculators: all detected.
One gap was found this way and closed: the first rounding test could not tell round from ceil.
