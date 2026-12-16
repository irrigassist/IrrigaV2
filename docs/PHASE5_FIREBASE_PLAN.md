# Phase 5 plan: Firebase foundation (accounts, roles, rules)

Roadmap exit condition: **authorised test accounts can sign in and access only permitted test data.** Spark (free) plan only; billing stays off.
Status: plan only. Needs the Firebase project from the owner (docs/OWNER_FIREBASE_CHECKLIST.md). `firebase.json` (Hosting) and a DRAFT, UNTESTED
`firebase/firestore.rules` are in the project; I cannot run the Firebase emulator or reach Firebase from my workspace, so nothing in Phase 5 has been executed yet.

## 1. Decisions this plan rests on (all from the owner)
SA > SO > AEE hierarchy; only the AEE creates staff accounts and assigns points; no self-registration; SA keeps today's screens; SO and AEE get their own
panels; one app, panel chosen by the account's role; JA does not exist; AEE uses laptop and phone; approval needs a connection; DPO = per point, Utilisation =
per scheme (sum of own figures plus extra entries); SA-added schemes need AEE verification.

## 2. Accounts and authorisation
- **Sign-in:** Firebase Authentication, email + password, individual accounts. The signed-in `uid` is the identity.
- **Authorisation never comes from "having an account".** It comes only from `subdivisions/{sd}/staff/{uid}` = `{name, role: SA|SO|AEE, active, email, soUid?}`,
  which only the AEE can write. Someone who signs up on their own (if sign-up is not blocked) has no staff record and so can read and write nothing.
- **Users cannot change their own role** (rules forbid it) and cannot reach another role's panel: the panel is chosen from the staff record read on sign-in, and
  the rules enforce the same limits on the server.
- **Creating staff on the free plan:** there are no Cloud Functions (they need the paid plan), so the server cannot create accounts for the AEE. Options:
  (a) AEE creates each login in the Firebase console (about 15 people, once) and then adds the staff record in the app - simplest, nothing risky in the app;
  (b) the AEE panel creates the login through a second Firebase app instance (so the AEE is not signed out) - convenient, more code.
  Recommendation: (a) for the pilot, (b) later if needed. Password reset by email works either way.
- **Deactivate, never delete:** `active=false` stops access immediately (rules check it on every request) and keeps history.
- **Revoked access and cached data:** a deactivated user can no longer read or sync. What remains on their phone is the data they already downloaded; define a
  "sign-out clears local shared data" rule in Phase 6.

## 3. Firestore layout (v1, under `subdivisions/{sd}` so a later multi-sub-division version needs no restructuring)
| Path | Holds | Who writes |
|---|---|---|
| `staff/{uid}` | name, role, active, email | AEE |
| `schemes/{schemeId}` | master data + `verification {status: verified/pending/returned/rejected, createdBy, verifiedBy, remarks}` | AEE (verified at once); SA creates as `pending` and edits only while pending/returned |
| `schemes/{id}/points/{pointId}` | name, link, co, `assignedSaUid`, `assignedSoUid` | AEE (a creator is provisionally assigned to their own new scheme) |
| `dpo/{pointId_YYYY-MM}` | the point's month: day map, `status`, `rev`, submit/review fields | the point's SA (draft/returned); SO and AEE only change status |
| `utilEntries/{schemeId_YYYY-MM_entryId}` | own figures per point and extra entries (author, note, `forPointId`) | the entry's author only |
| `utilReports/{schemeId_YYYY-MM}` | header values, status, snapshot of totals when submitted | an SA of the scheme; SO and AEE only change status |
| `assignments/{id}`, `auditEvents/{id}` | history, append-only | AEE / system |
Flat collections (not deep sub-collections) keep queries simple: "all months of scheme X" is one query. Local keys in the phone database already match these ids.
Security rules look up the point's assignment with `get()`; each lookup counts as a read, so volume stays small by design (verify on the pricing page).
Open decision: scheme and point MASTER data is readable by every active staff member (an SA must see existing schemes to avoid adding duplicates); RECORDS
(dpo, entries, reports) are visible only to the assigned SA, the responsible SO and the AEE. Confirm this with the owner.

## 4. Status model enforced by the rules
`draft -> submitted (SA) -> so_approved or returned (SO) -> approved or returned (AEE)`; a return goes straight to the SA; approval and return need a connection;
approved records are frozen (a correction is a new revision). Names and edges to be confirmed against the department's procedure (OPEN_QUESTIONS 11).

## 5. Rule tests to write (emulator, step 5.3). Every one must pass before any real staff data
Staff: unknown uid reads nothing; inactive staff read nothing; staff cannot edit their own role; SA/SO cannot create staff; AEE cannot create another AEE; AEE can deactivate.
Schemes: AEE-created scheme verified at once; SA can only create `pending` with own uid; SA cannot verify; SA can edit own pending/returned but not verified; SA cannot delete; SO cannot write.
Points: only the AEE assigns SA/SO; SA cannot reassign themselves.
DPO: SA reads/writes only assigned points; SA cannot write someone else's point; SA cannot edit a `submitted`/`approved` record; SO reads only responsible points; SO cannot edit day data;
SO can only move `submitted`; AEE can only move `so_approved`; nobody can skip a step; nobody can move an approved record; a manipulated client (extra fields, wrong status) is rejected.
Utilisation: an entry can be written only by its author, for a scheme the author works on; extra entry needs a note; a report cannot be approved before the SO step.
Audit: append-only; cannot be changed or deleted. Default: everything not listed is denied.

## 6. Steps
| Step | Work | Needs |
|---|---|---|
| 5.1 | Owner creates the project and 3 test accounts (checklist) | owner |
| 5.2 PARTLY DONE | Firebase SDK behind `js/services/auth-service.js` (loaded only on demand); an "Account (test)" panel in Settings behind `?account=1` that signs in and shows the role from the staff record. Tested against a stand-in, NOT yet against the live project. Still to do: panel switching by role, Hosting deploy | owner: docs/OWNER_STAGE1_STEPS.md |
| 5.3 | Write the real rules + emulator tests (section 5) and make them pass | emulator on a machine with internet (Java + Node) |
| 5.4 | Deploy the rules to the test project; try them by hand with the 3 test accounts | 5.1, 5.3 |
| 5.5 | Exit review: test accounts see only what they should | all |
Things I cannot do from my workspace: create the project, sign in to Firebase, run the emulator, deploy. I can write code and rules and unit-test everything that runs locally.

## 7. Step 5.2 notes (what was built, what is unverified)
- Project `irriga-assist` is configured (js/config/firebase-config.js; public identifiers only). Sub-Division id `duliajan`.
- Roles are accepted only if exactly `SA`, `SO` or `AEE` and `active` is the boolean true. JA, EE, other text, wrong case, missing: no role. A valid login without a staff record gets no role.
- The Firebase SDK (compat 9.23.0, from gstatic) loads only when Settings > Account is used with `?account=1`; normal use never touches it. The service worker caches it after first use.
- Unverified until you try it on the live project: that the SDK URL/version loads, real Firebase error codes, the exact behaviour of "email enumeration protection", and the minimal rules in `firebase/firestore.rules.stage1`.
- Security reminder: the full rules (`firebase/firestore.rules`) stay a draft until step 5.3 tests pass.
