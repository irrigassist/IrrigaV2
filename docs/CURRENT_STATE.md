# Current state (Phase 0/1 baseline)

Source: uploaded `index.html` (2,622 lines, single file, dated 21 Nov 2026).
`original/index.html` is the untouched copy.

## File structure after mechanical split
| File | Lines | Content |
|---|---|---|
| index.html | 194 | head, markup, SVG defs; links CSS/JS |
| css/base.css | 241 | original first style section (up to the `/* theme */` marker) |
| css/theme.css | 95 | `/* theme */` overrides, toasts, accents (loaded after base) |
| css/print.css | 16 | `@media print` rules |
| js/data/local-store.js | 19 | `Irriga.LocalStore`: the only code that touches localStorage |
| js/data/repositories.js | ~120 | `Irriga.createRepo`: DPO, Utilisation, schemes/points, forms, org names, retention |\n| tools/build_standalone.py -> dist/Irriga-standalone.html | | builds the whole app as ONE file (inlines css/js) for opening from a file manager |
| js/core/ids.js, js/core/policy.js | ~20 | `Irriga.newId` (random ids), `Irriga.Policy` (who may do what) |
| js/features/reports/calc.js | 80 | `Irriga.Calc`: report arithmetic with no UI/storage (monthData, utilVolume, utilModel, totals) |
| js/config/firebase-config.js, js/services/auth-service.js, js/features/account/account-panel.js | ~230 | Phase 5.2: Firebase project config, sign-in service (SDK loaded on demand), and a hidden "Account (test)" panel in Settings (`?account=1`). Does not change any screen. Tested against a stand-in only |
| js/boot.js, js/data/idb-store.js, js/data/migrate.js | ~330 | startup gate, IndexedDB store, and the verified migration from localStorage. IndexedDB is the DEFAULT; `?store=local` forces localStorage |
| js/data/persistence.js, js/data/memory-store.js | ~200 | record-level save (writes only changed records) + in-memory store. Runs only in test "shadow mode"; the app still saves via LocalStore |
| js/data/migrations.js | ~35 | `Irriga.Migrations`: upgrades older saved shapes at startup |
| js/app.js | ~2070 | the app, one IIFE; DPO/Utilisation data and storage now go through the repo |
| js/pwa.js, sw.js, manifest.webmanifest | | PWA shell (SW cache `irriga-v9`) |

CSS load order must stay base -> theme -> print (theme overrides base).
External dependencies: Google Fonts, ExcelJS 4.4.0 (cdnjs). PWA shell added in Step 2: manifest.webmanifest, sw.js (cache `irriga-v1`), js/pwa.js, assets/icons/. Third-party files are cached at runtime after the first online visit; vendoring them locally is still TODO (needs network).

## Storage
`localStorage['dpo.v1']` = JSON of state object `S`. `save()` writes it whole.
`navigator.storage.persist()` is requested.

## Schema (from source; verify against a real backup)
- `schemes[]`: `id, name, type (STW|MDTW|DTW|LIS|Other), cap (m3/h), power (solar|electric), uin, points[]`
- `points[]`: `id, name, link, co`
- `data["<pointId>|YYYY-MM"][day]` = `{t:[[from,to]x3], r (reason), m (remarks), x (removed), a, sg}`
- Volume = run minutes / 60 x scheme `cap`, rounded to 0.1
- Other keys: `cur, pt, month, rv{s,m}, ut{s,m}, util, utTpls, prefs{accent,mode,lock}, org{sub,div}, profile, weather, notes, tasks, bene, recips, sign, signDim, lastBackup`
- Backup file: `{app:'dpo-report', version:1, exported, state}` (profile excluded)
- Defaults: sub-division/division names are hard-coded (Duliajan / Naharkatia).

## JS section map (line numbers in js/app.js)
state, helpers, validation bounds (1-163) | menu + manage schemes (164) | autofill (364) |
export (468) | utilisation (542) | history/retention/backup (705) | import schemes (773) |
profile, PIN, personalisation (906) | feedback (1159) | weather (1179) | notes (1219) |
beneficiaries (1276) | customise form (1393) | ids/location (1443) | send contacts + sending (1458, 1502) |
tasks (1561) | SA signature (1670) | event wiring + init (1739-end)

## Known gaps vs project docs
- PWA shell present; ExcelJS/fonts are only cached after one online visit (vendor them to remove that dependency).
- Roles in profile: SA/SO only. No AEE (JA dropped by owner), no approval workflow, no point->SA/SO assignment, no subdivisionId.
- Utilisation inputs live in `S.util`, keyed by scheme/month; confirm exact shape before Phase 3.
- PIN is a local deterrent only (SHA-256 + salt, 4 digits).
- Empty `chips` change handler in the events section.

## Phase 3 (storage boundary) - status: shared data DONE, device-local data deliberately left
Done. These go only through `Irriga.createRepo` / `Irriga.LocalStore` / `Irriga.Migrations`:
- DPO daily records, Utilisation statements, retention clean-up
- Schemes and their points (list, lookup, add, remove, point lookup), custom Utilisation forms, org names on reports
- Browser storage itself, and the startup upgrade of older saved shapes
`grep -n "S\.data\|S\.util\b\|S\.schemes\|S\.utTpls\|S\.org\b\|localStorage" js/app.js` finds only the line that builds a brand-new empty state.
The repo reads state through a getter, because backup restore and "erase everything" replace the whole state object.

Left on purpose (device-local, not shared in version 1): profile and PIN, preferences, notes, tasks, weather log,
beneficiaries, recipients, signature, last-backup time. They stay as direct `S.*` access until Phase 4 decides where
they live in IndexedDB. Also still direct: the UI selection state (`S.cur`, `S.pt`, `S.month`, `S.rv`, `S.ut`).

Still true after this phase:
- DONE in Phase 4 step 4.0: the report calculators now live in `js/features/reports/calc.js` and take a repository and a clock as
  arguments. `Calc.totals(repo)` fingerprints every DPO and Utilisation figure for any dataset (used later to prove a migration
  changed nothing). Still inline in app.js: display-only maths on the review screen (water in m3 per point/scheme summary,
  chart scaling, autofill elapsed days). They are presentation, not report output, but note the duplicated rounding.
- Records and scheme objects are handed out by reference and edited in place, then `save()` writes the whole state.
  IndexedDB and sync (Phases 4-6) need explicit `put()` calls and change tracking.

Verification: `bash tests/run_all.sh` - 43 unchanged-behaviour UI scenarios identical to the original app, 3 intentionally
changed behaviours asserted, 113 unit tests (37 data layer, 17 calculators, 26 persistence, 16 migration, 17 sign-in) + 15 real-browser IndexedDB store tests + 45 startup/migration/lock/failure checks + 23 account-panel checks, the 43-scenario UI suite on three builds (localStorage, IndexedDB default, single-file), the rebuild-from-database check after every step, and 84 deliberately planted bugs all detected.

## Findings from reading the code (not changed - behaviour preserved)
1. `save()` swallows storage errors (quota full, private mode). The user is never told a save failed.
   `LocalStore.save` now returns true/false, but the app ignores it. Fix when adding sync/save status.
2. Volume rounding differs by screen: DPO uses one decimal (`vol()`), Utilisation uses whole m3 (`utVol()`).
   Confirm this is intended before consolidated reports.
3. `Prune` deletes everything older than 12 months. Must follow DECISIONS.md rule 5 before sync exists.
4. Utilisation silently carries pot/prog/form from the latest earlier statement (`carried`). Keep when consolidating.
5. FIXED (Phase 3c): scheme, point and form ids are now random (see DECISIONS.md 9). The old clock-based ids could repeat.
6. FIXED (Phase 3c): a custom Utilisation form can now be deleted when no other saved statement uses it (DECISIONS.md 10).
7. FIXED (Phase 3c): division / sub-division names have one source (`org`), with an explicit permission point (DECISIONS.md 11).
8. LESSON (found by the owner on a phone): after splitting into files, opening `index.html` alone from a file manager
   (`content://` address) shows an unstyled page. Cause: relative css/js paths cannot resolve. Fixed by the single-file
   build and README.md. The test suite now also runs against the single-file build.
