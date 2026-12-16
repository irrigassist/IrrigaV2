# Architecture

## 1. Architecture strategy

Evolve the working local PWA in controlled stages. Do not combine code
modularisation, storage migration, authentication and cloud
synchronisation into one large change.

## 2. Current architecture (verify against source)

Known baseline: - Plain HTML, CSS and vanilla JavaScript. - Originally
contained in a single `index.html`. - Local JSON-based data storage. -
Offline-capable PWA behaviour. - Existing DPO and Utilisation Report
features.

The current repository may already have been partially modularised.
Inspect it and document the actual file structure before editing.

## 3. Intended target architecture

``` text
Android / Desktop Browser
          |
          v
     Irriga PWA
  HTML + CSS + Vanilla JS
          |
          v
 Application Services
  - Authentication
  - Role / permission checks
  - Scheme and point services
  - DPO and Utilisation services
  - Approval workflow
  - Synchronisation engine
          |
          +----------------------+
          |                      |
          v                      v
   Local IndexedDB         Firebase services
   - cached reference      - Authentication
     data                  - Cloud Firestore
   - operational records   - Hosting
   - pending changes
   - sync metadata
```

## 4. Proposed technology choices

  -----------------------------------------------------------------------
  Layer                   Proposed technology     Notes
  ----------------------- ----------------------- -----------------------
  UI                      Existing HTML/CSS       Preserve current
                                                  interface

  Application logic       Vanilla JavaScript      No framework required

  Local database          IndexedDB               Target for robust
                                                  offline storage

  Authentication          Firebase Authentication Email/password,
                                                  individual accounts

  Shared database         Cloud Firestore         Central authorised
                                                  records

  Hosting                 Firebase Hosting        Spark free plan
                                                  initially

  Offline app shell       Service Worker          Cache app assets and
                                                  fallback

  Sync                    Custom JavaScript sync  Local queue and
                          service                 controlled
                                                  reconciliation
  -----------------------------------------------------------------------

Provider pricing and quotas can change. Verify current Firebase terms
before deployment. Never enable billing without explicit approval.

## 5. Staged migration

### Stage A: Stabilise current app

-   Complete or audit modularisation.
-   Keep current local JSON storage.
-   Test all existing features.
-   Confirm offline and PWA behaviour.

### Stage B: Prepare application boundaries

Separate UI rendering from domain logic and persistence where practical.
Introduce clear service interfaces while retaining the existing storage
implementation. Do not alter report calculations.

### Stage C: Local database upgrade

If needed, migrate local JSON data to IndexedDB with a tested,
reversible migration. Keep export/backup capability. Do not delete old
data until migration is verified.

### Stage D: Authentication and cloud data

Add Firebase Authentication and Firestore. Create user profiles and role
assignments. Enforce permissions using Firestore Security Rules.

### Stage E: Offline synchronisation

Add a durable local change queue, pull authorised shared records, upload
pending changes and detect conflicts. Keep report generation available
offline using locally available data.

### Stage F: Pilot

Test with a small group of staff before wider Sub-Division use. Validate
permissions, sync, report consolidation, backups and recovery.

## 6. Architectural rules

-   Keep business rules in reusable JavaScript functions, not duplicated
    across UI handlers.
-   Keep report generation independent of whether data came from local
    storage or Firestore.
-   Use a repository/data-access layer so the report generator requests
    records through a stable interface.
-   Keep cloud access behind service modules.
-   Do not let UI components write arbitrary Firestore documents.
-   Include `subdivisionId` on relevant records to support future
    expansion.
-   Use stable IDs. Do not use display names as database identifiers.
-   Keep audit metadata for important changes.
-   Do not make online connectivity a prerequisite for routine data
    entry or local report generation.

## 7. Suggested modular file structure

This is a possible destination, not a mandate to rename files
immediately. Adapt to the current repository and move code
incrementally.

``` text
ir riga/
├── index.html
├── manifest.webmanifest
├── sw.js
├── assets/
│   ├── icons/
│   └── images/
├── css/
│   ├── main.css
│   ├── layout.css
│   ├── components.css
│   └── themes.css
├── js/
│   ├── app.js
│   ├── config/
│   │   └── constants.js
│   ├── core/
│   │   ├── navigation.js
│   │   ├── state.js
│   │   └── validation.js
│   ├── data/
│   │   ├── local-store.js
│   │   └── repositories.js
│   ├── features/
│   │   ├── schemes/
│   │   ├── points/
│   │   ├── dpo/
│   │   ├── utilisation/
│   │   └── approvals/
│   ├── services/
│   │   ├── auth-service.js
│   │   ├── sync-service.js
│   │   └── audit-service.js
│   └── utils/
└── docs/
```

Do not create empty modules just to match this diagram. Choose
boundaries based on actual code.
