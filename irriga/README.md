# Irriga - how to open the app

The app is now split into folders (css/, js/, assets/). That is good for development but means **`index.html` only works
when it is opened together with those folders over a web address**. Opening just `index.html` from a file manager gives
an unstyled page (this is what the `content://...` screenshot showed). Pick one of these:

## 1. Quick: one file that opens anywhere  (`dist/Irriga-standalone.html`)
Everything is inside this single file. Send it to a phone (WhatsApp, email, USB), open it in Chrome.
- Works with no other files and no internet, except fonts and the Excel exporter, which are fetched online the first time.
- No "Install app" and no offline launch (browsers only allow that over https).
- Chrome may treat a file opened from a file manager as a temporary place, so **saved data is less dependable here**. Use
  Settings -> Backup regularly. Data saved this way does not move automatically to a hosted version: Backup there, Restore here.
- Rebuild it after any code change: `python3 tools/build_standalone.py`

## 2. Recommended: put the folder on a free https host
Needed for install-to-home-screen, offline launch and dependable storage. Upload the whole project folder (not just index.html).
Examples: GitHub Pages (repo Settings -> Pages -> deploy from the main branch, root folder), Netlify drag-and-drop, or Firebase
Hosting (already the plan for Phase 5). Note: GitHub Pages sites from free accounts are public.
After you publish a new version, change `VERSION` in `sw.js` so phones pick it up (open the app twice).

## 3. Developers: run locally
`python3 -m http.server 8000` in this folder, then open http://localhost:8000
(never double-click index.html: `file://` and `content://` cannot load the css/js folders reliably).

## Tests
`bash tests/run_all.sh` (see tests/README.md). It also checks that the single-file build behaves identically.

## Where the data is saved (since Phase 4.3)
By default Irriga saves in the browser's own database (IndexedDB). The first time this version opens on a phone that already has data from the old
version, it copies the data across, checks the copy is exact, and only then renames the old copy (`dpo.v1.legacy`, kept 30 days). If anything fails,
nothing is changed and the app keeps using the old storage. Settings > Storage shows what is in use. To force the old storage: add `?store=local` to the address.
