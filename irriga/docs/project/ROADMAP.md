# Development Roadmap

This roadmap separates stabilisation from the future multi-user
migration.

## Phase 0: Project recovery and baseline

-   Confirm the original working version is backed up.
-   Confirm the current project folder and Git repository.
-   Identify the deployed version and the local working version.
-   Record the current file structure.
-   Preserve a sample data backup for regression testing.

**Exit condition:** a known-good rollback point exists.

## Phase 1: Modularisation

-   Inspect what Antigravity has already changed.
-   Complete separation of HTML, CSS and JavaScript into logical files.
-   Keep vanilla JavaScript.
-   Keep the current data storage and schema.
-   Verify paths, module loading, manifest and service worker.
-   Avoid feature work during this phase.

**Exit condition:** app loads over local HTTP and behaves like the
original.

## Phase 2: Regression testing

Test: - Navigation and forms. - Scheme and point management. - Local
data persistence after refresh. - DPO entry and report generation. -
Utilisation inputs, calculations and report generation. - Existing
validation and date/month behaviour. - PWA installation and offline
launch. - Offline record entry and later local retrieval.

**Exit condition:** no known regression against the original app.

## Phase 3: Prepare clean application boundaries

-   Separate UI, business logic and storage access where useful.
-   Create repository interfaces around current local storage.
-   Keep report generation independent from storage implementation.
-   Add tests or repeatable manual test cases for critical calculations.
-   Do not change data format without approval.

**Exit condition:** storage can later be replaced without rewriting
report logic.

## Phase 4: Local IndexedDB migration

-   Design schema based on actual existing data.
-   Build a migration from current JSON storage.
-   Back up before migration.
-   Test on copied data.
-   Compare counts, relationships and calculated totals.
-   Keep export and recovery capability.

**Exit condition:** all existing records survive migration and app
remains offline-capable.

## Phase 5: Firebase foundation

-   Create Firebase project on Spark plan.
-   Configure Hosting.
-   Configure email/password Authentication.
-   Create staff profiles and role mapping.
-   Design Firestore structure and indexes.
-   Write and test security rules before real staff data is used.
-   Do not enable billing without explicit approval.

**Exit condition:** authorised test accounts can sign in and access only
permitted test data.

## Phase 6: Shared data and sync

-   Implement local outbox.
-   Implement authorised pull and push.
-   Add sync checkpoints.
-   Add retry and conflict handling.
-   Add visible sync status.
-   Test offline edits and reconnect scenarios.

**Exit condition:** multiple test users can safely share records without
losing offline work.

## Phase 7: Consolidated reports and workflow

-   Connect existing report generator to the complete authorised scheme
    dataset.
-   Preserve calculations and official output.
-   Test schemes whose points are assigned to different SAs.
-   Validate SO and AEE workflow and permissions.

**Exit condition:** consolidated Utilisation Report correctly includes
all relevant points and approval history is reliable.

## Phase 8: Controlled pilot

-   Pilot with a small number of staff.
-   Train users and collect issues.
-   Test backups and recovery.
-   Verify access revocation and device replacement scenarios.
-   Expand to the full Sub-Division only after sign-off.

## Change control

Do not start the next phase until the current phase's exit condition is
met. Keep each phase in a separate Git commit or clearly tagged backup.
