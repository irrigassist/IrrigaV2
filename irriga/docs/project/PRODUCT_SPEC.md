# Product Specification

## 1. Product identity

**Name:** Irriga\
**Product type:** Offline-first Progressive Web App for irrigation
Sub-Division administration and reporting.

Irriga supports staff who maintain irrigation scheme and point records,
prepare monthly operational reports, and route those reports through an
internal review and approval process.

## 2. Problem being solved

The existing app works locally for an individual staff member. However,
operational data entered by different Section Assistants remains
isolated on their devices. A scheme may contain multiple points, each
maintained by a different SA. This prevents a single device from
automatically accessing all point-level information needed for a
consolidated scheme-level Utilisation Report.

The future shared system must let authorised staff access the relevant
records across the Sub-Division while preserving offline data entry.

## 3. Initial deployment scope

-   One Irrigation Sub-Division.
-   Approximately 10--15 staff accounts.
-   Multiple Section Assistants (SA).
-   Multiple Sectional Officers (SO).
-   One Assistant Executive Engineer (AEE/SDO) account.
-   EE/division-level workflows are excluded from version 1.
-   Architecture should not prevent a later expansion to multiple
    Sub-Divisions within one Division.

## 4. Main functional areas

### Scheme and point management

-   Maintain irrigation schemes.
-   Maintain the operational points belonging to each scheme.
-   A scheme can have one point or multiple points.
-   Different points of one scheme may be assigned to different SAs.
-   Each point has one designated SA responsible for operational data
    entry.
-   AEE verifies scheme information and controls official staff
    assignments.

### Daily Pump Operation (DPO) Report

-   Monthly report.
-   Organised by scheme and point.
-   Supports up to three operating time slots per day, represented as
    start and end times.
-   Existing DPO data-entry workflow, calculations and report output
    must be preserved.

### Utilisation Report

-   Scheme-level monthly report for submission to the Chief Engineer's
    office.
-   Includes monthly water-supply volume, freshly irrigated area,
    re-irrigated area and crop information, as applicable in the
    existing app.
-   Existing app already contains the required inputs and
    report-generation logic.
-   Future multi-user version must gather the relevant point-level
    records from all authorised SAs for the selected scheme and
    reporting period.
-   Do not rebuild the report generator. Adapt its data source so it can
    consume the complete shared dataset.

### Review and approval

-   Reports move through the configured internal workflow.
-   SO reviews and approves or returns records with correction remarks.
-   AEE administers the Sub-Division and performs the Sub-Division-level
    review/approval defined for the app.

## 5. Non-functional requirements

-   Offline-first operation.
-   Installable PWA.
-   Local persistence when there is no internet.
-   Reliable synchronisation when connectivity returns.
-   Role-based and point-level access control.
-   Audit trail for important edits and approvals.
-   Responsive interface suitable for Android phones and desktop
    browsers.
-   Low data usage and efficient cloud reads/writes.
-   No-cost operation using free tiers only, subject to provider limits.
-   Existing data must remain recoverable during upgrades.

## 6. Explicit non-goals for version 1

-   Division-wide or multi-division administration.
-   EE login and EE approval workflow.
-   Paid hosting or paid database services.
-   Paid SMS authentication.
-   Replacing the existing reporting formats.
-   Rewriting the frontend in a framework.
-   Adding features that are not required for the Sub-Division workflow.

## 7. Usage assumptions

The app is expected to be used by roughly 10--15 staff, with
concentrated activity around 3--4 days per month. Design for efficient
reads and writes rather than continuous high-frequency live updates.
