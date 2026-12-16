# Roles and Workflows

## 1. Organisational hierarchy

Initial scope is one Sub-Division.

-   A Division may contain two or three Sub-Divisions.
-   An AEE (also referred to as SDO in this project context) runs a
    Sub-Division.
-   An EE runs a Division.
-   Each Sub-Division has its own schemes and staff.
-   Version 1 implements only one Sub-Division and does not include
    EE-level workflow.

## 2. Roles

### Section Assistant (SA)

-   Multiple SAs may exist.
-   Enters operational data for the point(s) assigned to them.
-   Each point has one designated SA responsible for data entry.
-   Can view relevant scheme/point information needed for their duties.
-   Cannot assign points to themselves or other staff.

### Sectional Officer (SO)

-   Multiple SOs may exist.
-   Reviews records/reports within their assigned responsibility.
-   Can approve or return work with correction remarks, according to the
    existing workflow.
-   May be responsible for multiple points and/or SAs, as configured by
    AEE.
-   Cannot perform AEE-only point assignment.

### Assistant Executive Engineer (AEE / SDO)

-   One AEE account in the initial scope.
-   Administers the Sub-Division.
-   Can add/import schemes and verify scheme information entered by
    other staff.
-   Manages staff and assignments.
-   Is the only role authorised to assign a point to an SA and SO.
-   Can view Sub-Division-wide records and perform the
    Sub-Division-level review/approval.

### Executive Engineer (EE)

-   Not included in version 1.
-   Future Division-level role only.
-   Do not implement EE screens, permissions or approval steps unless
    separately requested.

## 3. Assignment rules

-   A scheme contains one or more points.
-   Each point has one designated SA for operational data entry.
-   A point may be associated with a responsible SO.
-   AEE controls the official SA and SO assignment.
-   Assignment changes should be recorded with actor and timestamp.
-   Do not infer assignments from a staff member's name or from the
    scheme name.

## 4. Report workflow

The intended review chain is:

``` text
SA prepares / submits record
          |
          v
SO reviews
   |             |
   v             v
Approve       Return with remarks
   |             |
   v             v
AEE review    SA corrects and resubmits
   |
   v
Sub-Division decision / completion
```

The JA role is removed from the project (owner decision). The exact routing sequence and status transitions must be
confirmed against the existing app and the owner's operational rules
before implementation. Do not invent extra approval steps.

## 5. Workflow behaviour

-   Every submission should have a clear status.
-   A returned item should retain the reviewer's remarks.
-   Corrections should not erase the previous submission history.
-   Approval actions should record user identity and timestamp.
-   Users should see only records permitted by their role and
    assignments.
-   Offline actions should be queued locally and synchronised later.
-   Do not mark an action as cloud-approved until the server confirms
    it.

## 6. Permission enforcement

UI visibility is not security. In the future cloud version, enforce the
same rules in Firestore Security Rules and validate sensitive actions on
the trusted backend wherever possible.

The exact status names, transitions and whether any step is optional
must be taken from the existing working app or confirmed by the owner.
Preserve current behaviour until confirmed otherwise.
