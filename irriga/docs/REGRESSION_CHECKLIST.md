# Regression checklist (run on original/index.html and index.html; results must match)
Serve with `python3 -m http.server`, never file://. Use a copy of a real backup.

Record these from the ORIGINAL first, then compare:
- [ ] One real month, one point: Total run time, Water (m3), Days run, Days off
- [ ] Same month: printed/preview DPO sheet (screenshot or PDF)
- [ ] Same month: exported .xlsx opens, totals equal
- [ ] Scheme with 2+ points: "All points in scheme" export
- [ ] Utilisation statement for that month: every figure + print preview
- [ ] Autofill + Undo on a scratch month
- [ ] Add/edit/delete scheme and point; CSV import preview
- [ ] Backup export -> restore into a clean profile -> totals unchanged
- [ ] Refresh: data persists. PIN lock/unlock works
- [ ] Console: no errors. No horizontal overflow at 360px
- [ ] (After PWA step) installs; opens offline; fonts/ExcelJS work offline

## PWA (Step 2) - tested in headless Chromium only
- [x] manifest valid, 3 icons, SW registers, 12 files cached, offline reload opens app, localStorage kept
- [ ] Install prompt / Add to Home Screen on a real Android phone
- [ ] Offline launch on phone after one online visit; Excel export + fonts work offline
- [ ] Release routine: bump VERSION in sw.js, reload twice to pick up changes

## Automated (tests/)
- [x] bash tests/run_all.sh (37 unit tests pass)
- [x] tests/characterize.py: refactored app identical to original (43 scenarios); 23 planted bugs all detected
- [ ] Still do the manual checks above on a real phone with a real backup
- [ ] By hand on a phone: create a form, use it in two months, try deleting it (blocked with a count), free one month, delete again
- [ ] By hand: change Division in Profile, open a Utilisation statement, confirm the header matches
- [ ] PHONE (Chrome, Android): send dist/Irriga-standalone.html to the phone, open it from the Files app -> styled screens, one at a time
- [ ] PHONE: enter some data, fully close Chrome, open the file again -> is the data still there? (record the answer; it decides whether file-manager use is acceptable)
- [ ] PHONE: open the hosted https version -> "Install app" offered; airplane mode -> opens
- [ ] PHONE (important, default storage changed): open the OLD version, enter real-looking data (a few schemes, a month of DPO, a Utilisation statement), Save backup. Then open this version: data is all there, Settings > Storage says "Device database" and shows the kept old copy
- [ ] PHONE: close Chrome fully, reopen: data still there. Airplane mode: app opens and saves. Fill a month, swipe the app away mid-typing, reopen: nothing lost
- [ ] PHONE: Settings > Save backup, then restore it on another phone or after Clear site data: totals identical
- [ ] PHONE: open Irriga in Chrome and again from the installed icon at the same time: the second shows "Irriga is already open"; close the first, tap Try again: it starts
- [ ] LIVE FIREBASE (owner, docs/OWNER_STAGE1_STEPS.md): AEE, SO and SA test accounts each show the right role; wrong password shows the plain message; an account with no staff record shows role none
