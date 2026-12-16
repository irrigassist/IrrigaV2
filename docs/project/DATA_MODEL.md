# Data Model

## 1. Purpose

This document defines domain concepts and proposed relationships. It is
not a mandate to immediately replace the current JSON structure. During
modularisation, preserve the existing schema exactly.

## 2. Core entities

### Sub-Division

Represents the administrative unit using the initial deployment.

Suggested fields: - `id` - `name` - `divisionId` (reserved for future
expansion) - `createdAt`, `updatedAt`

### User / Staff

Represents an individual staff account.

Suggested fields: - `uid` (Firebase Authentication UID in cloud
version) - `name` - `role` (`SA`, `SO`, `AEE`) - `subdivisionId` -
`active` - `createdAt`, `updatedAt`

Do not use names as unique identifiers. Multiple people may have similar
names.

### Scheme

Represents an irrigation scheme.

Suggested fields: - `id` - `subdivisionId` - official scheme identifiers
and descriptive fields already used by the current app - verification
metadata - `createdAt`, `updatedAt`

Preserve all existing scheme fields. Do not discard legacy attributes
that are used by reports.

### Point

Represents an operational point/site belonging to a scheme.

Suggested fields: - `id` - `schemeId` - `subdivisionId` - existing point
attributes - `assignedSaUid` - `assignedSoUid` - assignment metadata -
`createdAt`, `updatedAt`

A scheme can contain one or multiple points. Each point has one
designated SA for data entry.

### Operational records

Records entered for a point and reporting period, including DPO and
other existing Utilisation Report inputs.

Suggested common metadata: - `id` - `subdivisionId` - `schemeId` -
`pointId` where the record is point-specific - `period` or existing
date/month fields - `createdBy` - `updatedBy` - `createdAt` -
`updatedAt` - `version` or equivalent revision marker

Do not assume every Utilisation input is derived from DPO. The current
app already contains the necessary input fields and logic. Inspect the
source and preserve the real relationships.

### Submission / Review

Suggested fields: - `id` - `subdivisionId` - reference to the relevant
report or record - `status` - `submittedBy`, `submittedAt` -
`reviewedBy`, `reviewedAt` - `remarks` - revision/history information

Use the current app's status vocabulary if it exists.

### Audit event

For important actions: - `id` - `subdivisionId` - `entityType` -
`entityId` - `action` - `actorUid` - `timestamp` - relevant change
summary

Avoid storing unnecessary copies of sensitive data in audit logs.

## 3. Proposed Firestore organisation

One possible layout:

``` text
subdivisions/{subdivisionId}
  staff/{uid}
  schemes/{schemeId}
    points/{pointId}
      records/{recordId}
  assignments/{assignmentId}
  submissions/{submissionId}
  auditEvents/{eventId}
```

Alternative collection layouts may be chosen after inspecting query
patterns and security-rule requirements. Firestore subcollections are
not automatically included in parent reads; design queries deliberately.

## 4. Data relationships

``` text
Sub-Division
   |
   +---- Staff
   |
   +---- Schemes
             |
             +---- Point A ---- SA A
             |             \--- SO assignment
             |
             +---- Point B ---- SA B
                           \--- SO assignment

Point-level records from all relevant points
                 |
                 v
       Scheme + reporting period
                 |
                 v
       Existing Utilisation generator
```

## 5. Consolidated Utilisation Report

For a selected scheme and reporting period: 1. Identify all points
belonging to that scheme. 2. Retrieve all relevant existing input
records for those points and period. 3. Apply the existing report
aggregation and calculation logic. 4. Feed the complete dataset to the
existing Utilisation Report generator. 5. Preserve the current official
output format.

Do not duplicate the aggregation logic in a new cloud-only report
generator. Keep one authoritative calculation path wherever possible.

## 6. Data integrity

-   Use stable IDs and explicit foreign-key-like references.
-   Include `subdivisionId` in relevant documents for future
    multi-subdivision support.
-   Validate that a point belongs to the referenced scheme and
    Sub-Division.
-   Validate that the assigned SA belongs to the same Sub-Division.
-   Keep timestamps in a consistent format.
-   Preserve previous review history.
-   Handle deletion carefully. Prefer archive/soft-delete for important
    operational records.
-   Export/backup data before schema migrations.

## 7. Migration rule

Do not migrate or rename current JSON fields during the modularisation
phase. Before any future migration: - document the existing schema from
source code and sample data; - create a mapping from old fields to new
fields; - test migration on a copy; - compare record counts and key
totals; - retain a rollback path.
