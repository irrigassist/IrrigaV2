# Phase 4 design: local database (IndexedDB)

Status: design approved on the owner's instruction to follow the recommendations (section 11 answered 'yes' to all five).
Steps 4.0 (calculators extracted) and 4.1 (record-level persistence, proven in shadow mode against an in-memory store) are
done. Steps 4.0-4.3 are done: IndexedDB with a verified migration is now the default. Step 4.4 (single-window lock) is also done. Remaining: 4.5 (real-phone test and sign-off).

## 1. Do we need it? (measured, honest answer)

Measured in Chromium with synthetic data shaped like real use (28 days per point-month, 0-3 run slots per day):

| Device / role | Points held | JSON size | Share of the ~5.2 M-character localStorage quota | Save cost on this desktop |
|---|---|---|---|---|
| One SA | 8 points x 12 months | 0.18 MB | ~3% | 2 ms |
| One SO | 32 points x 12 months | 0.72 MB | ~14% | 7 ms |
| AEE, small | 60 points x 12 months | 1.35 MB | ~26% | 14 ms |
| AEE, large | 120 points x 12 months | 2.70 MB | ~52% | 28 ms |

Today `save()` rewrites the whole state on every save. On a low-end phone I would expect 5-10x the desktop cost
(an assumption, NOT measured; test on a real device before relying on it).

Verdict: an SA does not need IndexedDB. SO and AEE devices will, because they will hold sub-division-wide data,
and approval history, audit entries and cached remote copies come on top. localStorage would run out of headroom
and make every keystroke-driven save slow. Doing the switch is justified, but by the shared-data phases, not by
today's single-user data. The strongest argument for doing it NOW: nobody has real data yet (owner confirmed),
so this is the safest moment to change storage. After the pilot starts, every storage change risks real records.

## 2. What changes and what does not

Unchanged: the in-memory state object `S`, every field name and shape, all screens, all report code, the backup file
format. The app keeps working on `S` in memory exactly as now.

Changed: where `S` is loaded from at startup and how it is written back.
- Startup becomes asynchronous (a "boot gate": the page loads the state from the database, then starts the app).
- `save()` stops rewriting everything. It writes only the records that changed, in one database transaction.

## 3. Architecture

```
app.js (unchanged logic)
   | reads/writes S in memory; all shared records via the repository (Phase 3)
   v
Repository  --marks "touched" records-->  Persistence (new)
                                             |  flush(): serialise only touched records + device settings,
                                             |  compare with last stored text, write only what changed
                                             v
                                        IdbStore (new)  --one transaction-->  IndexedDB "irriga"
                                        LocalStore (existing) = fallback when IndexedDB is unavailable
```

Key idea (keeps the 2,000-line app untouched): because Phase 3 routed every DPO, Utilisation, scheme, form and
org access through the repository, the repository knows which records the app *could* have changed since the last
flush (any record it handed out). Flush re-serialises just those, compares with a cached copy, and writes the ones
that really changed. Cost is proportional to the records touched, not to the size of the database.

Safety net, testable: after each test scenario the harness also does a FULL diff of S against the database. If it
finds a change the touched-set missed, some code mutated a record without going through the repository, and the
test fails. This turns "did we miss a mutation site?" into an automated check.

Deletions: the repository already knows (dropPoint, dropScheme, remove, prune). Flush also compares the set of keys
against the cached key set (cheap, no serialising) to catch anything else.

Hook for Phase 6: flush produces a list of changes `[{store, key, op, record}]` and calls registered listeners
INSIDE the same transaction. The sync outbox attaches there later, so "record saved" and "change queued for upload"
are one atomic step. No outbox store is created now (unused code is not added).

## 4. Database schema (IndexedDB name `irriga`, version 1)

Record shapes are exactly today's objects. Wrappers only add the key. No field is renamed or dropped.

| Object store | Key | Value | Maps from today's `S` |
|---|---|---|---|
| `schemes` | `id` | the scheme object including its `points` array | `S.schemes[]` |
| `dpo` | `key` = `pointId|YYYY-MM` | `{key, pointId, month, days: <today's day map>}` | `S.data["p|m"]` |
| `util` (the scheme's Utilisation report) | `key` = `schemeId|YYYY-MM` | `{key, schemeId, month, rec: <today's statement>}` | `S.util["s|m"]` |
| `utilEntries` | `key` = `schemeId|YYYY-MM|entryId` | `{key, schemeId, month, pointId or null, authorUid, kind: 'own'\|'extra', note, f, r, c}`: figures that add up into the scheme's monthly report (decision 27). Own entry id = `own-<pointId>`; extra entries get random ids | new, starts empty |
| `templates` | `id` | the form object | `S.utTpls[]` |
| `device` | `"main"` | everything personal to this phone, as one document: profile, prefs, notes, tasks, weather, beneficiaries, recipients, signature, UI selection (`cur, pt, month, rv, ut`), lastBackup | the remaining `S.*` |
| `meta` | string | `schemaVersion`, `org`, `deviceId`, `migratedFrom`, `migratedAt`, `counts` | `S.org` + bookkeeping |
| `backups` | auto | `{at, reason, json}` pre-migration snapshot (raw old text) | the old `dpo.v1` string |

Indexes: `dpo.pointId`, `dpo.month`, `util.schemeId`, `util.month` (the consolidated report and retention need
"all points of a scheme" and "everything older than a month" without scanning).

Per-record sync metadata (revision, last-synced, conflict flag) goes in a separate `syncmeta` store in Phase 6,
keyed by the same key, so record shapes never change. `org` lives in `meta` because later it comes from the
AEE-managed Sub-Division record, not from the device.

## 5. Migration (old `localStorage["dpo.v1"]` -> IndexedDB)

Runs once, at startup, only if the old key exists and `meta.migratedFrom` is not set.

1. Parse the old text. If it does not parse: stop, keep running on localStorage, show a notice. Never overwrite.
2. Store the raw old text unchanged in `backups` (reason `pre-migration`) and offer a downloadable backup file.
3. Apply the existing startup migrations in memory (legacy scheme shapes, profile/org) to get the canonical `S`.
4. Write every store in ONE readwrite transaction. IndexedDB transactions are all-or-nothing: any error aborts all.
5. Verify: reopen the database, rebuild a state object from it, and require canonical-JSON equality with step 3's
   `S`; also compare record counts per store and, using the existing calculators on both states, total run time and
   volume for every point-month and every Utilisation statement. Any difference = failure.
6. Only after step 5 passes: set `meta.migratedFrom`, `migratedAt`, `counts`; rename `dpo.v1` to `dpo.v1.legacy`
   (not deleted).
7. On any failure in 4-5: delete the half-written database, leave `dpo.v1` untouched, keep running on localStorage
   (`LocalStore` fallback), and tell the user once. The next launch retries.

Legacy copy retention: keep `dpo.v1.legacy` for 30 days after a verified migration, then offer a one-tap
"free space" action. Never delete automatically without the user seeing it.

Rollback (needed if IndexedDB misbehaves in the field): Settings -> Backup writes the CURRENT data in the existing
backup format (`{app:'dpo-report', version:1, state}`), which the pre-IndexedDB build can restore. That works at
any time because `S` has the same shape. So rollback is "export, install previous build, restore", with no data loss
even for work done after migrating.

## 6. Saving (also fixes the "silent save failure" finding)

- `save()` schedules a flush after ~100 ms and flushes immediately on `visibilitychange` (hidden) and `pagehide`,
  because Android may kill a backgrounded tab without warning.
- A flush is one transaction. For consequential records (submissions, approvals later) request
  `durability: "strict"`.
- If a flush fails (quota, aborted, database closed): keep the changes in memory, retry with back-off, and show a
  visible "Not saved - tap to retry / export backup" banner. Today failures are silent.
- `navigator.storage.persist()` stays. Show storage usage in Settings (it already shows counts).
- Residual risk, stated plainly: the last <=100 ms of typing can be lost if the browser is killed in that window.
  Today's synchronous write has no such window. Mitigation: flush on every blur/change event and on hidden.

## 7. Several tabs / windows

Two tabs writing different versions is already a problem today (last whole-blob write wins). With IndexedDB, take a
Web Lock (`navigator.locks`) named `irriga-main` at startup; a second instance shows "Irriga is already open in
another window" and does not write. Fallback if Web Locks is missing: BroadcastChannel notice + reload prompt.

## 8. Fallback when IndexedDB is unavailable

Feature-detect at boot (open a test database). If unavailable or blocked, use the existing `LocalStore` path
exactly as today. Same `Persistence` interface, so no other code cares which backend is active. Settings shows
which backend is in use.

## 9. Test plan

All of today's tests keep running, and the suite becomes parameterised by backend:
1. Whole characterization suite (43 scenarios) against the IndexedDB backend, compared with the same original
   baseline: must be identical.
2. Full-diff invariant after every scenario (section 3 safety net).
3. Migration tests: seed `dpo.v1` with the big test state plus randomly generated states (fuzzed: empty, huge,
   legacy shapes, unicode, missing fields), migrate, require deep equality and equal calculator totals.
4. Failure injection: force an error at the Nth write (quota/abort), kill the page mid-migration, corrupt the old
   JSON, block IndexedDB. Required result each time: old data intact, app opens, user informed, retry works.
5. Persistence: edit, reload, same state; edit, go offline, reload; two tabs; backup export -> restore round trip;
   export from IndexedDB restores into the OLD build (rollback check).
6. Real Android phone, mid-range: save latency with an AEE-sized dataset, kill the app during typing, airplane mode.

## 10. Steps and exit criteria

| Step | Work | Exit criterion |
|---|---|---|
| 4.0 DONE | Move the report calculators (`rvData`, `utVol`, `utModel`, `recFor`) into a module that takes a repository, so totals can be computed on any state | characterization suite still identical; calculators callable from a test with no UI |
| 4.1 DONE | `Persistence` with touched-set tracking and the full-diff safety check, against an in-memory fake store ("shadow mode") | 18 unit tests; after each of 38 UI steps the state rebuilt from the record store equals the app state |
| 4.2 DONE | `IdbStore`, boot gate, feature detection, fallback, save-failure banner. Opt-in only (`?store=idb`); localStorage is still the default | the 43-scenario suite is identical on both backends; 15 real-browser store tests; 17 startup/failure tests |
| 4.3 DONE | Migration, verification, pre-migration backup, legacy retention, rollback export. IndexedDB is now the DEFAULT | 16 migration tests incl. a 300-dataset fuzz with injected corruption; 34 browser checks for startup/migration/failures; 14 planted data-loss bugs all caught |
| 4.4 | Web Lock single-instance, storage usage display | two-tab test passes |
| 4.5 | Real-device test, sign-off | Phase 4 exit: "all existing records survive migration and the app stays offline-capable" |

Each step is its own commit/tag, in the roadmap's rule.

## 11. Decisions needed from the owner

1. Do Phase 4 now, before any real data exists? (Recommended: yes.)
2. Keep the old `dpo.v1.legacy` copy for 30 days, then offer cleanup? (Recommended: yes.)
3. Single-instance lock: show "already open elsewhere" and block the second window? (Recommended: yes.)
4. Keep personal items (profile/PIN, notes, tasks, weather, beneficiaries) in one `device` document? (Recommended:
   yes; they are not shared in version 1.)
5. Accept the ~100 ms save delay with flush-on-blur and flush-on-hide? (Recommended: yes.)

## 12. Not in this phase
Firebase, accounts, rules, sync, outbox, conflict handling, approvals, per-record revisions, changing any report or
field, redesigning any screen.

## 13. Independent work that does not need Phase 4
Phase 5 (Firebase project, email/password sign-in, staff profiles, security rules and their tests) does not depend
on the local database. Only the owner can create the Firebase project and Google account (Spark plan, billing OFF).
Once it exists I can prepare the data layout, rules and emulator-based rule tests in parallel with Phase 4.

## 14. What step 4.1 taught us (changes to the design above)
- **List order needs a position field.** IndexedDB returns records by key, not in list order, so `schemes` and `templates`
  records carry `pos` (their index). Without it the scheme list would reshuffle after a reload. Tested.
- **"No form list" and "empty form list" are different states** in today's data (`utTpls` absent vs `[]`); `meta.hasUtTpls`
  preserves that so a rebuilt state is exactly equal.
- **Duplicate ids are refused.** Two schemes with the same id would silently overwrite each other as records. Flush now fails
  loudly instead. (Only the old clock-based ids could ever collide; there is no existing data.)
- **Measured efficiency** (UI run of 43 scenarios in shadow mode): 51 batches, 86 record writes in total, largest batch 19
  (the first full write). Rewriting the whole state on every save would have been roughly 2,300 record writes.
- **The `device` document is rewritten on every navigation** because it contains the UI selection (`cur`, `pt`, `month`).
  It is small, so this is acceptable; if it ever grows, move the selection to its own record.
- **Safety net proven:** with the persistence deliberately blind to edits, 32 of 38 UI steps fail the rebuild check.

## 15. Update after owner decision 27
The scheme-month Utilisation record keeps today's shape, so migration is unchanged. One new store, `utilEntries`, holds own and extra figures (one record per author per entry) and starts empty. There is no season table.

## 16. What step 4.2 taught us
- **Real bug found by the test suite:** the invisible "not saved" banner still caught taps and blocked buttons near the bottom of the
  screen. Fixed (it only takes taps while shown). The checks that now guard it: the whole UI suite plus a test that its pointer events are off.
- **Test-quality bugs found by mutation checks (not app bugs):** the first "aborted write" test only covered the immediate-error path, not an
  abort reported later (storage full); added. A back-off test that failed every run made a mutation look "detected"; rewritten deterministically.
  A failing test could leave a retry timer running forever; tests now clean up and exit.
- **Reading state in tests:** on the IndexedDB backend the suite reads what is actually saved in the database, like it reads localStorage
  for the other backend. After a reload the app's startup normaliser adds missing `link`/`co` fields to points created in the editor
  (it does the same on localStorage); the reload check compares against the normalised state.
- **Not done in 4.2 on purpose:** no verification of the legacy import, no backup, no rollback export, no single-window lock, localStorage
  still the default. Those are 4.3 and 4.4. The first-run import in 4.2 copies the old data into the database but leaves the old copy untouched.
- **Measured (desktop Chromium):** AEE-sized data (60 points x 12 months, 720 records) writes in ~100-150 ms and reads in ~80-90 ms.

## 17. What step 4.3 delivered, and what it changed in the plan above
- **Default is now IndexedDB.** `?store=local` (or localStorage key `irriga.store=local`) forces the old storage.
- **Migration order (js/data/migrate.js):** parse -> raw backup stored inside the database and read back -> ONE all-or-nothing write of every
  record -> reopen the database and require identical data, identical counts and identical report totals -> write the "verified" mark ->
  only then rename `dpo.v1` to `dpo.v1.legacy` (kept, never deleted). Any failure deletes the half-built database and leaves the old data as it was.
- **New rule (not in section 5): if the database cannot be opened AFTER a device has moved over, the app refuses to start** and says so. Falling back to
  localStorage there would show an empty app (the old key was renamed) and invite new data on top of nothing. A device that never moved over still falls back.
- **Interrupted migration:** a database without the "verified" mark, next to old data, is treated as a half-finished attempt and redone from the old data.
  The app never starts on an unmarked database, so the old data is still the truth.
- **Unreadable or schemeless old data** is left untouched and the app starts fresh on the database, with a note in Settings.
- **Settings > Storage** now shows where data is saved, when it was moved, the kept old copy, and (after 30 days) a "Delete old copy" button.
  Rollback = Settings > Save backup (old format) on any build.
- **Report-totals check is redundant by construction** (identical data gives identical totals). It stays as an end-to-end sanity check, but a crash
  in the report code on some odd old record does not block the migration; the exact data comparison is what proves the copy.
- **Real bugs found by tests while building this:** the delete-old-copy button was wired into the wrong screen's click handler; a shared temp file in the test
  harness let parallel runs restore each other's backups (test-only).
- **Still open:** 4.4 single-window lock; 4.5 real-phone test (a mid-range Android phone: install, airplane mode, kill the app while typing, AEE-sized data).
  Because the default changed, the phone test now matters more.

## 18. What step 4.4 delivered
- One window at a time, for both storage backends: the page holds the Web Lock `irriga-main` while open. A second window or the installed app next to a browser tab
  shows "Irriga is already open" and does not start. Short retries (up to about 2 s) stop a quick reload being mistaken for a second window.
- The lock never blocks the user when it cannot work: no Web Locks in the browser, or the lock API failing or throwing, means the app starts normally.
- Found by mutation testing: the retry was untested because headless reloads never reproduce the race; a deterministic test now holds the lock for 700 ms while the app opens.
