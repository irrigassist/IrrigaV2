# Testing and Acceptance Checklist

## 1. Baseline protection

-   [ ] Original working `index.html` and related files are backed up.
-   [ ] Existing data is exported/backed up.
-   [ ] Current repository structure is documented.
-   [ ] A known-good Git commit or backup exists.

## 2. Local HTTP testing

Run the project through a local HTTP server, not by opening `index.html`
directly with `file://`.

-   [ ] App loads without a blank screen.
-   [ ] No missing CSS, JavaScript, icon or image assets.
-   [ ] No JavaScript errors in the browser console.
-   [ ] Navigation works.
-   [ ] Browser back behaviour is sensible and does not unexpectedly
    discard work.
-   [ ] No unexpected horizontal overflow on mobile.

## 3. Data and forms

-   [ ] Existing records load.
-   [ ] Create/edit/view flows work.
-   [ ] Data persists after refresh.
-   [ ] Scheme-to-point relationships remain intact.
-   [ ] Existing validation and required fields work.
-   [ ] Date/month selection behaves as before.
-   [ ] Export/backup works if supported by the existing app.

## 4. DPO regression

-   [ ] Select scheme and point.
-   [ ] Enter operating times.
-   [ ] Up to three daily operating slots work.
-   [ ] Monthly data is retained correctly.
-   [ ] Calculations match the original app.
-   [ ] Generated DPO output matches the existing official format.
-   [ ] Empty days and partial entries behave correctly.

## 5. Utilisation Report regression

-   [ ] All existing input fields remain available.
-   [ ] Existing water-supply volume calculations remain unchanged.
-   [ ] Freshly irrigated area is correct.
-   [ ] Re-irrigated area is correct.
-   [ ] Crop information is retained.
-   [ ] Scheme-level report output matches the existing official format.
-   [ ] No input or calculation has been silently replaced with sample
    data.

## 6. PWA and offline checks

-   [ ] Manifest loads and is valid.
-   [ ] Icons load.
-   [ ] Service worker registers successfully.
-   [ ] App can be installed where browser/platform criteria are met.
-   [ ] App shell opens offline after an initial online visit.
-   [ ] Local data remains available offline.
-   [ ] Offline edits persist after closing and reopening the app.
-   [ ] Reconnecting does not duplicate or erase local records.

## 7. Future multi-user acceptance

These tests apply only after Firebase and sync are implemented.

-   [ ] Each staff member has an individual account.
-   [ ] SA can edit only assigned point records.
-   [ ] AEE alone can assign points to SAs and SOs.
-   [ ] SO sees and reviews only records within assigned responsibility.
-   [ ] No JA role exists in the app, rules or UI.
-   [ ] AEE can view relevant Sub-Division records.
-   [ ] Firestore rules reject unauthorised requests even if the client
    is manipulated.
-   [ ] Changes made offline upload after reconnection.
-   [ ] Remote changes download to authorised users.
-   [ ] Concurrent edits are detected rather than silently overwritten.
-   [ ] Approval history and remarks are retained.
-   [ ] Consolidated Utilisation Report includes records from all
    relevant points and SAs.

## 8. Release decision

Do not call a phase complete based only on a successful app launch.
Critical DPO, Utilisation, data persistence and offline tests must pass.
Record untested cases honestly.
