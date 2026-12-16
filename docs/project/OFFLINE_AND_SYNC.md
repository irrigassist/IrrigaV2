# Offline Operation and Synchronisation

## 1. Offline-first requirement

Offline operation is fundamental to Irriga. Staff must be able to open
the app, access locally available authorised data, enter supported
records and generate reports when internet connectivity is unavailable.

A cloud database must not turn ordinary data entry into an online-only
workflow.

## 2. Intended local/cloud model

-   IndexedDB: local operational database and cache.
-   Firestore: central shared database.
-   Local outbox: durable queue of changes waiting to sync.
-   Service Worker: cache the app shell and required static assets.
-   Sync service: uploads pending changes and downloads authorised
    updates.

The current app may still use JSON/local storage. Do not change it until
the modularised version has passed regression tests and a separate
migration is approved.

## 3. Typical sync cycle

When online: 1. Authenticate the user. 2. Identify the user's
Sub-Division, role and assignments. 3. Read the last successful sync
checkpoint. 4. Fetch only records the user is authorised to access and
records changed since the checkpoint. 5. Apply remote changes to the
local database. 6. Upload queued local changes. 7. Confirm successful
writes and mark those queue items as synced. 8. Store the new
checkpoint. 9. Show sync state and any conflicts/errors.

When offline: - Continue using local data and supported features. -
Queue changes locally. - Clearly indicate that changes are pending
synchronisation. - Never show a pending local change as successfully
uploaded or approved by the server.

## 4. Conflict handling

A conflict can occur when a record is edited on one device while another
device changes it before the first device reconnects.

Use a revision/version strategy: - Store a revision number or equivalent
server revision. - Include the base revision in a queued update. -
Compare it with the latest server revision before applying an update. -
If the record has changed since the base revision, do not silently
overwrite. - Preserve both versions or the pending edit and present a
clear resolution path.

Since one SA is designated for each point, routine data-entry conflicts
should be uncommon. Still, assignment changes, reviews and
administrative edits can conflict.

## 5. Approval actions

Approval and rejection are consequential workflow actions. They must be
auditable and must not be represented as server-confirmed while offline.

If offline approval is permitted by the owner, record it as a pending
action and resolve it on sync. Otherwise, require connectivity for the
final approval action while keeping record entry and viewing offline.
Confirm this business rule before implementation.

## 6. Data access and security

-   Download only the records required by the user's role and
    assignment.
-   Enforce access using Firestore Security Rules.
-   Client-side filters alone are insufficient.
-   Do not trust role values stored only in editable local storage.
-   Revalidate authorisation when synchronising.
-   If a user's assignment is revoked, prevent future cloud access and
    define how already-cached local records are handled.

## 7. Reliability and user feedback

Show clear states such as: - Offline - Online - Pending changes -
Syncing - Synced - Sync failed - Conflict needs attention

Do not use vague success messages. Keep failed queue items for retry and
provide enough diagnostic information to troubleshoot without exposing
secrets.

## 8. Cost-conscious design

Expected usage is modest (approximately 10--15 staff and 3--4 active
days per month), but design efficiently: - Avoid repeated full-database
downloads. - Use checkpoints and targeted queries. - Avoid excessive
polling. - Do not write unchanged documents. - Generate PDFs on the
device where possible. - Avoid cloud file storage unless required. -
Monitor free-tier usage and provider policy changes.
